<?php
declare(strict_types=1);

final class Response
{
    public static function applyCors(array $allowedOrigins, ?bool $allowDynamicVercelPreviews = null): void
    {
        if ($allowDynamicVercelPreviews === null) {
            $allowDynamicVercelPreviews = class_exists('Env')
                ? Env::bool('CORS_ALLOW_VERCEL_PREVIEWS', true)
                : true;
        }
        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: DENY');
        header('Referrer-Policy: strict-origin-when-cross-origin');

        $origin = rtrim(trim((string) ($_SERVER['HTTP_ORIGIN'] ?? '')), '/');
        $normalizedAllowed = array_map(
            static fn (string $o): string => rtrim(trim($o), '/'),
            $allowedOrigins
        );

        $isAllowed = false;
        if ($origin !== '') {
            if (in_array('*', $normalizedAllowed, true) || in_array($origin, $normalizedAllowed, true)) {
                $isAllowed = true;
            } elseif ($allowDynamicVercelPreviews && preg_match('#^https://sbs-franchise(?:-[a-z0-9-]+)?\.vercel\.app$#i', $origin) === 1) {
                $isAllowed = true;
            }
        }

        if ($origin !== '' && $isAllowed) {
            header("Access-Control-Allow-Origin: {$origin}");
            header('Vary: Origin');
        } elseif ($origin === '') {
            header('Access-Control-Allow-Origin: *');
        }

        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
        header('Access-Control-Max-Age: 86400');

        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
            http_response_code(204);
            exit;
        }
    }

    public static function json(array $payload, int $statusCode = 200): never
    {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, no-cache, must-revalidate');
        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function getJsonBody(): array
    {
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            return [];
        }

        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : [];
    }
}
