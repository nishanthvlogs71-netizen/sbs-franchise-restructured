<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/Mailer.php';

Response::applyCors($config['app']['allowed_origins']);
Auth::requireAdmin($config['admin']);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$allowedStatuses = ['new', 'contacted', 'qualified', 'converted', 'archived'];

try {
    $pdo = Database::connection($config['db']);

    if ($method === 'GET') {
        $search = trim((string) ($_GET['search'] ?? ''));
        $status = trim((string) ($_GET['status'] ?? ''));
        $plan = trim((string) ($_GET['plan'] ?? ''));

        $where = [];
        $params = [];

        if ($search !== '') {
            // Each placeholder must be unique: PDO with native prepares (EMULATE_PREPARES=false)
            // rejects a named parameter that is reused (SQLSTATE HY093).
            $where[] = '(reference_code LIKE :search_ref OR full_name LIKE :search_name OR email LIKE :search_email OR phone LIKE :search_phone OR city_state LIKE :search_city)';
            $like = '%' . $search . '%';
            foreach (['ref', 'name', 'email', 'phone', 'city'] as $column) {
                $params[':search_' . $column] = $like;
            }
        }
        if ($status !== '' && in_array($status, $allowedStatuses, true)) {
            $where[] = 'status = :status';
            $params[':status'] = $status;
        }
        if ($plan !== '') {
            $where[] = 'plan = :plan';
            $params[':plan'] = $plan;
        }

        $whereSql = $where !== [] ? 'WHERE ' . implode(' AND ', $where) : '';
        $stmt = $pdo->prepare("SELECT * FROM enquiries {$whereSql} ORDER BY created_at DESC LIMIT 250");
        $stmt->execute($params);
        $enquiries = $stmt->fetchAll();

        $statsRow = $pdo->query(
            "SELECT
                COUNT(*) AS total,
                SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS new_count,
                SUM(CASE WHEN status = 'contacted' THEN 1 ELSE 0 END) AS contacted_count,
                SUM(CASE WHEN status IN ('qualified', 'converted') THEN 1 ELSE 0 END) AS qualified_count,
                SUM(CASE WHEN mail_status = 'sent' THEN 1 ELSE 0 END) AS mail_sent_count,
                SUM(CASE WHEN mail_status = 'failed' THEN 1 ELSE 0 END) AS mail_failed_count
             FROM enquiries"
        )->fetch();

        $mailLogs = $pdo->query(
            'SELECT ml.*, e.reference_code, e.full_name
             FROM mail_logs ml
             LEFT JOIN enquiries e ON e.id = ml.enquiry_id
             ORDER BY ml.sent_at DESC
             LIMIT 100'
        )->fetchAll();

        Response::json([
            'success' => true,
            'stats' => [
                'total' => (int) ($statsRow['total'] ?? 0),
                'new' => (int) ($statsRow['new_count'] ?? 0),
                'contacted' => (int) ($statsRow['contacted_count'] ?? 0),
                'qualified' => (int) ($statsRow['qualified_count'] ?? 0),
                'mailSent' => (int) ($statsRow['mail_sent_count'] ?? 0),
                'mailFailed' => (int) ($statsRow['mail_failed_count'] ?? 0),
            ],
            'mailRouting' => [
                'to' => $config['mail']['to'],
                'cc' => $config['mail']['cc'],
            ],
            'enquiries' => $enquiries,
            'mailLogs' => $mailLogs,
        ]);
    }

    if ($method === 'PATCH') {
        $input = Response::getJsonBody();
        $id = (int) ($input['id'] ?? 0);
        if ($id <= 0) {
            Response::json(['success' => false, 'message' => 'Valid enquiry id is required.'], 422);
        }

        $stmt = $pdo->prepare('SELECT * FROM enquiries WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $id]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::json(['success' => false, 'message' => 'Enquiry not found.'], 404);
        }

        if (!empty($input['resendMail'])) {
            $mailResult = Mailer::sendFranchiseEnquiry($existing, $config['mail'], $pdo, true);
            Response::json([
                'success' => $mailResult['sent'],
                'mailResult' => $mailResult,
                'message' => $mailResult['sent']
                    ? 'Email notification resent successfully.'
                    : 'Failed to resend email: ' . ($mailResult['error'] ?? 'Unknown error'),
            ], $mailResult['sent'] ? 200 : 422);
        }

        $nextStatus = isset($input['status']) && in_array($input['status'], $allowedStatuses, true)
            ? (string) $input['status']
            : (string) $existing['status'];
        $nextNotes = array_key_exists('admin_notes', $input)
            ? trim((string) $input['admin_notes'])
            : (string) ($existing['admin_notes'] ?? '');
        if (mb_strlen($nextNotes) > 5000) {
            Response::json(['success' => false, 'message' => 'Admin notes must be 5000 characters or fewer.'], 422);
        }

        $update = $pdo->prepare('UPDATE enquiries SET status = :status, admin_notes = :notes WHERE id = :id');
        $update->execute([
            ':status' => $nextStatus,
            ':notes' => $nextNotes !== '' ? $nextNotes : null,
            ':id' => $id,
        ]);

        $stmt->execute([':id' => $id]);
        Response::json([
            'success' => true,
            'enquiry' => $stmt->fetch(),
            'message' => 'Enquiry updated.',
        ]);
    }

    if ($method === 'DELETE') {
        $id = (int) ($_GET['id'] ?? 0);
        if ($id <= 0) {
            $input = Response::getJsonBody();
            $id = (int) ($input['id'] ?? 0);
        }
        if ($id <= 0) {
            Response::json(['success' => false, 'message' => 'Valid enquiry id is required.'], 422);
        }

        $del = $pdo->prepare('DELETE FROM enquiries WHERE id = :id');
        $del->execute([':id' => $id]);

        Response::json(['success' => true, 'message' => 'Enquiry deleted.']);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    Response::json([
        'success' => false,
        'message' => 'Server error while processing admin request.',
        'error' => $config['app']['env'] === 'development' ? $e->getMessage() : null,
    ], 500);
}
