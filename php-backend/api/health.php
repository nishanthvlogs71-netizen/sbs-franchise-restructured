<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';

Response::applyCors($config['app']['allowed_origins'], !empty($config['app']['allow_vercel_previews']));

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if (!in_array($method, ['GET', 'HEAD'], true)) {
    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
}

try {
    $pdo = Database::connection($config['db']);
    $pdo->query('SELECT 1');
    Response::json([
        'ok' => true,
        'success' => true,
        'service' => 'sbs-franchise-php-mysql',
        'database' => 'connected',
        'mailTo' => $config['mail']['to'],
        'mailCc' => $config['mail']['cc'],
    ]);
} catch (Throwable $e) {
    $isDev = ($config['app']['env'] ?? 'production') === 'development';
    Response::json([
        'ok' => false,
        'success' => false,
        'service' => 'sbs-franchise-php-mysql',
        'database' => 'disconnected',
        'message' => 'Database connection unavailable.',
        'error' => $isDev ? $e->getMessage() : null,
    ], 503);
}
