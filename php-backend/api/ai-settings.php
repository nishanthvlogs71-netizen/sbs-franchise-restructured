<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/Audit.php';
require_once __DIR__ . '/../lib/AiEngine.php';

Response::applyCors($config['app']['allowed_origins']);
$admin = Auth::requireAdmin($config['admin']);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = Database::connection($config['db']);

    if ($method === 'GET') {
        $status = AiEngine::status($config['ai'], $pdo);
        $logs = $pdo->query('SELECT * FROM ai_usage_logs ORDER BY created_at DESC LIMIT 100')->fetchAll();
        Response::json([
            'success' => true,
            'aiStatus' => $status,
            'usageLogs' => $logs,
        ]);
    }

    if ($method === 'PATCH') {
        if (($admin['role'] ?? '') !== 'super_admin') {
            Response::json(['success' => false, 'message' => 'Forbidden: super_admin role required.'], 403);
        }
        $input = Response::getJsonBody();
        $allowedKeys = ['ai_provider', 'recommendations_enabled', 'chatbot_enabled', 'seo_ai_enabled'];
        $upd = $pdo->prepare('UPDATE ai_settings SET setting_value = :val WHERE setting_key = :k');
        foreach ($allowedKeys as $k) {
            if (array_key_exists($k, $input)) {
                $val = (string) $input[$k];
                if ($k === 'ai_provider' && !in_array($val, ['demo', 'gemini', 'openai', 'auto'], true)) {
                    $val = 'demo';
                }
                $upd->execute([':val' => $val, ':k' => $k]);
            }
        }
        Audit::log($pdo, 'admin', (int) ($admin['sub'] ?? 0), 'ai_settings_updated', 'ai_settings');
        Response::json([
            'success' => true,
            'aiStatus' => AiEngine::status($config['ai'], $pdo),
            'message' => 'AI settings updated.',
        ]);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    Response::json(['success' => false, 'message' => 'AI settings API error.'], 500);
}
