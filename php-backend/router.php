<?php
declare(strict_types=1);

/**
 * Unified front-controller router for both:
 *   - Local PHP built-in server:  php -S localhost:8000 router.php
 *   - Production FrankenPHP/Caddy container via public/index.php
 *
 * SECURITY: this router is a strict allowlist. It never serves static/hidden files directly
 * (so .env, .sql, README, lib/, config/, database/, Dockerfile are NEVER exposed).
 * Supported routes:
 *   /, /health, /api/health[.php], /php-backend/api/health[.php] -> api/health.php
 *   /api/<name>[.php]                                            -> api/<name>.php
 *   /php-backend/api/<name>[.php]                                -> api/<name>.php
 */

require_once __DIR__ . '/lib/Env.php';
require_once __DIR__ . '/lib/Response.php';

Env::load(__DIR__ . '/.env');

$notFound = static function (): bool {
    $origins = Env::list('ALLOWED_ORIGINS', 'http://localhost:3000,https://sbs-franchise.vercel.app');
    Response::applyCors($origins, Env::bool('CORS_ALLOW_VERCEL_PREVIEWS', true));
    Response::json(['success' => false, 'message' => 'Endpoint not found.'], 404);
};

$rawPath = (string) (parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');
$path = rawurldecode($rawPath);

// Reject anything suspicious before routing: NUL bytes, backslashes, traversal, double slashes.
if (str_contains($path, "\0") || str_contains($path, '\\') || str_contains($path, '..') || str_contains($path, '//')) {
    return $notFound();
}

// Normalize optional /php-backend prefix for backward compatibility
$normalizedPath = preg_replace('#^/php-backend(?=/|$)#', '', $path) ?: '/';

if ($normalizedPath === '/' || $normalizedPath === '/health' || $normalizedPath === '/api/health' || $normalizedPath === '/api/health.php') {
    require __DIR__ . '/api/health.php';
    return true;
}

if (preg_match('#^/api/([a-z0-9-]+)(?:\.php)?$#', $normalizedPath, $matches) === 1) {
    $name = $matches[1];

    // test-db.php is a diagnostic page; only available when APP_ENV=development.
    if ($name === 'test-db' && Env::get('APP_ENV', 'production') !== 'development') {
        return $notFound();
    }

    $target = __DIR__ . '/api/' . $name . '.php';
    if (is_file($target)) {
        require $target;
        return true;
    }
}

return $notFound();
