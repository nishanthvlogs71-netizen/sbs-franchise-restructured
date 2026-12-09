<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';

Response::applyCors($config['app']['allowed_origins']);

if (!in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', ['GET', 'HEAD'], true)) {
    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
}

$claims = Auth::requireAdmin($config['admin']);

try {
    $pdo = Database::connection($config['db']);
    $stmt = $pdo->prepare('SELECT id, name, email, role, last_login_at FROM admin_users WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => (int) ($claims['sub'] ?? 0)]);
    $user = $stmt->fetch();

    if (!$user) {
        Response::json(['success' => false, 'message' => 'Admin account not found.'], 401);
    }

    Response::json([
        'success' => true,
        'user' => [
            'id' => (int) $user['id'],
            'name' => (string) $user['name'],
            'email' => (string) $user['email'],
            'role' => (string) $user['role'],
        ],
    ]);
} catch (Throwable $e) {
    Response::json([
        'success' => false,
        'message' => 'Unable to verify admin session.',
        'error' => ($config['app']['env'] ?? 'production') === 'development' ? $e->getMessage() : null,
    ], 500);
}
