<?php
declare(strict_types=1);

final class Auth
{
    /** Returns the signing secret, or stops with a clear error if it is missing, a placeholder or too short. */
    private static function secret(array $adminConfig): string
    {
        $secret = (string) ($adminConfig['auth_secret'] ?? '');
        if (strlen($secret) < 32 || str_contains(strtolower($secret), 'change-this')) {
            Response::json([
                'success' => false,
                'message' => 'Server is not configured: set ADMIN_AUTH_SECRET in php-backend/.env to a random value of at least 32 characters.',
            ], 500);
        }
        return $secret;
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data): string
    {
        $remainder = strlen($data) % 4;
        if ($remainder > 0) {
            $data .= str_repeat('=', 4 - $remainder);
        }
        $decoded = base64_decode(strtr($data, '-_', '+/'), true);
        return $decoded === false ? '' : $decoded;
    }

    /** Call early so a misconfigured server fails before anything is written to the database. */
    public static function assertConfigured(array $adminConfig): void
    {
        self::secret($adminConfig);
    }

    public static function extractBearerToken(): string
    {
        $authHeader = $_SERVER['HTTP_AUTHORIZATION']
            ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
            ?? $_SERVER['HTTP_X_FORWARDED_AUTHORIZATION']
            ?? '';

        if ($authHeader === '' && function_exists('apache_request_headers')) {
            $headers = apache_request_headers();
            if (is_array($headers)) {
                $authHeader = $headers['Authorization'] ?? $headers['authorization'] ?? '';
            }
        }
        if ($authHeader === '' && function_exists('getallheaders')) {
            $headers = getallheaders();
            if (is_array($headers)) {
                foreach ($headers as $k => $v) {
                    if (strcasecmp((string) $k, 'Authorization') === 0) {
                        $authHeader = (string) $v;
                        break;
                    }
                }
            }
        }

        if (!preg_match('/^Bearer\s+(.+)$/i', (string) $authHeader, $matches)) {
            return '';
        }
        return trim($matches[1]);
    }

    public static function issueToken(array $adminUser, array $adminConfig): string
    {
        $header = self::base64UrlEncode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
        $now = time();
        $jti = bin2hex(random_bytes(16));
        $payload = self::base64UrlEncode(json_encode([
            'actor_type' => 'admin',
            'sub' => (int) $adminUser['id'],
            'email' => (string) $adminUser['email'],
            'name' => (string) $adminUser['name'],
            'role' => (string) $adminUser['role'],
            'jti' => $jti,
            'iat' => $now,
            'exp' => $now + (int) ($adminConfig['token_ttl_seconds'] ?? 28800),
        ]));

        $signature = self::base64UrlEncode(
            hash_hmac('sha256', "{$header}.{$payload}", self::secret($adminConfig), true)
        );

        return "{$header}.{$payload}.{$signature}";
    }

    public static function issuePortalToken(array $portalUser, string $roleName, array $adminConfig, ?PDO $pdo = null): string
    {
        $header = self::base64UrlEncode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
        $now = time();
        $ttl = max(3600, (int) ($adminConfig['token_ttl_seconds'] ?? 28800));
        $exp = $now + $ttl;
        $jti = bin2hex(random_bytes(16));

        $payload = self::base64UrlEncode(json_encode([
            'actor_type' => 'user',
            'sub' => (int) $portalUser['id'],
            'email' => (string) $portalUser['email'],
            'name' => (string) $portalUser['full_name'],
            'role' => $roleName,
            'role_id' => (int) $portalUser['role_id'],
            'jti' => $jti,
            'iat' => $now,
            'exp' => $exp,
        ]));

        $signature = self::base64UrlEncode(
            hash_hmac('sha256', "{$header}.{$payload}", self::secret($adminConfig), true)
        );

        $token = "{$header}.{$payload}.{$signature}";

        if ($pdo !== null) {
            $stmt = $pdo->prepare(
                'INSERT INTO auth_tokens (user_id, token_hash, purpose, expires_at) VALUES (:uid, :hash, :purpose, :exp)'
            );
            $stmt->execute([
                ':uid' => (int) $portalUser['id'],
                ':hash' => hash('sha256', $token),
                ':purpose' => 'session',
                ':exp' => date('Y-m-d H:i:s', $exp),
            ]);
        }

        return $token;
    }

    public static function verifyToken(string $token, array $adminConfig): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return null;
        }

        [$header, $payload, $signature] = $parts;
        $expected = self::base64UrlEncode(
            hash_hmac('sha256', "{$header}.{$payload}", self::secret($adminConfig), true)
        );

        if (!hash_equals($expected, $signature)) {
            return null;
        }

        $claims = json_decode(self::base64UrlDecode($payload), true);
        if (!is_array($claims) || !isset($claims['exp']) || (int) $claims['exp'] < time()) {
            return null;
        }

        if (($claims['actor_type'] ?? 'admin') === 'admin' && self::isAdminTokenRevoked($token, $claims)) {
            return null;
        }

        return $claims;
    }

    public static function requireAdmin(array $adminConfig, array $allowedRoles = []): array
    {
        $token = self::extractBearerToken();
        if ($token === '') {
            Response::json(['success' => false, 'message' => 'Authentication required.'], 401);
        }

        $claims = self::verifyToken($token, $adminConfig);
        if ($claims === null || ($claims['actor_type'] ?? 'admin') !== 'admin') {
            Response::json(['success' => false, 'message' => 'Invalid or expired admin session token.'], 401);
        }

        if ($allowedRoles !== [] && !in_array((string) ($claims['role'] ?? ''), $allowedRoles, true)) {
            Response::json(['success' => false, 'message' => 'Forbidden: insufficient admin role permissions.'], 403);
        }

        return $claims;
    }

    public static function revokeAdminToken(string $token, array $adminConfig): void
    {
        if ($token === '') {
            return;
        }
        $claims = self::verifyToken($token, $adminConfig);
        $exp = $claims !== null ? (int) ($claims['exp'] ?? (time() + 28800)) : (time() + 28800);
        $key = self::adminRevocationKey($token, $claims);
        $dir = self::revocationDir();
        if (!is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }
        @file_put_contents($dir . DIRECTORY_SEPARATOR . $key . '.exp', (string) $exp);
    }

    private static function revocationDir(): string
    {
        return rtrim(sys_get_temp_dir(), '\\/') . DIRECTORY_SEPARATOR . 'sbs_revoked_admin_tokens';
    }

    private static function adminRevocationKey(string $token, ?array $claims): string
    {
        $jti = is_array($claims) ? (string) ($claims['jti'] ?? '') : '';
        return hash('sha256', $jti !== '' ? 'jti:' . $jti : 'tok:' . $token);
    }

    private static function isAdminTokenRevoked(string $token, array $claims): bool
    {
        $file = self::revocationDir() . DIRECTORY_SEPARATOR . self::adminRevocationKey($token, $claims) . '.exp';
        if (!is_file($file)) {
            return false;
        }
        $exp = (int) trim((string) @file_get_contents($file));
        if ($exp > 0 && $exp < time()) {
            @unlink($file);
            return false;
        }
        return true;
    }

    public static function requirePortalUser(array $adminConfig, PDO $pdo, array $allowedRoles = []): array
    {
        $token = self::extractBearerToken();
        if ($token === '') {
            Response::json(['success' => false, 'message' => 'Authentication required.'], 401);
        }

        $claims = self::verifyToken($token, $adminConfig);
        if ($claims === null || ($claims['actor_type'] ?? '') !== 'user') {
            Response::json(['success' => false, 'message' => 'Invalid or expired session token.'], 401);
        }

        $user = self::resolvePortalUser($token, $claims, $pdo);
        if ($user === null) {
            Response::json(['success' => false, 'message' => 'Session expired or account deactivated.'], 401);
        }

        if ($allowedRoles !== [] && !in_array($user['role'], $allowedRoles, true)) {
            Response::json(['success' => false, 'message' => 'Forbidden: insufficient role permissions.'], 403);
        }

        return $user;
    }

    public static function requireAnyAuth(array $adminConfig, PDO $pdo, array $allowedRoles = []): array
    {
        $token = self::extractBearerToken();
        if ($token === '') {
            Response::json(['success' => false, 'message' => 'Authentication required.'], 401);
        }

        $claims = self::verifyToken($token, $adminConfig);
        if ($claims === null) {
            Response::json(['success' => false, 'message' => 'Invalid or expired session token.'], 401);
        }

        if (($claims['actor_type'] ?? 'admin') === 'admin') {
            $actor = [
                'actor_type' => 'admin',
                'id' => (int) ($claims['sub'] ?? 0),
                'email' => (string) ($claims['email'] ?? ''),
                'name' => (string) ($claims['name'] ?? 'Admin'),
                'role' => (string) ($claims['role'] ?? 'super_admin'),
                'permissions' => ['*'],
            ];
            if ($allowedRoles !== [] && !in_array('admin', $allowedRoles, true) && !in_array($actor['role'], $allowedRoles, true)) {
                Response::json(['success' => false, 'message' => 'Forbidden.'], 403);
            }
            return $actor;
        }

        $user = self::resolvePortalUser($token, $claims, $pdo);
        if ($user === null) {
            Response::json(['success' => false, 'message' => 'Session expired or account deactivated.'], 401);
        }

        if ($allowedRoles !== [] && !in_array($user['role'], $allowedRoles, true)) {
            Response::json(['success' => false, 'message' => 'Forbidden: insufficient role permissions.'], 403);
        }

        return $user;
    }

    public static function optionalAuth(array $adminConfig, PDO $pdo): ?array
    {
        $token = self::extractBearerToken();
        if ($token === '') {
            return null;
        }
        $claims = self::verifyToken($token, $adminConfig);
        if ($claims === null) {
            return null;
        }
        if (($claims['actor_type'] ?? 'admin') === 'admin') {
            return [
                'actor_type' => 'admin',
                'id' => (int) ($claims['sub'] ?? 0),
                'email' => (string) ($claims['email'] ?? ''),
                'name' => (string) ($claims['name'] ?? 'Admin'),
                'role' => (string) ($claims['role'] ?? 'super_admin'),
                'permissions' => ['*'],
            ];
        }
        return self::resolvePortalUser($token, $claims, $pdo);
    }

    public static function revokeToken(string $token, PDO $pdo): void
    {
        if ($token === '') {
            return;
        }
        $stmt = $pdo->prepare('DELETE FROM auth_tokens WHERE token_hash = :hash');
        $stmt->execute([':hash' => hash('sha256', $token)]);
    }

    private static function resolvePortalUser(string $token, array $claims, PDO $pdo): ?array
    {
        $userId = (int) ($claims['sub'] ?? 0);
        if ($userId <= 0) {
            return null;
        }

        $tokStmt = $pdo->prepare(
            'SELECT id FROM auth_tokens WHERE user_id = :uid AND token_hash = :hash AND purpose = :purpose AND expires_at > NOW() LIMIT 1'
        );
        $tokStmt->execute([
            ':uid' => $userId,
            ':hash' => hash('sha256', $token),
            ':purpose' => 'session',
        ]);
        if (!$tokStmt->fetch()) {
            return null;
        }

        $uStmt = $pdo->prepare(
            'SELECT pu.id, pu.role_id, pu.full_name, pu.email, pu.phone, pu.is_active, r.name AS role_name
             FROM portal_users pu
             JOIN roles r ON r.id = pu.role_id
             WHERE pu.id = :uid LIMIT 1'
        );
        $uStmt->execute([':uid' => $userId]);
        $row = $uStmt->fetch();
        if (!$row || (int) $row['is_active'] !== 1) {
            return null;
        }

        $pStmt = $pdo->prepare(
            'SELECT p.name FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id WHERE rp.role_id = :rid'
        );
        $pStmt->execute([':rid' => (int) $row['role_id']]);
        $perms = $pStmt->fetchAll(PDO::FETCH_COLUMN);

        return [
            'actor_type' => 'user',
            'id' => (int) $row['id'],
            'role_id' => (int) $row['role_id'],
            'role' => (string) $row['role_name'],
            'name' => (string) $row['full_name'],
            'email' => (string) $row['email'],
            'phone' => (string) ($row['phone'] ?? ''),
            'permissions' => $perms,
        ];
    }
}
