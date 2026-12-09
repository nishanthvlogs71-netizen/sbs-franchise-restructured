<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/Audit.php';

Response::applyCors($config['app']['allowed_origins']);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

function makeSlug(string $text): string
{
    $slug = strtolower(trim($text));
    $slug = preg_replace('/[^a-z0-9]+/', '-', $slug) ?: 'brand';
    return trim($slug, '-');
}

try {
    $pdo = Database::connection($config['db']);
    $actor = Auth::optionalAuth($config['admin'], $pdo);

    if ($method === 'GET') {
        $scope = trim((string) ($_GET['scope'] ?? 'public'));
        $categoryId = isset($_GET['category_id']) && $_GET['category_id'] !== '' ? (int) $_GET['category_id'] : null;
        $search = trim((string) ($_GET['search'] ?? ''));

        $where = [];
        $params = [];

        if ($scope === 'mine' && $actor && $actor['actor_type'] === 'user' && $actor['role'] === 'franchisor') {
            $fpStmt = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE user_id = :uid LIMIT 1');
            $fpStmt->execute([':uid' => $actor['id']]);
            $fpId = (int) ($fpStmt->fetchColumn() ?: 0);
            $where[] = 'fb.franchisor_id = :fid';
            $params[':fid'] = $fpId;
        } elseif ($scope === 'admin' && $actor && $actor['actor_type'] === 'admin') {
            // Admin sees all brands
        } else {
            $where[] = 'fb.is_published = 1';
        }

        if ($categoryId !== null && $categoryId > 0) {
            $where[] = 'fb.category_id = :cat_id';
            $params[':cat_id'] = $categoryId;
        }

        if ($search !== '') {
            $where[] = '(fb.name LIKE :s_name OR fb.tagline LIKE :s_tag OR fb.description LIKE :s_desc)';
            $like = '%' . $search . '%';
            $params[':s_name'] = $like;
            $params[':s_tag'] = $like;
            $params[':s_desc'] = $like;
        }

        $whereSql = $where !== [] ? 'WHERE ' . implode(' AND ', $where) : '';
        $sql = "SELECT fb.*, fc.name AS category_name, fc.slug AS category_slug,
                       fp.company_name AS franchisor_company, fp.verification_status AS franchisor_verified
                FROM franchise_brands fb
                LEFT JOIN franchise_categories fc ON fc.id = fb.category_id
                LEFT JOIN franchisor_profiles fp ON fp.id = fb.franchisor_id
                {$whereSql}
                ORDER BY fb.is_published DESC, fb.created_at DESC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $brands = $stmt->fetchAll();

        $pkgStmt = $pdo->query('SELECT * FROM franchise_packages ORDER BY investment_amount ASC, id ASC');
        $allPackages = $pkgStmt->fetchAll();
        $pkgByBrand = [];
        foreach ($allPackages as $pkg) {
            $pkgByBrand[(int) $pkg['brand_id']][] = $pkg;
        }

        $assetStmt = $pdo->query('SELECT id, brand_id, asset_type, original_name, mime_type, size_bytes, alt_text, sort_order, created_at FROM franchise_brand_assets ORDER BY sort_order ASC, id ASC');
        $allAssets = $assetStmt->fetchAll();
        $assetsByBrand = [];
        foreach ($allAssets as $a) {
            $assetsByBrand[(int) $a['brand_id']][] = $a;
        }

        foreach ($brands as &$b) {
            $bid = (int) $b['id'];
            $b['packages'] = $pkgByBrand[$bid] ?? [];
            $b['assets'] = $assetsByBrand[$bid] ?? [];
        }
        unset($b);

        $categories = $pdo->query('SELECT id, name, slug FROM franchise_categories ORDER BY name ASC')->fetchAll();

        Response::json([
            'success' => true,
            'brands' => $brands,
            'categories' => $categories,
        ]);
    }

    if ($method === 'POST') {
        $actor = Auth::requireAnyAuth($config['admin'], $pdo, ['admin', 'super_admin', 'manager', 'franchisor']);
        $input = Response::getJsonBody();
        $action = (string) ($input['action'] ?? 'brand');

        if ($action === 'package') {
            $brandId = (int) ($input['brandId'] ?? 0);
            $pkgName = trim((string) ($input['name'] ?? ''));
            $invAmount = isset($input['investmentAmount']) && $input['investmentAmount'] !== '' ? (float) $input['investmentAmount'] : null;
            $fee = isset($input['franchiseFee']) && $input['franchiseFee'] !== '' ? (float) $input['franchiseFee'] : null;
            $inclusions = trim((string) ($input['inclusions'] ?? ''));

            if ($brandId <= 0 || mb_strlen($pkgName) < 2 || mb_strlen($pkgName) > 120) {
                Response::json(['success' => false, 'message' => 'Valid brandId and package name (2–120 chars) are required.'], 422);
            }
            if (($invAmount !== null && $invAmount < 0) || ($fee !== null && $fee < 0) || mb_strlen($inclusions) > 5000) {
                Response::json(['success' => false, 'message' => 'Investment/fee must be non-negative and inclusions max 5000 chars.'], 422);
            }

            if ($actor['actor_type'] === 'user') {
                $own = $pdo->prepare(
                    'SELECT fb.id FROM franchise_brands fb JOIN franchisor_profiles fp ON fp.id = fb.franchisor_id WHERE fb.id = :bid AND fp.user_id = :uid LIMIT 1'
                );
                $own->execute([':bid' => $brandId, ':uid' => $actor['id']]);
                if (!$own->fetch()) {
                    Response::json(['success' => false, 'message' => 'You can only manage packages for your own brands.'], 403);
                }
            }

            $ins = $pdo->prepare(
                'INSERT INTO franchise_packages (brand_id, name, investment_amount, franchise_fee, inclusions, is_active)
                 VALUES (:bid, :name, :inv, :fee, :inc, 1)'
            );
            $ins->execute([
                ':bid' => $brandId,
                ':name' => $pkgName,
                ':inv' => $invAmount,
                ':fee' => $fee,
                ':inc' => $inclusions !== '' ? $inclusions : null,
            ]);
            $pkgId = (int) $pdo->lastInsertId();
            Audit::log($pdo, $actor['actor_type'], $actor['id'], 'package_created', 'franchise_packages', $pkgId, $pkgName);
            Response::json(['success' => true, 'packageId' => $pkgId, 'message' => 'Package added successfully.'], 201);
        }

        // Create Brand
        $name = trim((string) ($input['name'] ?? ''));
        $categoryId = isset($input['categoryId']) && $input['categoryId'] !== '' ? (int) $input['categoryId'] : null;
        $tagline = trim((string) ($input['tagline'] ?? ''));
        $description = trim((string) ($input['description'] ?? ''));
        $minInv = isset($input['minInvestment']) && $input['minInvestment'] !== '' ? (float) $input['minInvestment'] : null;
        $maxInv = isset($input['maxInvestment']) && $input['maxInvestment'] !== '' ? (float) $input['maxInvestment'] : null;
        $invSummary = trim((string) ($input['investmentSummary'] ?? ''));
        $royalty = isset($input['royaltyPercent']) && $input['royaltyPercent'] !== '' ? (float) $input['royaltyPercent'] : null;
        $supportSummary = trim((string) ($input['supportSummary'] ?? ''));
        $hqCity = trim((string) ($input['headquartersCity'] ?? ''));
        $spaceSqft = isset($input['spaceRequiredSqft']) && $input['spaceRequiredSqft'] !== '' ? (int) $input['spaceRequiredSqft'] : null;
        $isPublished = $actor['actor_type'] === 'admin' ? (int) (!empty($input['isPublished'])) : 1;

        if (mb_strlen($name) < 3 || mb_strlen($name) > 160) {
            Response::json(['success' => false, 'message' => 'Brand name must be between 3 and 160 characters.'], 422);
        }
        if (mb_strlen($tagline) > 255 || mb_strlen($invSummary) > 255 || mb_strlen($hqCity) > 100 || mb_strlen($description) > 10000 || mb_strlen($supportSummary) > 5000) {
            Response::json(['success' => false, 'message' => 'One or more brand text fields exceed maximum length.'], 422);
        }
        if (($minInv !== null && $minInv < 0) || ($maxInv !== null && $maxInv < 0)) {
            Response::json(['success' => false, 'message' => 'Investment values cannot be negative.'], 422);
        }
        if ($royalty !== null && ($royalty < 0 || $royalty > 100)) {
            Response::json(['success' => false, 'message' => 'Royalty percentage must be between 0 and 100.'], 422);
        }
        if ($minInv !== null && $maxInv !== null && $maxInv < $minInv) {
            Response::json(['success' => false, 'message' => 'Max investment must be >= min investment.'], 422);
        }

        $franchisorId = null;
        if ($actor['actor_type'] === 'user') {
            $fpStmt = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE user_id = :uid LIMIT 1');
            $fpStmt->execute([':uid' => $actor['id']]);
            $franchisorId = (int) ($fpStmt->fetchColumn() ?: 0);
            if ($franchisorId <= 0) {
                $pdo->prepare('INSERT INTO franchisor_profiles (user_id, company_name) VALUES (:uid, :comp)')
                    ->execute([':uid' => $actor['id'], ':comp' => $actor['name']]);
                $franchisorId = (int) $pdo->lastInsertId();
            }
        } elseif (!empty($input['franchisorId'])) {
            $franchisorId = (int) $input['franchisorId'];
        }

        $baseSlug = makeSlug($name);
        $slug = $baseSlug;
        $i = 1;
        while (true) {
            $chk = $pdo->prepare('SELECT id FROM franchise_brands WHERE slug = :slug LIMIT 1');
            $chk->execute([':slug' => $slug]);
            if (!$chk->fetch()) {
                break;
            }
            $slug = $baseSlug . '-' . (++$i);
        }

        $ins = $pdo->prepare(
            'INSERT INTO franchise_brands (franchisor_id, category_id, name, slug, tagline, description, min_investment, max_investment, investment_summary, royalty_percent, support_summary, headquarters_city, space_required_sqft, is_published)
             VALUES (:fid, :cid, :name, :slug, :tagline, :desc, :min_inv, :max_inv, :inv_sum, :royalty, :support, :hq, :sqft, :pub)'
        );
        $ins->execute([
            ':fid' => $franchisorId,
            ':cid' => $categoryId,
            ':name' => $name,
            ':slug' => $slug,
            ':tagline' => $tagline !== '' ? $tagline : null,
            ':desc' => $description !== '' ? $description : null,
            ':min_inv' => $minInv,
            ':max_inv' => $maxInv,
            ':inv_sum' => $invSummary !== '' ? $invSummary : null,
            ':royalty' => $royalty,
            ':support' => $supportSummary !== '' ? $supportSummary : null,
            ':hq' => $hqCity !== '' ? $hqCity : null,
            ':sqft' => $spaceSqft,
            ':pub' => $isPublished,
        ]);
        $brandId = (int) $pdo->lastInsertId();

        Audit::log($pdo, $actor['actor_type'], $actor['id'], 'brand_created', 'franchise_brands', $brandId, $name);
        Audit::notify($pdo, null, true, 'brand_created', "New franchise brand listed: {$name}", "Brand slug: {$slug}", '/admin');

        Response::json(['success' => true, 'brandId' => $brandId, 'slug' => $slug, 'message' => 'Franchise brand created.'], 201);
    }

    if ($method === 'PATCH') {
        $actor = Auth::requireAnyAuth($config['admin'], $pdo, ['admin', 'super_admin', 'manager', 'franchisor']);
        $input = Response::getJsonBody();
        $action = (string) ($input['action'] ?? 'brand');

        if ($action === 'package') {
            $pkgId = (int) ($input['packageId'] ?? 0);
            if ($pkgId <= 0) {
                Response::json(['success' => false, 'message' => 'Valid packageId is required.'], 422);
            }
            $pStmt = $pdo->prepare('SELECT fp.*, fb.franchisor_id FROM franchise_packages fp JOIN franchise_brands fb ON fb.id = fp.brand_id WHERE fp.id = :id LIMIT 1');
            $pStmt->execute([':id' => $pkgId]);
            $pkg = $pStmt->fetch();
            if (!$pkg) {
                Response::json(['success' => false, 'message' => 'Package not found.'], 404);
            }
            if ($actor['actor_type'] === 'user') {
                $own = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE id = :fid AND user_id = :uid LIMIT 1');
                $own->execute([':fid' => (int) ($pkg['franchisor_id'] ?? 0), ':uid' => $actor['id']]);
                if (!$own->fetch()) {
                    Response::json(['success' => false, 'message' => 'Forbidden.'], 403);
                }
            }
            $nextPkgName = trim((string) ($input['name'] ?? $pkg['name']));
            if (mb_strlen($nextPkgName) < 2 || mb_strlen($nextPkgName) > 120) {
                Response::json(['success' => false, 'message' => 'Package name must be between 2 and 120 characters.'], 422);
            }
            $pdo->prepare(
                'UPDATE franchise_packages SET name = :name, investment_amount = :inv, franchise_fee = :fee, inclusions = :inc, is_active = :active WHERE id = :id'
            )->execute([
                ':name' => $nextPkgName,
                ':inv' => array_key_exists('investmentAmount', $input) ? ($input['investmentAmount'] !== '' ? max(0.0, (float) $input['investmentAmount']) : null) : $pkg['investment_amount'],
                ':fee' => array_key_exists('franchiseFee', $input) ? ($input['franchiseFee'] !== '' ? max(0.0, (float) $input['franchiseFee']) : null) : $pkg['franchise_fee'],
                ':inc' => array_key_exists('inclusions', $input) ? mb_substr(trim((string) $input['inclusions']), 0, 5000) : $pkg['inclusions'],
                ':active' => array_key_exists('isActive', $input) ? (int) ((bool) $input['isActive']) : (int) $pkg['is_active'],
                ':id' => $pkgId,
            ]);
            Response::json(['success' => true, 'message' => 'Package updated.']);
        }

        $brandId = (int) ($input['id'] ?? 0);
        if ($brandId <= 0) {
            Response::json(['success' => false, 'message' => 'Valid brand id is required.'], 422);
        }
        $bStmt = $pdo->prepare('SELECT * FROM franchise_brands WHERE id = :id LIMIT 1');
        $bStmt->execute([':id' => $brandId]);
        $brand = $bStmt->fetch();
        if (!$brand) {
            Response::json(['success' => false, 'message' => 'Brand not found.'], 404);
        }

        if ($actor['actor_type'] === 'user') {
            $own = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE id = :fid AND user_id = :uid LIMIT 1');
            $own->execute([':fid' => (int) ($brand['franchisor_id'] ?? 0), ':uid' => $actor['id']]);
            if (!$own->fetch()) {
                Response::json(['success' => false, 'message' => 'You can only edit your own brands.'], 403);
            }
        }

        $nextName = trim((string) ($input['name'] ?? $brand['name']));
        if (mb_strlen($nextName) < 3 || mb_strlen($nextName) > 160) {
            Response::json(['success' => false, 'message' => 'Brand name must be between 3 and 160 characters.'], 422);
        }
        $nextMinInv = array_key_exists('minInvestment', $input) ? ($input['minInvestment'] !== '' ? (float) $input['minInvestment'] : null) : ($brand['min_investment'] !== null ? (float) $brand['min_investment'] : null);
        $nextMaxInv = array_key_exists('maxInvestment', $input) ? ($input['maxInvestment'] !== '' ? (float) $input['maxInvestment'] : null) : ($brand['max_investment'] !== null ? (float) $brand['max_investment'] : null);
        if (($nextMinInv !== null && $nextMinInv < 0) || ($nextMaxInv !== null && $nextMaxInv < 0)) {
            Response::json(['success' => false, 'message' => 'Investment values cannot be negative.'], 422);
        }
        if ($nextMinInv !== null && $nextMaxInv !== null && $nextMaxInv < $nextMinInv) {
            Response::json(['success' => false, 'message' => 'Max investment must be >= min investment.'], 422);
        }
        $nextRoyalty = array_key_exists('royaltyPercent', $input) ? ($input['royaltyPercent'] !== '' ? (float) $input['royaltyPercent'] : null) : ($brand['royalty_percent'] !== null ? (float) $brand['royalty_percent'] : null);
        if ($nextRoyalty !== null && ($nextRoyalty < 0 || $nextRoyalty > 100)) {
            Response::json(['success' => false, 'message' => 'Royalty percentage must be between 0 and 100.'], 422);
        }
        $nextTagline = array_key_exists('tagline', $input) ? trim((string) $input['tagline']) : (string) ($brand['tagline'] ?? '');
        $nextDesc = array_key_exists('description', $input) ? trim((string) $input['description']) : (string) ($brand['description'] ?? '');
        $nextInvSum = array_key_exists('investmentSummary', $input) ? trim((string) $input['investmentSummary']) : (string) ($brand['investment_summary'] ?? '');
        $nextSupport = array_key_exists('supportSummary', $input) ? trim((string) $input['supportSummary']) : (string) ($brand['support_summary'] ?? '');
        $nextHq = array_key_exists('headquartersCity', $input) ? trim((string) $input['headquartersCity']) : (string) ($brand['headquarters_city'] ?? '');
        if (mb_strlen($nextTagline) > 255 || mb_strlen($nextInvSum) > 255 || mb_strlen($nextHq) > 100 || mb_strlen($nextDesc) > 10000 || mb_strlen($nextSupport) > 5000) {
            Response::json(['success' => false, 'message' => 'One or more brand text fields exceed maximum length.'], 422);
        }
        $nextPub = array_key_exists('isPublished', $input) ? (int) ((bool) $input['isPublished']) : (int) $brand['is_published'];

        $pdo->prepare(
            'UPDATE franchise_brands
             SET category_id = :cid, name = :name, tagline = :tagline, description = :desc,
                 min_investment = :min_inv, max_investment = :max_inv, investment_summary = :inv_sum,
                 royalty_percent = :royalty, support_summary = :support, headquarters_city = :hq,
                 space_required_sqft = :sqft, is_published = :pub
             WHERE id = :id'
        )->execute([
            ':cid' => array_key_exists('categoryId', $input) ? ($input['categoryId'] !== '' ? (int) $input['categoryId'] : null) : $brand['category_id'],
            ':name' => $nextName,
            ':tagline' => $nextTagline !== '' ? $nextTagline : null,
            ':desc' => $nextDesc !== '' ? $nextDesc : null,
            ':min_inv' => $nextMinInv,
            ':max_inv' => $nextMaxInv,
            ':inv_sum' => $nextInvSum !== '' ? $nextInvSum : null,
            ':royalty' => $nextRoyalty,
            ':support' => $nextSupport !== '' ? $nextSupport : null,
            ':hq' => $nextHq !== '' ? $nextHq : null,
            ':sqft' => array_key_exists('spaceRequiredSqft', $input) ? ($input['spaceRequiredSqft'] !== '' ? (int) $input['spaceRequiredSqft'] : null) : $brand['space_required_sqft'],
            ':pub' => $nextPub,
            ':id' => $brandId,
        ]);

        Audit::log($pdo, $actor['actor_type'], $actor['id'], 'brand_updated', 'franchise_brands', $brandId, $nextName);
        Response::json(['success' => true, 'message' => 'Brand updated.']);
    }

    if ($method === 'DELETE') {
        $actor = Auth::requireAnyAuth($config['admin'], $pdo, ['admin', 'super_admin', 'manager', 'franchisor']);
        $pkgId = (int) ($_GET['packageId'] ?? 0);
        if ($pkgId > 0) {
            $pStmt = $pdo->prepare('SELECT fp.id, fb.franchisor_id FROM franchise_packages fp JOIN franchise_brands fb ON fb.id = fp.brand_id WHERE fp.id = :id LIMIT 1');
            $pStmt->execute([':id' => $pkgId]);
            $pkg = $pStmt->fetch();
            if (!$pkg) {
                Response::json(['success' => false, 'message' => 'Package not found.'], 404);
            }
            if ($actor['actor_type'] === 'user') {
                $own = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE id = :fid AND user_id = :uid LIMIT 1');
                $own->execute([':fid' => (int) ($pkg['franchisor_id'] ?? 0), ':uid' => $actor['id']]);
                if (!$own->fetch()) {
                    Response::json(['success' => false, 'message' => 'Forbidden.'], 403);
                }
            }
            $pdo->prepare('DELETE FROM franchise_packages WHERE id = :id')->execute([':id' => $pkgId]);
            Response::json(['success' => true, 'message' => 'Package deleted.']);
        }
        Response::json(['success' => false, 'message' => 'Specify packageId to delete.'], 422);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    Response::json([
        'success' => false,
        'message' => 'Brand API error.',
        'error' => $config['app']['env'] === 'development' ? $e->getMessage() : null,
    ], 500);
}
