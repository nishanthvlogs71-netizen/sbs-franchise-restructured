<?php
declare(strict_types=1);

final class RateLimiter
{
    /**
     * Fixed-window rate limiter stored in sys_get_temp_dir().
     * Works safely in local PHP and ephemeral Vercel Container /tmp storage.
     */
    public static function check(string $bucket, string $identifier, int $maxAttempts, int $windowSeconds): void
    {
        $dir = rtrim(sys_get_temp_dir(), '\\/') . DIRECTORY_SEPARATOR . 'sbs_ratelimit';
        if (!is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }

        $key = hash('sha256', $bucket . '|' . $identifier);
        $file = $dir . DIRECTORY_SEPARATOR . $key . '.json';
        $now = time();

        $fp = @fopen($file, 'c+');
        if (!$fp) {
            return; // Fail open if temp storage is unavailable
        }

        if (@flock($fp, LOCK_EX)) {
            $raw = stream_get_contents($fp);
            $data = is_string($raw) && $raw !== '' ? json_decode($raw, true) : null;
            if (!is_array($data) || !isset($data['reset_at']) || (int) $data['reset_at'] <= $now) {
                $data = [
                    'count' => 1,
                    'reset_at' => $now + $windowSeconds,
                ];
            } else {
                $data['count'] = (int) ($data['count'] ?? 0) + 1;
            }

            ftruncate($fp, 0);
            rewind($fp);
            fwrite($fp, (string) json_encode($data));
            fflush($fp);
            flock($fp, LOCK_UN);
            fclose($fp);

            if ((int) $data['count'] > $maxAttempts) {
                $retryAfter = max(1, (int) $data['reset_at'] - $now);
                header('Retry-After: ' . $retryAfter);
                Response::json([
                    'success' => false,
                    'message' => 'Too many requests. Please wait a few minutes and try again.',
                    'retryAfterSeconds' => $retryAfter,
                ], 429);
            }
        } else {
            fclose($fp);
        }
    }

    public static function clientIp(): string
    {
        $forwarded = (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? '');
        if ($forwarded !== '') {
            $first = trim(explode(',', $forwarded)[0]);
            if (filter_var($first, FILTER_VALIDATE_IP)) {
                return $first;
            }
        }
        $realIp = trim((string) ($_SERVER['HTTP_X_REAL_IP'] ?? ''));
        if ($realIp !== '' && filter_var($realIp, FILTER_VALIDATE_IP)) {
            return $realIp;
        }
        return (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
    }
}
