<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/Audit.php';
require_once __DIR__ . '/../lib/Mailer.php';

Response::applyCors($config['app']['allowed_origins']);
$admin = Auth::requireAdmin($config['admin']);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = Database::connection($config['db']);

    if ($method === 'GET') {
        $templates = $pdo->query('SELECT * FROM email_templates ORDER BY id ASC')->fetchAll();
        $logs = $pdo->query('SELECT * FROM mail_logs ORDER BY sent_at DESC LIMIT 150')->fetchAll();
        [$to, $cc] = Mailer::resolveRecipients($config['mail']);

        Response::json([
            'success' => true,
            'smtp' => Mailer::smtpStatus($config['mail']),
            'recipients' => ['to' => $to, 'cc' => $cc],
            'templates' => $templates,
            'logs' => $logs,
        ]);
    }

    if ($method === 'POST') {
        $input = Response::getJsonBody();
        $action = (string) ($input['action'] ?? 'test_email');
        if ($action === 'retry_log') {
            $logId = (int) ($input['logId'] ?? 0);
            if ($logId <= 0) {
                Response::json(['success' => false, 'message' => 'Valid logId is required.'], 422);
            }
            $res = Mailer::retryMailLog($logId, $config['mail'], $pdo);
            Audit::log($pdo, 'admin', (int) ($admin['sub'] ?? 0), 'mail_log_retried', 'mail_logs', $logId, $res['sent'] ? 'sent' : ($res['error'] ?? 'failed'));
            Response::json([
                'success' => $res['sent'],
                'mailResult' => $res,
                'message' => $res['sent']
                    ? 'Notification retried and sent to ' . $res['to'] . ' (CC: ' . $res['cc'] . ').'
                    : 'Retry failed: ' . ($res['error'] ?? 'SMTP not configured.'),
            ], $res['sent'] ? 200 : 422);
        }
        if ($action === 'test_email') {
            $res = Mailer::sendEventEmail(
                'admin_alert',
                'SBS Franchise Portal - SMTP Configuration Test (' . date('Y-m-d H:i:s') . ')',
                'SMTP Configuration Test Notification',
                [
                    'Triggered By' => (string) ($admin['email'] ?? 'Admin'),
                    'Environment' => (string) $config['app']['env'],
                    'SMTP Host' => (string) $config['mail']['smtp_host'],
                    'SMTP Port' => (string) $config['mail']['smtp_port'],
                    'Timestamp' => date('Y-m-d H:i:s'),
                    'Purpose' => 'Verify mandatory TO & CC email delivery from SBS Franchise Portal.',
                ],
                $config['mail'],
                $pdo,
                ['allow_duplicate' => true, 'entity_type' => 'smtp_test', 'entity_id' => 0]
            );

            Audit::log($pdo, 'admin', (int) ($admin['sub'] ?? 0), 'smtp_test_email', 'mail_logs', null, $res['sent'] ? 'sent' : ($res['error'] ?? 'failed'));

            Response::json([
                'success' => $res['sent'],
                'mailResult' => $res,
                'message' => $res['sent']
                    ? 'Test email accepted by SMTP server and sent to ' . $res['to'] . ' (CC: ' . $res['cc'] . ').'
                    : 'Email NOT delivered: ' . ($res['error'] ?? 'SMTP not configured.'),
            ], $res['sent'] ? 200 : 422);
        }
        Response::json(['success' => false, 'message' => 'Unknown action.'], 422);
    }

    if ($method === 'PATCH') {
        if (($admin['role'] ?? '') !== 'super_admin') {
            Response::json(['success' => false, 'message' => 'Forbidden: super_admin role required.'], 403);
        }
        $input = Response::getJsonBody();
        $id = (int) ($input['id'] ?? 0);
        $subject = trim((string) ($input['subject'] ?? ''));
        $bodyHtml = (string) ($input['bodyHtml'] ?? '');
        $isActive = !empty($input['isActive']) ? 1 : 0;

        if ($id <= 0 || $subject === '' || mb_strlen($subject) > 255) {
            Response::json(['success' => false, 'message' => 'Template id and subject (1–255 chars) are required.'], 422);
        }
        if (mb_strlen($bodyHtml) > 100000) {
            Response::json(['success' => false, 'message' => 'Template HTML body is too large.'], 422);
        }

        $pdo->prepare('UPDATE email_templates SET subject = :sub, body_html = :body, is_active = :act WHERE id = :id')
            ->execute([
                ':sub' => $subject,
                ':body' => trim($bodyHtml) !== '' ? $bodyHtml : null,
                ':act' => $isActive,
                ':id' => $id,
            ]);

        Audit::log($pdo, 'admin', (int) ($admin['sub'] ?? 0), 'email_template_updated', 'email_templates', $id, $subject);
        Response::json(['success' => true, 'message' => 'Email template saved.']);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    Response::json(['success' => false, 'message' => 'Admin mail API error.'], 500);
}
