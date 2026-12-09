<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/Audit.php';
require_once __DIR__ . '/../lib/RateLimiter.php';

Response::applyCors($config['app']['allowed_origins'], !empty($config['app']['allow_vercel_previews']));

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
}

Auth::assertConfigured($config['admin']);

$input = Response::getJsonBody();
$email = strtolower(trim((string) ($input['email'] ?? '')));
$password = (string) ($input['password'] ?? '');

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190 || $password === '' || strlen($password) > 256) {
    Response::json(['success' => false, 'message' => 'Valid email and password are required.'], 422);
}

RateLimiter::check('portal_login', RateLimiter::clientIp() . '|' . $email, 20, 300);

try {
    $pdo = Database::connection($config['db']);

    $stmt = $pdo->prepare(
        'SELECT pu.id, pu.role_id, pu.full_name, pu.email, pu.phone, pu.password_hash, pu.is_active, r.name AS role_name
         FROM portal_users pu
         JOIN roles r ON r.id = pu.role_id
         WHERE pu.email = :email LIMIT 1'
    );
    $stmt->execute([':email' => $email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, (string) $user['password_hash'])) {
        Response::json(['success' => false, 'message' => 'Invalid email or password.'], 401);
    }

    if ((int) $user['is_active'] !== 1) {
        Response::json([
            'success' => false,
            'message' => 'Your account has been deactivated. Please contact SBS Technologies administration.',
        ], 403);
    }

    $pdo->prepare('UPDATE portal_users SET last_login_at = NOW() WHERE id = :id')
        ->execute([':id' => (int) $user['id']]);

    $token = Auth::issuePortalToken($user, (string) $user['role_name'], $config['admin'], $pdo);
    Audit::log($pdo, 'user', (int) $user['id'], 'portal_login', 'portal_users', (int) $user['id']);

    Response::json([
        'success' => true,
        'token' => $token,
        'user' => [
            'id' => (int) $user['id'],
            'fullName' => (string) $user['full_name'],
            'email' => (string) $user['email'],
            'phone' => (string) ($user['phone'] ?? ''),
            'role' => (string) $user['role_name'],
        ],
    ]);
} catch (Throwable $e) {
    Response::json([
        'success' => false,
        'message' => 'Login failed.',
        'error' => $config['app']['env'] === 'development' ? $e->getMessage() : null,
    ], 500);
}
