<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/Audit.php';
require_once __DIR__ . '/../lib/Upload.php';

Response::applyCors($config['app']['allowed_origins']);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = Database::connection($config['db']);
    $actor = Auth::requireAnyAuth($config['admin'], $pdo, ['admin', 'super_admin', 'manager', 'franchisor']);

    if ($method === 'POST') {
        $brandId = (int) ($_POST['brandId'] ?? 0);
        $assetType = strtolower(trim((string) ($_POST['assetType'] ?? 'gallery')));
        $altText = trim((string) ($_POST['altText'] ?? ''));

        if ($brandId <= 0 || !in_array($assetType, ['logo', 'cover', 'gallery', 'brochure', 'document'], true)) {
            Response::json(['success' => false, 'message' => 'Valid brandId and assetType are required.'], 422);
        }

        $bStmt = $pdo->prepare('SELECT id, franchisor_id, name FROM franchise_brands WHERE id = :id LIMIT 1');
        $bStmt->execute([':id' => $brandId]);
        $brand = $bStmt->fetch();
        if (!$brand) {
            Response::json(['success' => false, 'message' => 'Brand not found.'], 404);
        }

        if ($actor['actor_type'] === 'user') {
            $own = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE id = :fid AND user_id = :uid LIMIT 1');
            $own->execute([':fid' => (int) ($brand['franchisor_id'] ?? 0), ':uid' => $actor['id']]);
            if (!$own->fetch()) {
                Response::json(['success' => false, 'message' => 'You can only upload assets to your own brands.'], 403);
            }
        }

        if (!isset($_FILES['file'])) {
            Response::json(['success' => false, 'message' => 'File field "file" is required.'], 422);
        }

        $imagesOnly = in_array($assetType, ['logo', 'cover', 'gallery'], true);
        try {
            $stored = Upload::storeUploadedFile($_FILES['file'], 'brands', $config['uploads'], $imagesOnly);
        } catch (RuntimeException $e) {
            Response::json(['success' => false, 'message' => $e->getMessage()], 422);
        }

        $ins = $pdo->prepare(
            'INSERT INTO franchise_brand_assets (brand_id, asset_type, original_name, stored_path, mime_type, size_bytes, alt_text)
             VALUES (:bid, :type, :orig, :path, :mime, :size, :alt)'
        );
        $ins->execute([
            ':bid' => $brandId,
            ':type' => $assetType,
            ':orig' => $stored['original_name'],
            ':path' => $stored['stored_path'],
            ':mime' => $stored['mime_type'],
            ':size' => $stored['size_bytes'],
            ':alt' => $altText !== '' ? substr($altText, 0, 255) : ($brand['name'] . ' ' . $assetType),
        ]);
        $assetId = (int) $pdo->lastInsertId();

        Audit::log($pdo, $actor['actor_type'], $actor['id'], 'brand_asset_uploaded', 'franchise_brand_assets', $assetId, $stored['original_name']);
        Response::json([
            'success' => true,
            'assetId' => $assetId,
            'fileName' => $stored['original_name'],
            'assetType' => $assetType,
            'message' => 'Brand asset uploaded successfully.',
        ], 201);
    }

    if ($method === 'DELETE') {
        $assetId = (int) ($_GET['id'] ?? 0);
        if ($assetId <= 0) {
            Response::json(['success' => false, 'message' => 'Valid asset id is required.'], 422);
        }
        $aStmt = $pdo->prepare(
            'SELECT fba.*, fb.franchisor_id FROM franchise_brand_assets fba JOIN franchise_brands fb ON fb.id = fba.brand_id WHERE fba.id = :id LIMIT 1'
        );
        $aStmt->execute([':id' => $assetId]);
        $asset = $aStmt->fetch();
        if (!$asset) {
            Response::json(['success' => false, 'message' => 'Asset not found.'], 404);
        }
        if ($actor['actor_type'] === 'user') {
            $own = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE id = :fid AND user_id = :uid LIMIT 1');
            $own->execute([':fid' => (int) ($asset['franchisor_id'] ?? 0), ':uid' => $actor['id']]);
            if (!$own->fetch()) {
                Response::json(['success' => false, 'message' => 'Forbidden.'], 403);
            }
        }
        $pdo->prepare('DELETE FROM franchise_brand_assets WHERE id = :id')->execute([':id' => $assetId]);
        $fullPath = Upload::resolveAbsolutePath((string) $asset['stored_path'], $config['uploads']);
        if ($fullPath !== null && is_file($fullPath)) {
            @unlink($fullPath);
        }
        Response::json(['success' => true, 'message' => 'Asset deleted.']);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    Response::json([
        'success' => false,
        'message' => 'Brand asset API error.',
        'error' => ($config['app']['env'] ?? 'production') === 'development' ? $e->getMessage() : null,
    ], 500);
}
