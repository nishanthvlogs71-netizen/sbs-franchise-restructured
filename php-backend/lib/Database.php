<?php
declare(strict_types=1);

final class Database
{
    private static ?PDO $instance = null;

    public static function connection(array $dbConfig): PDO
    {
        if (self::$instance !== null) {
            return self::$instance;
        }

        $host = trim((string) ($dbConfig['host'] ?? '127.0.0.1'));
        $port = trim((string) ($dbConfig['port'] ?? '3306'));
        $name = trim((string) ($dbConfig['name'] ?? 'sbs_franchise'));
        $user = (string) ($dbConfig['user'] ?? '');
        $pass = (string) ($dbConfig['pass'] ?? '');
        $sslMode = strtolower(trim((string) ($dbConfig['ssl_mode'] ?? 'preferred')));
        $sslCa = trim((string) ($dbConfig['ssl_ca'] ?? ''));

        if ($host === '' || str_starts_with($host, 'YOUR_') || $user === '' || str_starts_with($user, 'YOUR_')) {
            throw new RuntimeException('Database host or username is not configured.');
        }

        $dsn = sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
            $host,
            $port,
            $name
        );

        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => (int) ($dbConfig['timeout'] ?? 5),
        ];

        // Configure TLS/SSL for managed cloud MySQL providers (TiDB Cloud, PlanetScale, Aiven, RDS, Azure)
        if ($sslMode !== 'disabled' && $sslMode !== 'off' && $sslMode !== 'false') {
            $caCandidates = [];
            if ($sslCa !== '') {
                $caCandidates[] = $sslCa;
            } else {
                // Common Linux/Alpine/Debian CA bundle locations (used in Docker / Vercel Container Runtime)
                $caCandidates = [
                    '/etc/ssl/certs/ca-certificates.crt',
                    '/etc/pki/tls/certs/ca-bundle.crt',
                    '/etc/ssl/cert.pem',
                ];
            }

            $resolvedCa = null;
            foreach ($caCandidates as $candidate) {
                if (is_file($candidate) && is_readable($candidate)) {
                    $resolvedCa = $candidate;
                    break;
                }
            }

            if ($resolvedCa !== null && defined('PDO::MYSQL_ATTR_SSL_CA')) {
                $options[PDO::MYSQL_ATTR_SSL_CA] = $resolvedCa;
            }
            if (defined('PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT')) {
                $verifyCert = in_array($sslMode, ['verify_ca', 'verify_identity', 'strict'], true)
                    || ($sslMode === 'required' && $resolvedCa !== null);
                $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = $verifyCert;
            }
        }

        try {
            self::$instance = new PDO($dsn, $user, $pass, $options);
        } catch (PDOException $e) {
            // Log sanitized diagnostics (never log DB_PASS or full DSN with credentials)
            error_log(sprintf(
                '[SBS-DB] Connection failed host=%s port=%s db=%s ssl_mode=%s code=%s',
                $host,
                $port,
                $name,
                $sslMode,
                (string) $e->getCode()
            ));
            throw new RuntimeException('Database connection failed.', 0, $e);
        }

        return self::$instance;
    }

    public static function resetForTesting(): void
    {
        self::$instance = null;
    }
}
