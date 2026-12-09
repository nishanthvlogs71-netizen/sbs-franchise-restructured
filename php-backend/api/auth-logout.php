<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';

Response::applyCors($config['app']['allowed_origins']);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
}

try {
    $pdo = Database::connection($config['db']);
    $token = Auth::extractBearerToken();
    Auth::revokeToken($token, $pdo);
    Response::json(['success' => true, 'message' => 'Logged out successfully.']);
} catch (Throwable $e) {
    Response::json(['success' => false, 'message' => 'Logout failed.'], 500);
}
