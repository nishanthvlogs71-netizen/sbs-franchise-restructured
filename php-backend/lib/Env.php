<?php
declare(strict_types=1);

/**
 * Minimal .env loader. Real environment variables (e.g. set by Vercel, Docker, or host)
 * take priority over values in the .env file across getenv(), $_ENV, and $_SERVER.
 */
final class Env
{
    /** @var array<string,string> */
    private static array $values = [];
    private static bool $loaded = false;

    public static function load(string $file): void
    {
        self::$loaded = true;
        if (!is_file($file) || !is_readable($file)) {
            return;
        }

        foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
            $line = trim($line);
            if ($line === '' || $line[0] === '#' || !str_contains($line, '=')) {
                continue;
            }
            [$key, $value] = explode('=', $line, 2);
            $key = trim($key);
            $value = trim($value);

            if (strlen($value) >= 2 && ($value[0] === '"' || $value[0] === "'") && str_ends_with($value, $value[0])) {
                $value = substr($value, 1, -1);
            } else {
                // allow trailing comments:  KEY=value # comment
                $value = trim((string) preg_replace('/\s+#.*$/', '', $value));
            }

            if ($key !== '' && preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $key)) {
                self::$values[$key] = $value;
            }
        }
    }

    public static function has(string $key): bool
    {
        return getenv($key) !== false
            || array_key_exists($key, $_ENV)
            || array_key_exists($key, $_SERVER)
            || array_key_exists($key, self::$values);
    }

    public static function get(string $key, string $default = ''): string
    {
        $fromHost = getenv($key);
        if ($fromHost !== false) {
            return (string) $fromHost;
        }
        if (array_key_exists($key, $_ENV) && is_scalar($_ENV[$key])) {
            return (string) $_ENV[$key];
        }
        if (array_key_exists($key, $_SERVER) && is_scalar($_SERVER[$key])) {
            return (string) $_SERVER[$key];
        }
        return self::$values[$key] ?? $default;
    }

    public static function bool(string $key, bool $default = false): bool
    {
        if (!self::has($key)) {
            return $default;
        }
        return in_array(strtolower(self::get($key)), ['1', 'true', 'yes', 'on'], true);
    }

    /** @return string[] */
    public static function list(string $key, string $default = ''): array
    {
        $items = array_map(
            static fn (string $v): string => rtrim(trim($v), '/'),
            explode(',', self::get($key, $default))
        );
        return array_values(array_filter($items, static fn (string $v): bool => $v !== ''));
    }
}
