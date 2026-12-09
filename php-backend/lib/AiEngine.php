<?php
declare(strict_types=1);

final class AiEngine
{
    public static function getSettings(PDO $pdo): array
    {
        $rows = $pdo->query('SELECT setting_key, setting_value, description FROM ai_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[$r['setting_key']] = $r['setting_value'];
        }
        return $map;
    }

    public static function status(array $aiConfig, PDO $pdo): array
    {
        $settings = self::getSettings($pdo);
        $geminiKey = trim((string) ($aiConfig['gemini_api_key'] ?? ''));
        $openaiKey = trim((string) ($aiConfig['openai_api_key'] ?? ''));
        $configuredProvider = strtolower((string) ($settings['ai_provider'] ?? $aiConfig['provider'] ?? 'demo'));

        $activeProvider = 'demo';
        $isDemo = true;
        if ($configuredProvider === 'gemini' && $geminiKey !== '') {
            $activeProvider = 'gemini';
            $isDemo = false;
        } elseif ($configuredProvider === 'openai' && $openaiKey !== '') {
            $activeProvider = 'openai';
            $isDemo = false;
        } elseif ($configuredProvider === 'auto') {
            if ($geminiKey !== '') {
                $activeProvider = 'gemini';
                $isDemo = false;
            } elseif ($openaiKey !== '') {
                $activeProvider = 'openai';
                $isDemo = false;
            }
        }

        return [
            'provider' => $activeProvider,
            'is_demo' => $isDemo,
            'mode_label' => $isDemo
                ? 'DEMO MODE (Rule-based engine — configure GEMINI_API_KEY or OPENAI_API_KEY in php-backend/.env for live AI)'
                : 'LIVE AI (' . strtoupper($activeProvider) . ')',
            'has_gemini_key' => $geminiKey !== '',
            'has_openai_key' => $openaiKey !== '',
            'settings' => $settings,
        ];
    }

    public static function logUsage(
        PDO $pdo,
        string $module,
        string $provider,
        bool $isDemo,
        string $status = 'success',
        ?string $error = null
    ): void {
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO ai_usage_logs (module, provider, is_demo, status, error_message)
                 VALUES (:mod, :prov, :demo, :st, :err)'
            );
            $stmt->execute([
                ':mod' => $module,
                ':prov' => substr($provider, 0, 40),
                ':demo' => $isDemo ? 1 : 0,
                ':st' => $status,
                ':err' => $error !== null ? substr($error, 0, 500) : null,
            ]);
        } catch (Throwable) {
            // Non-fatal
        }
    }

    public static function callRealText(string $systemPrompt, string $userPrompt, array $aiConfig, PDO $pdo): ?array
    {
        $status = self::status($aiConfig, $pdo);
        if ($status['is_demo']) {
            return null;
        }

        if ($status['provider'] === 'gemini') {
            $apiKey = (string) $aiConfig['gemini_api_key'];
            $model = (string) ($aiConfig['gemini_model'] ?: 'gemini-2.0-flash');
            $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . urlencode($model) . ':generateContent?key=' . urlencode($apiKey);
            $payload = json_encode([
                'systemInstruction' => ['parts' => [['text' => $systemPrompt]]],
                'contents' => [['role' => 'user', 'parts' => [['text' => $userPrompt]]]],
                'generationConfig' => ['temperature' => 0.4, 'maxOutputTokens' => 900],
            ]);
            $resp = self::curlPostJson($url, $payload, []);
            if ($resp !== null && isset($resp['candidates'][0]['content']['parts'][0]['text'])) {
                return ['provider' => 'gemini', 'text' => (string) $resp['candidates'][0]['content']['parts'][0]['text']];
            }
        }

        if ($status['provider'] === 'openai') {
            $apiKey = (string) $aiConfig['openai_api_key'];
            $model = (string) ($aiConfig['openai_model'] ?: 'gpt-4o-mini');
            $payload = json_encode([
                'model' => $model,
                'temperature' => 0.4,
                'messages' => [
                    ['role' => 'system', 'content' => $systemPrompt],
                    ['role' => 'user', 'content' => $userPrompt],
                ],
            ]);
            $resp = self::curlPostJson(
                'https://api.openai.com/v1/chat/completions',
                $payload,
                ['Authorization: Bearer ' . $apiKey]
            );
            if ($resp !== null && isset($resp['choices'][0]['message']['content'])) {
                return ['provider' => 'openai', 'text' => (string) $resp['choices'][0]['message']['content']];
            }
        }

        return null;
    }

    private static function curlPostJson(string $url, string $jsonPayload, array $extraHeaders): ?array
    {
        if (!function_exists('curl_init')) {
            return null;
        }
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $jsonPayload,
            CURLOPT_HTTPHEADER => array_merge(['Content-Type: application/json'], $extraHeaders),
            CURLOPT_TIMEOUT => 20,
        ]);
        $raw = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($raw === false || $code < 200 || $code >= 300) {
            return null;
        }
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : null;
    }
}
