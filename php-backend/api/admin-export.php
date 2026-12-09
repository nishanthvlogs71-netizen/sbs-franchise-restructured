<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';

Response::applyCors($config['app']['allowed_origins'], !empty($config['app']['allow_vercel_previews']));

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
}

Auth::requireAdmin($config['admin']);

/**
 * Mitigate CSV formula injection (=, +, -, @, tab, CR) when opened in Excel/Sheets.
 */
$csvSafe = static function (?string $value): string {
    $str = (string) ($value ?? '');
    if ($str !== '' && preg_match('/^[=+\-@\t\r]/', $str) === 1) {
        return "'" . $str;
    }
    return $str;
};

try {
    $pdo = Database::connection($config['db']);
    $rows = $pdo->query(
        'SELECT reference_code, full_name, email, phone, city_state, profile, plan, status, mail_status, admin_notes, message, created_at
         FROM enquiries ORDER BY created_at DESC'
    )->fetchAll();

    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="sbs-franchise-enquiries.csv"');

    $out = fopen('php://output', 'w');
    fputcsv($out, [
        'Reference Code',
        'Full Name',
        'Email',
        'Phone',
        'City & State',
        'Profile',
        'Plan',
        'Status',
        'Mail Status',
        'Admin Notes',
        'Message',
        'Created At',
    ]);

    foreach ($rows as $row) {
        fputcsv($out, [
            $csvSafe($row['reference_code']),
            $csvSafe($row['full_name']),
            $csvSafe($row['email']),
            $csvSafe($row['phone']),
            $csvSafe($row['city_state']),
            $csvSafe($row['profile']),
            $csvSafe($row['plan']),
            $csvSafe($row['status']),
            $csvSafe($row['mail_status']),
            $csvSafe($row['admin_notes'] ?? ''),
            $csvSafe($row['message'] ?? ''),
            $csvSafe($row['created_at']),
        ]);
    }
    fclose($out);
    exit;
} catch (Throwable $e) {
    Response::json(['success' => false, 'message' => 'Export failed.'], 500);
}
