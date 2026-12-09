<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';

Response::applyCors($config['app']['allowed_origins']);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = Database::connection($config['db']);
    $actor = Auth::requireAnyAuth($config['admin'], $pdo);

    if ($method === 'GET') {
        if ($actor['actor_type'] === 'admin') {
            $stmt = $pdo->query('SELECT * FROM notifications WHERE for_admin = 1 ORDER BY created_at DESC LIMIT 100');
            $items = $stmt->fetchAll();
            $unread = (int) $pdo->query('SELECT COUNT(*) FROM notifications WHERE for_admin = 1 AND is_read = 0')->fetchColumn();
        } else {
            $stmt = $pdo->prepare('SELECT * FROM notifications WHERE user_id = :uid ORDER BY created_at DESC LIMIT 100');
            $stmt->execute([':uid' => $actor['id']]);
            $items = $stmt->fetchAll();
            $uStmt = $pdo->prepare('SELECT COUNT(*) FROM notifications WHERE user_id = :uid AND is_read = 0');
            $uStmt->execute([':uid' => $actor['id']]);
            $unread = (int) $uStmt->fetchColumn();
        }

        Response::json([
            'success' => true,
            'unreadCount' => $unread,
            'notifications' => $items,
        ]);
    }

    if ($method === 'PATCH') {
        $input = Response::getJsonBody();
        $id = (int) ($input['id'] ?? 0);
        $markAll = !empty($input['markAll']);

        if ($actor['actor_type'] === 'admin') {
            if ($markAll) {
                $pdo->exec('UPDATE notifications SET is_read = 1 WHERE for_admin = 1');
            } elseif ($id > 0) {
                $pdo->prepare('UPDATE notifications SET is_read = 1 WHERE id = :id AND for_admin = 1')->execute([':id' => $id]);
            }
        } else {
            if ($markAll) {
                $pdo->prepare('UPDATE notifications SET is_read = 1 WHERE user_id = :uid')->execute([':uid' => $actor['id']]);
            } elseif ($id > 0) {
                $pdo->prepare('UPDATE notifications SET is_read = 1 WHERE id = :id AND user_id = :uid')->execute([':id' => $id, ':uid' => $actor['id']]);
            }
        }

        Response::json(['success' => true, 'message' => 'Notifications updated.']);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    Response::json(['success' => false, 'message' => 'Notifications API error.'], 500);
}
