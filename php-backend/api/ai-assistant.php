<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/AiEngine.php';

Response::applyCors($config['app']['allowed_origins']);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = Database::connection($config['db']);
    $actor = Auth::optionalAuth($config['admin'], $pdo);
    $aiStatus = AiEngine::status($config['ai'], $pdo);

    if ($method === 'GET') {
        $enabled = ($aiStatus['settings']['chatbot_enabled'] ?? '1') !== '0';
        $sessionKey = trim((string) ($_GET['sessionKey'] ?? ''));
        $messages = [];
        if ($sessionKey !== '') {
            $sStmt = $pdo->prepare('SELECT id FROM chatbot_sessions WHERE session_key = :sk LIMIT 1');
            $sStmt->execute([':sk' => $sessionKey]);
            $sid = (int) ($sStmt->fetchColumn() ?: 0);
            if ($sid > 0) {
                $mStmt = $pdo->prepare('SELECT sender, message, is_demo, created_at FROM chatbot_messages WHERE session_id = :sid ORDER BY id ASC LIMIT 60');
                $mStmt->execute([':sid' => $sid]);
                $messages = $mStmt->fetchAll();
            }
        }
        Response::json([
            'success' => true,
            'enabled' => $enabled,
            'aiStatus' => $aiStatus,
            'messages' => $messages,
        ]);
    }

    if ($method === 'POST') {
        if (($aiStatus['settings']['chatbot_enabled'] ?? '1') === '0') {
            Response::json(['success' => false, 'message' => 'The AI Partner Assistant is currently disabled by the administrator.'], 403);
        }
        require_once __DIR__ . '/../lib/RateLimiter.php';
        RateLimiter::check('ai_assistant', RateLimiter::clientIp(), 30, 300);

        $input = Response::getJsonBody();
        $message = trim((string) ($input['message'] ?? ''));
        $sessionKey = preg_replace('/[^a-f0-9]/i', '', (string) ($input['sessionKey'] ?? ''));
        if (strlen($sessionKey) !== 32) {
            $sessionKey = bin2hex(random_bytes(16));
        }

        if ($message === '' || mb_strlen($message) > 2000) {
            Response::json(['success' => false, 'message' => 'Message must be between 1 and 2000 characters.'], 422);
        }

        $userId = ($actor && $actor['actor_type'] === 'user') ? (int) $actor['id'] : null;

        $sStmt = $pdo->prepare('SELECT id FROM chatbot_sessions WHERE session_key = :sk LIMIT 1');
        $sStmt->execute([':sk' => $sessionKey]);
        $sessionId = (int) ($sStmt->fetchColumn() ?: 0);
        if ($sessionId <= 0) {
            $pdo->prepare('INSERT INTO chatbot_sessions (session_key, user_id, last_message_at) VALUES (:sk, :uid, NOW())')
                ->execute([':sk' => $sessionKey, ':uid' => $userId]);
            $sessionId = (int) $pdo->lastInsertId();
        } else {
            $pdo->prepare('UPDATE chatbot_sessions SET last_message_at = NOW() WHERE id = :id')
                ->execute([':id' => $sessionId]);
        }

        $pdo->prepare('INSERT INTO chatbot_messages (session_id, sender, message, is_demo) VALUES (:sid, :sender, :msg, :demo)')
            ->execute([':sid' => $sessionId, ':sender' => 'user', ':msg' => $message, ':demo' => 0]);

        $replyText = null;
        $usedDemo = $aiStatus['is_demo'];

        if (!$aiStatus['is_demo']) {
            $brandsSummary = $pdo->query('SELECT name, min_investment, max_investment FROM franchise_brands WHERE is_published = 1')->fetchAll();
            $contextStr = "SBS Technologies Franchise Brands:\n" . json_encode($brandsSummary);
            $aiResp = AiEngine::callRealText(
                "You are the SBS Technologies AI Partner Assistant. Help prospective franchisees and franchisors with SBS investment tiers (Associate ₹1L, Silver ₹3L, Gold ₹5L, Platinum ₹10L, Master ₹20L), application steps, document requirements, and support. Never guarantee monthly income.\n{$contextStr}",
                $message,
                $config['ai'],
                $pdo
            );
            if ($aiResp !== null) {
                $replyText = $aiResp['text'];
                $usedDemo = false;
            }
        }

        if ($replyText === null) {
            $usedDemo = true;
            $q = strtolower($message);
            if (str_contains($q, 'invest') || str_contains($q, 'price') || str_contains($q, 'cost') || str_contains($q, 'plan') || str_contains($q, 'fee')) {
                $replyText = "[DEMO MODE] SBS Technologies offers 5 flagship partnership tiers: Associate Partner (₹1,00,000), Silver Partner (₹3,00,000), Gold Partner (₹5,00,000 – Most Popular), Platinum Partner (₹10,00,000), and Master Franchise (₹20,00,000), plus specialized IT Training Academy and POS Hub models. You can use the AI Investment Predictor to estimate setup costs and break-even timelines (projections are estimates, not guarantees).";
            } elseif (str_contains($q, 'document') || str_contains($q, 'kyc') || str_contains($q, 'upload')) {
                $replyText = "[DEMO MODE] Required application documents typically include Identity Proof and Address Proof, plus optional PAN card and Premises Ownership/Rental Proof. Once you submit an application in the Franchisee Portal (/franchisee), you can upload PDF/JPG/PNG files directly for admin verification.";
            } elseif (str_contains($q, 'apply') || str_contains($q, 'process') || str_contains($q, 'step')) {
                $replyText = "[DEMO MODE] Becoming an SBS Partner follows 7 steps: (1) Submit Enquiry or Portal Application, (2) Business Discussion, (3) Select Franchise Plan, (4) Agreement & Document Verification, (5) Technical & Sales Training, (6) Launch, and (7) Scale with recurring software/AI revenue. Register at /auth to track your application live.";
            } elseif (str_contains($q, 'guarantee') || str_contains($q, 'income') || str_contains($q, 'profit') || str_contains($q, 'roi')) {
                $replyText = "[DEMO MODE] Monthly income is NOT guaranteed—revenue depends on client acquisition, market demand, and delivery execution. However, you can generate recurring revenue from ERP/CRM/HRMS/POS licensing, custom apps, AI automation, AMC support, and IT training.";
            } elseif (str_contains($q, 'contact') || str_contains($q, 'support') || str_contains($q, 'phone') || str_contains($q, 'email')) {
                $replyText = "[DEMO MODE] You can reach the SBS Technologies Franchise Team at +91 81440 65688 / +91 96985 29560 or email hr@sbstechnologies.in. Registered partners can also open a support ticket from their Franchisee/Franchisor Portal.";
            } else {
                $replyText = "[DEMO MODE] Hello! I am the SBS AI Partner Assistant. Ask me about our investment plans (₹1L–₹20L), software & AI portfolio, required documents, application tracking, branch management, or location fit.";
            }
        }

        $pdo->prepare('INSERT INTO chatbot_messages (session_id, sender, message, is_demo) VALUES (:sid, :sender, :msg, :demo)')
            ->execute([':sid' => $sessionId, ':sender' => 'assistant', ':msg' => $replyText, ':demo' => $usedDemo ? 1 : 0]);

        AiEngine::logUsage($pdo, 'chatbot', $usedDemo ? 'demo' : $aiStatus['provider'], $usedDemo, 'success');

        Response::json([
            'success' => true,
            'sessionKey' => $sessionKey,
            'isDemo' => $usedDemo,
            'modeLabel' => $usedDemo ? 'DEMO MODE (Rule-based assistant)' : $aiStatus['mode_label'],
            'reply' => $replyText,
        ]);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    Response::json(['success' => false, 'message' => 'AI assistant error.'], 500);
}
