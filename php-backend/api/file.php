<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/Upload.php';

Response::applyCors($config['app']['allowed_origins'], !empty($config['app']['allow_vercel_previews']));

if (!in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', ['GET', 'HEAD'], true)) {
    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
}

$type = trim((string) ($_GET['type'] ?? ''));
$id = (int) ($_GET['id'] ?? 0);
$download = isset($_GET['download']) && $_GET['download'] === '1';

if ($id <= 0 || !in_array($type, ['brand', 'document'], true)) {
    Response::json(['success' => false, 'message' => 'Valid file type and id are required.'], 422);
}

try {
    $pdo = Database::connection($config['db']);

    if ($type === 'brand') {
        $stmt = $pdo->prepare(
            'SELECT fba.*, fb.is_published, fb.franchisor_id
             FROM franchise_brand_assets fba
             JOIN franchise_brands fb ON fb.id = fba.brand_id
             WHERE fba.id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $id]);
        $asset = $stmt->fetch();
        if (!$asset) {
            Response::json(['success' => false, 'message' => 'Asset not found.'], 404);
        }
        if ((int) $asset['is_published'] !== 1) {
            $actor = Auth::requireAnyAuth($config['admin'], $pdo, ['admin', 'super_admin', 'manager', 'franchisor']);
            if ($actor['actor_type'] === 'user') {
                $own = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE id = :fid AND user_id = :uid LIMIT 1');
                $own->execute([':fid' => (int) ($asset['franchisor_id'] ?? 0), ':uid' => $actor['id']]);
                if (!$own->fetch()) {
                    Response::json(['success' => false, 'message' => 'Forbidden.'], 403);
                }
            }
        }
        $fullPath = Upload::resolveAbsolutePath((string) $asset['stored_path'], $config['uploads']);
        $mime = (string) $asset['mime_type'];
        $name = (string) $asset['original_name'];
    } else {
        $actor = Auth::requireAnyAuth($config['admin'], $pdo, ['admin', 'super_admin', 'manager', 'franchisor', 'franchisee']);
        $stmt = $pdo->prepare(
            'SELECT ad.*, fa.user_id, fb.franchisor_id
             FROM application_documents ad
             JOIN franchise_applications fa ON fa.id = ad.application_id
             LEFT JOIN franchise_brands fb ON fb.id = fa.brand_id
             WHERE ad.id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $id]);
        $doc = $stmt->fetch();
        if (!$doc) {
            Response::json(['success' => false, 'message' => 'Document not found.'], 404);
        }
        if ($actor['actor_type'] === 'user') {
            if ($actor['role'] === 'franchisee' && (int) ($doc['user_id'] ?? 0) !== $actor['id']) {
                Response::json(['success' => false, 'message' => 'Forbidden.'], 403);
            }
            if ($actor['role'] === 'franchisor') {
                $own = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE id = :fid AND user_id = :uid LIMIT 1');
                $own->execute([':fid' => (int) ($doc['franchisor_id'] ?? 0), ':uid' => $actor['id']]);
                if (!$own->fetch()) {
                    Response::json(['success' => false, 'message' => 'Forbidden.'], 403);
                }
            }
        }
        $fullPath = Upload::resolveAbsolutePath((string) $doc['stored_path'], $config['uploads']);
        $mime = (string) $doc['mime_type'];
        $name = (string) $doc['original_name'];
    }

    if ($fullPath === null || !is_file($fullPath)) {
        Response::json(['success' => false, 'message' => 'File not found on storage.'], 404);
    }

    header('X-Content-Type-Options: nosniff');
    header('Content-Type: ' . $mime);
    header('Content-Length: ' . (string) filesize($fullPath));
    $disposition = $download ? 'attachment' : 'inline';
    $safeFilename = str_replace(['"', "\r", "\n"], '', $name);
    header('Content-Disposition: ' . $disposition . '; filename="' . $safeFilename . '"');
    readfile($fullPath);
    exit;
} catch (Throwable $e) {
    Response::json(['success' => false, 'message' => 'Unable to serve file.'], 500);
}
