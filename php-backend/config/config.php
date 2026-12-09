<?php
declare(strict_types=1);

/**
 * Central configuration. ALL secrets and recipients come from environment variables
 * (Vercel / Docker env vars) or php-backend/.env (copy .env.example to .env).
 * Nothing secret is stored in this file.
 */
require_once __DIR__ . '/../lib/Env.php';
require_once __DIR__ . '/../lib/Response.php';

Env::load(dirname(__DIR__) . '/.env');

$defaultOrigins = 'http://localhost:3000,http://127.0.0.1:3000,https://sbs-franchise.vercel.app,https://sbstechnologies.in,https://www.sbstechnologies.in';
$allowedOrigins = Env::list('ALLOWED_ORIGINS', $defaultOrigins);

// Fail with a clear, CORS-enabled JSON message (not a PHP fatal) when the backend has not been configured.
if (!Env::has('DB_HOST') && !Env::has('DB_NAME') && !is_file(dirname(__DIR__) . '/.env')) {
    if (PHP_SAPI !== 'cli') {
        Response::applyCors($allowedOrigins, Env::bool('CORS_ALLOW_VERCEL_PREVIEWS', true));
        Response::json([
            'success' => false,
            'message' => 'Backend is not configured. Set DB_* and ADMIN_AUTH_SECRET environment variables (or copy php-backend/.env.example to php-backend/.env).',
        ], 503);
    }
    echo json_encode([
        'success' => false,
        'message' => 'Backend is not configured. Set DB_* and ADMIN_AUTH_SECRET environment variables (or copy php-backend/.env.example to php-backend/.env).',
    ]);
    exit(1);
}

$defaultUploadDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads';
$configuredUploadDir = Env::get('UPLOAD_DIR', '');
if ($configuredUploadDir !== '') {
    $uploadBaseDir = $configuredUploadDir;
} elseif ((is_dir($defaultUploadDir) && is_writable($defaultUploadDir)) || is_writable(dirname(__DIR__))) {
    $uploadBaseDir = $defaultUploadDir;
} else {
    // Read-only container filesystems (e.g. Vercel Container Runtime) allow writes in /tmp
    $uploadBaseDir = rtrim(sys_get_temp_dir(), '\\/') . DIRECTORY_SEPARATOR . 'sbs-uploads';
}

return [
    'app' => [
        'env' => Env::get('APP_ENV', 'production'),
        'base_url' => rtrim(Env::get('APP_BASE_URL', 'https://sbs-franchise.vercel.app'), '/'),
        'allowed_origins' => $allowedOrigins,
        'allow_vercel_previews' => Env::bool('CORS_ALLOW_VERCEL_PREVIEWS', true),
    ],
    'db' => [
        'host' => Env::get('DB_HOST', '127.0.0.1'),
        'port' => Env::get('DB_PORT', '3306'),
        'name' => Env::get('DB_NAME', 'sbs_franchise'),
        'user' => Env::get('DB_USER', 'root'),
        'pass' => Env::get('DB_PASS', ''),
        'ssl_mode' => Env::get('DB_SSL_MODE', 'preferred'),
        'ssl_ca' => Env::get('DB_SSL_CA', ''),
        'timeout' => (int) Env::get('DB_CONNECT_TIMEOUT', '5'),
    ],
    // Mandatory recipients: every system email goes To MAIL_TO and CC MAIL_CC.
    'mail' => [
        'to' => Env::get('MAIL_TO', 'sbstechnologies.in@gmail.com'),
        'cc' => Env::get('MAIL_CC', 'nishanthvlogs71@gmail.com'),
        'from_email' => Env::get('MAIL_FROM_EMAIL', 'sbstechnologies.in@gmail.com'),
        'from_name' => Env::get('MAIL_FROM_NAME', 'SBS Technologies Franchise Portal'),
        'smtp_enabled' => Env::bool('SMTP_ENABLED', false),
        'smtp_host' => Env::get('SMTP_HOST', ''),
        'smtp_port' => (int) Env::get('SMTP_PORT', '587'),
        'smtp_encryption' => Env::get('SMTP_ENCRYPTION', 'tls'),
        'smtp_username' => Env::get('SMTP_USERNAME', ''),
        'smtp_password' => Env::get('SMTP_PASSWORD', ''),
    ],
    'admin' => [
        'auth_secret' => Env::get('ADMIN_AUTH_SECRET', ''),
        'token_ttl_seconds' => (int) Env::get('ADMIN_TOKEN_TTL_SECONDS', '28800'),
        'default_name' => Env::get('ADMIN_DEFAULT_NAME', 'SBS Admin'),
        'default_email' => Env::get('ADMIN_DEFAULT_EMAIL', ''),
        'default_password' => Env::get('ADMIN_DEFAULT_PASSWORD', ''),
    ],
    'ai' => [
        'provider' => Env::get('AI_PROVIDER', 'demo'),
        'openai_api_key' => Env::get('OPENAI_API_KEY', ''),
        'openai_model' => Env::get('OPENAI_MODEL', 'gpt-4o-mini'),
        'gemini_api_key' => Env::get('GEMINI_API_KEY', ''),
        'gemini_model' => Env::get('GEMINI_MODEL', 'gemini-2.0-flash'),
    ],
    'uploads' => [
        'base_dir' => $uploadBaseDir,
        'max_bytes' => 5 * 1024 * 1024,
    ],
];
