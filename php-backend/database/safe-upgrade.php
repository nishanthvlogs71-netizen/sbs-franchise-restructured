<?php
declare(strict_types=1);

/**
 * Safe, non-destructive MySQL 8 / TiDB / MariaDB column upgrader.
 * Replaces MariaDB-only "ALTER TABLE ... ADD COLUMN IF NOT EXISTS" with
 * INFORMATION_SCHEMA checks so existing databases upgrade cleanly on MySQL 8+.
 *
 * Usage:
 *   php php-backend/database/safe-upgrade.php
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('CLI only.');
}

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Database.php';

$pdo = Database::connection($config['db']);

$addColumnIfMissing = static function (PDO $pdo, string $table, string $column, string $definition): void {
    $chk = $pdo->prepare(
        'SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :tbl AND COLUMN_NAME = :col'
    );
    $chk->execute([':tbl' => $table, ':col' => $column]);
    if ((int) $chk->fetchColumn() === 0) {
        $pdo->exec(sprintf('ALTER TABLE `%s` ADD COLUMN `%s` %s', $table, $column, $definition));
        echo "[ADDED] {$table}.{$column}\n";
    } else {
        echo "[OK]    {$table}.{$column} already exists\n";
    }
};

$columns = [
    ['franchise_brands', 'investment_summary', 'VARCHAR(255) NULL AFTER `max_investment`'],
    ['franchise_brands', 'royalty_percent', 'DECIMAL(5,2) NULL AFTER `investment_summary`'],
    ['franchise_brands', 'support_summary', 'TEXT NULL AFTER `royalty_percent`'],
    ['franchise_brands', 'headquarters_city', 'VARCHAR(100) NULL AFTER `support_summary`'],
    ['franchise_applications', 'rejection_reason', 'TEXT NULL AFTER `status`'],
    ['franchise_applications', 'admin_notes', 'TEXT NULL AFTER `rejection_reason`'],
    ['franchise_applications', 'evaluation_score', 'DECIMAL(5,2) NULL AFTER `admin_notes`'],
    ['mail_logs', 'event_key', 'VARCHAR(60) NULL AFTER `enquiry_id`'],
    ['mail_logs', 'entity_type', 'VARCHAR(40) NULL AFTER `event_key`'],
    ['mail_logs', 'entity_id', 'BIGINT UNSIGNED NULL AFTER `entity_type`'],
    ['mail_logs', 'dedup_key', 'VARCHAR(120) NULL AFTER `entity_id`'],
];

foreach ($columns as [$table, $column, $definition]) {
    $addColumnIfMissing($pdo, $table, $column, $definition);
}

echo "Database column upgrade check completed.\n";
