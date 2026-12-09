<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/RateLimiter.php';

Response::applyCors($config['app']['allowed_origins'], !empty($config['app']['allow_vercel_previews']));

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
}

Auth::assertConfigured($config['admin']);

$input = Response::getJsonBody();
$email = strtolower(trim((string) ($input['email'] ?? '')));
$password = (string) ($input['password'] ?? '');

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 180 || $password === '' || strlen($password) > 256) {
    Response::json(['success' => false, 'message' => 'Email and password are required.'], 422);
}

RateLimiter::check('admin_login', RateLimiter::clientIp() . '|' . $email, 15, 300);

try {
    $pdo = Database::connection($config['db']);

    // Bootstrap default admin account on first run if admin_users table is empty
    $count = (int) $pdo->query('SELECT COUNT(*) FROM admin_users')->fetchColumn();
    if ($count === 0) {
        $bootstrapEmail = strtolower((string) $config['admin']['default_email']);
        $bootstrapPassword = (string) $config['admin']['default_password'];
        if (
            !filter_var($bootstrapEmail, FILTER_VALIDATE_EMAIL)
            || strlen($bootstrapPassword) < 10
            || $bootstrapPassword === 'ChangeMe@2026!'
        ) {
            Response::json([
                'success' => false,
                'message' => 'No admin account exists yet. Set ADMIN_DEFAULT_EMAIL and a strong ADMIN_DEFAULT_PASSWORD (10+ characters, not the example value) in php-backend/.env, then try again.',
            ], 500);
        }
        $bootstrapStmt = $pdo->prepare(
            'INSERT INTO admin_users (name, email, password_hash, role) VALUES (:name, :email, :password_hash, :role)'
        );
        $bootstrapStmt->execute([
            ':name' => (string) $config['admin']['default_name'],
            ':email' => strtolower((string) $config['admin']['default_email']),
            ':password_hash' => password_hash((string) $config['admin']['default_password'], PASSWORD_BCRYPT),
            ':role' => 'super_admin',
        ]);
    }

    $stmt = $pdo->prepare('SELECT id, name, email, password_hash, role FROM admin_users WHERE email = :email LIMIT 1');
    $stmt->execute([':email' => $email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, (string) $user['password_hash'])) {
        Response::json(['success' => false, 'message' => 'Invalid email or password.'], 401);
    }

    $pdo->prepare('UPDATE admin_users SET last_login_at = NOW() WHERE id = :id')
        ->execute([':id' => (int) $user['id']]);

    $token = Auth::issueToken($user, $config['admin']);

    Response::json([
        'success' => true,
        'token' => $token,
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
        'message' => 'Login failed. Verify database connection and schema.',
        'error' => $config['app']['env'] === 'development' ? $e->getMessage() : null,
    ], 500);
}
