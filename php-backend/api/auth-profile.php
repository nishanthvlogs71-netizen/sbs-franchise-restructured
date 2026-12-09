<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/Audit.php';

Response::applyCors($config['app']['allowed_origins']);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = Database::connection($config['db']);
    $user = Auth::requirePortalUser($config['admin'], $pdo);

    if ($method === 'GET') {
        $profile = null;
        if ($user['role'] === 'franchisor') {
            $stmt = $pdo->prepare('SELECT * FROM franchisor_profiles WHERE user_id = :uid LIMIT 1');
            $stmt->execute([':uid' => $user['id']]);
            $profile = $stmt->fetch() ?: null;
        } elseif ($user['role'] === 'franchisee') {
            $stmt = $pdo->prepare('SELECT * FROM franchisee_profiles WHERE user_id = :uid LIMIT 1');
            $stmt->execute([':uid' => $user['id']]);
            $profile = $stmt->fetch() ?: null;
        }

        Response::json([
            'success' => true,
            'user' => [
                'id' => $user['id'],
                'fullName' => $user['name'],
                'email' => $user['email'],
                'phone' => $user['phone'],
                'role' => $user['role'],
                'permissions' => $user['permissions'],
            ],
            'profile' => $profile,
        ]);
    }

    if ($method === 'PATCH') {
        $input = Response::getJsonBody();
        $fullName = trim((string) ($input['fullName'] ?? $user['name']));
        $phone = trim((string) ($input['phone'] ?? $user['phone']));

        if (mb_strlen($fullName) < 2) {
            Response::json(['success' => false, 'message' => 'Full name must be at least 2 characters.'], 422);
        }

        if (!empty($input['newPassword'])) {
            $current = (string) ($input['currentPassword'] ?? '');
            $next = (string) $input['newPassword'];
            if (strlen($next) < 8) {
                Response::json(['success' => false, 'message' => 'New password must be at least 8 characters.'], 422);
            }
            $pwStmt = $pdo->prepare('SELECT password_hash FROM portal_users WHERE id = :id LIMIT 1');
            $pwStmt->execute([':id' => $user['id']]);
            $pwRow = $pwStmt->fetch();
            if (!$pwRow || !password_verify($current, (string) $pwRow['password_hash'])) {
                Response::json(['success' => false, 'message' => 'Current password is incorrect.'], 400);
            }
            $pdo->prepare('UPDATE portal_users SET password_hash = :ph WHERE id = :id')
                ->execute([':ph' => password_hash($next, PASSWORD_BCRYPT), ':id' => $user['id']]);
        }

        $pdo->prepare('UPDATE portal_users SET full_name = :name, phone = :phone WHERE id = :id')
            ->execute([':name' => $fullName, ':phone' => $phone !== '' ? $phone : null, ':id' => $user['id']]);

        if ($user['role'] === 'franchisor') {
            $company = trim((string) ($input['companyName'] ?? ''));
            $website = trim((string) ($input['website'] ?? ''));
            $address = trim((string) ($input['address'] ?? ''));
            $city = trim((string) ($input['city'] ?? ''));
            $state = trim((string) ($input['state'] ?? ''));
            $exists = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE user_id = :uid LIMIT 1');
            $exists->execute([':uid' => $user['id']]);
            if ($exists->fetch()) {
                $pdo->prepare(
                    "UPDATE franchisor_profiles SET company_name = COALESCE(NULLIF(:company, ''), company_name), website = :website, address = :address, city = :city, state = :state WHERE user_id = :uid"
                )->execute([
                    ':company' => $company,
                    ':website' => $website !== '' ? $website : null,
                    ':address' => $address !== '' ? $address : null,
                    ':city' => $city !== '' ? $city : null,
                    ':state' => $state !== '' ? $state : null,
                    ':uid' => $user['id'],
                ]);
            }
        } elseif ($user['role'] === 'franchisee') {
            $city = trim((string) ($input['city'] ?? ''));
            $state = trim((string) ($input['state'] ?? ''));
            $occupation = trim((string) ($input['occupation'] ?? ''));
            $imin = isset($input['investmentMin']) && $input['investmentMin'] !== '' ? (float) $input['investmentMin'] : null;
            $imax = isset($input['investmentMax']) && $input['investmentMax'] !== '' ? (float) $input['investmentMax'] : null;
            $prefCat = isset($input['preferredCategoryId']) && $input['preferredCategoryId'] !== '' ? (int) $input['preferredCategoryId'] : null;

            $pdo->prepare(
                'UPDATE franchisee_profiles SET city = :city, state = :state, occupation = :occ, investment_capacity_min = :imin, investment_capacity_max = :imax, preferred_category_id = :cat WHERE user_id = :uid'
            )->execute([
                ':city' => $city !== '' ? $city : null,
                ':state' => $state !== '' ? $state : null,
                ':occ' => $occupation !== '' ? $occupation : null,
                ':imin' => $imin,
                ':imax' => $imax,
                ':cat' => $prefCat,
                ':uid' => $user['id'],
            ]);
        }

        Audit::log($pdo, 'user', $user['id'], 'profile_updated', 'portal_users', $user['id']);
        Response::json(['success' => true, 'message' => 'Profile updated successfully.']);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    Response::json([
        'success' => false,
        'message' => 'Profile request failed.',
        'error' => $config['app']['env'] === 'development' ? $e->getMessage() : null,
    ], 500);
}
