<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Auth.php';

Response::applyCors($config['app']['allowed_origins']);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
}

$token = Auth::extractBearerToken();
if ($token !== '') {
    Auth::revokeAdminToken($token, $config['admin']);
}

Response::json(['success' => true, 'message' => 'Admin session ended.']);
