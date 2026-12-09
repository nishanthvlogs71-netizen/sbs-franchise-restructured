<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';

Response::applyCors($config['app']['allowed_origins'], !empty($config['app']['allow_vercel_previews']));

if (($config['app']['env'] ?? 'production') !== 'development') {
    Response::json(['success' => false, 'message' => 'Endpoint not found.'], 404);
}

if (!in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', ['GET', 'HEAD'], true)) {
    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
}

try {
    $pdo = Database::connection($config['db']);
    $pdo->query('SELECT 1');
    Response::json([
        'success' => true,
        'message' => 'PHP database configuration loaded and connected successfully.',
    ]);
} catch (Throwable $e) {
    Response::json([
        'success' => false,
        'message' => 'Database configuration test failed.',
        'error' => $e->getMessage(),
    ], 503);
}