<?php
declare(strict_types=1);

/**
 * Production FrankenPHP / Caddy web entrypoint.
 * Delegates every HTTP request through the strict allowlist in ../router.php.
 */
require dirname(__DIR__) . '/router.php';
