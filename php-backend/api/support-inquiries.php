<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/Audit.php';
require_once __DIR__ . '/../lib/Mailer.php';

Response::applyCors($config['app']['allowed_origins']);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = Database::connection($config['db']);

    if ($method === 'GET') {
        $actor = Auth::requireAnyAuth($config['admin'], $pdo, ['admin', 'super_admin', 'manager', 'franchisor', 'franchisee', 'branch_manager']);
        if ($actor['actor_type'] === 'admin') {
            $tickets = $pdo->query('SELECT * FROM partner_support_tickets ORDER BY created_at DESC LIMIT 150')->fetchAll();
        } else {
            $stmt = $pdo->prepare('SELECT * FROM partner_support_tickets WHERE user_id = :uid ORDER BY created_at DESC LIMIT 100');
            $stmt->execute([':uid' => $actor['id']]);
            $tickets = $stmt->fetchAll();
        }
        Response::json(['success' => true, 'tickets' => $tickets]);
    }

    if ($method === 'POST') {
        require_once __DIR__ . '/../lib/RateLimiter.php';
        $actor = Auth::optionalAuth($config['admin'], $pdo);
        if (!$actor) {
            RateLimiter::check('support_ticket', RateLimiter::clientIp(), 10, 600);
        }
        $input = Response::getJsonBody();
        $fullName = trim((string) ($input['fullName'] ?? ($actor['name'] ?? '')));
        $email = strtolower(trim((string) ($input['email'] ?? ($actor['email'] ?? ''))));
        $phone = trim((string) ($input['phone'] ?? ($actor['phone'] ?? '')));
        $category = trim((string) ($input['category'] ?? 'General Support'));
        $subject = trim((string) ($input['subject'] ?? ''));
        $message = trim((string) ($input['message'] ?? ''));

        if (
            mb_strlen($fullName) < 2 || mb_strlen($fullName) > 120
            || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190
            || mb_strlen($subject) < 3 || mb_strlen($subject) > 190
            || mb_strlen($message) < 5 || mb_strlen($message) > 4000
        ) {
            Response::json(['success' => false, 'message' => 'Full name, valid email, subject (3–190 chars), and message (5–4000 chars) are required.'], 422);
        }

        $userId = ($actor && $actor['actor_type'] === 'user') ? (int) $actor['id'] : null;
        $ins = $pdo->prepare(
            'INSERT INTO partner_support_tickets (user_id, full_name, email, phone, category, subject, message)
             VALUES (:uid, :name, :email, :phone, :cat, :subj, :msg)'
        );
        $ins->execute([
            ':uid' => $userId,
            ':name' => $fullName,
            ':email' => $email,
            ':phone' => $phone !== '' ? $phone : null,
            ':cat' => $category ?: 'General Support',
            ':subj' => $subject,
            ':msg' => $message,
        ]);
        $ticketId = (int) $pdo->lastInsertId();

        Audit::log($pdo, $userId ? 'user' : 'system', $userId, 'support_ticket_created', 'partner_support_tickets', $ticketId, $subject);
        Audit::notify($pdo, null, true, 'partner_support', "Support Ticket #{$ticketId}: {$subject}", "From {$fullName} ({$email})", '/admin');

        $mailResult = Mailer::sendEventEmail(
            'partner_support',
            sprintf('Partner Support Inquiry [#%d] - %s', $ticketId, $subject),
            'Partner Contact & Support Inquiry',
            [
                'Ticket ID' => '#' . $ticketId,
                'From' => $fullName,
                'Email' => $email,
                'Phone' => $phone ?: 'N/A',
                'Category' => $category,
                'Subject' => $subject,
                'Message' => $message,
                'Submitted At' => date('Y-m-d H:i:s'),
            ],
            $config['mail'],
            $pdo,
            [
                'entity_type' => 'support_ticket',
                'entity_id' => $ticketId,
                'reply_to_email' => $email,
                'reply_to_name' => $fullName,
                'dedup_key' => "support_{$ticketId}",
            ]
        );

        Response::json([
            'success' => true,
            'ticketId' => $ticketId,
            'mailDelivered' => $mailResult['sent'],
            'message' => 'Support inquiry submitted successfully.',
        ], 201);
    }

    if ($method === 'PATCH') {
        $admin = Auth::requireAdmin($config['admin']);
        $input = Response::getJsonBody();
        $id = (int) ($input['id'] ?? 0);
        $status = (string) ($input['status'] ?? 'in_progress');
        $reply = trim((string) ($input['adminReply'] ?? ''));

        if ($id <= 0 || !in_array($status, ['open', 'in_progress', 'resolved', 'closed'], true)) {
            Response::json(['success' => false, 'message' => 'Valid ticket id and status are required.'], 422);
        }

        $tStmt = $pdo->prepare('SELECT * FROM partner_support_tickets WHERE id = :id LIMIT 1');
        $tStmt->execute([':id' => $id]);
        $ticket = $tStmt->fetch();
        if (!$ticket) {
            Response::json(['success' => false, 'message' => 'Ticket not found.'], 404);
        }

        $pdo->prepare('UPDATE partner_support_tickets SET status = :st, admin_reply = :reply WHERE id = :id')
            ->execute([':st' => $status, ':reply' => $reply !== '' ? $reply : null, ':id' => $id]);

        if (!empty($ticket['user_id'])) {
            Audit::notify($pdo, (int) $ticket['user_id'], false, 'support_reply', "Support ticket #{$id} updated ({$status})", $reply ?: 'Your support inquiry was updated by SBS team.', '/franchisee');
        }
        Audit::log($pdo, 'admin', (int) ($admin['sub'] ?? 0), 'support_ticket_updated', 'partner_support_tickets', $id, $status);

        Response::json(['success' => true, 'message' => 'Support ticket updated.']);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    Response::json(['success' => false, 'message' => 'Support API error.'], 500);
}
