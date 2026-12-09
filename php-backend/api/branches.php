<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/Audit.php';
require_once __DIR__ . '/../lib/Mailer.php';

Response::applyCors($config['app']['allowed_origins']);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$allowedStatuses = ['planned', 'active', 'inactive', 'closed'];

try {
    $pdo = Database::connection($config['db']);
    $actor = Auth::requireAnyAuth($config['admin'], $pdo, ['admin', 'super_admin', 'manager', 'franchisor', 'franchisee', 'branch_manager']);

    if ($method === 'GET') {
        $where = [];
        $params = [];

        if ($actor['actor_type'] === 'user') {
            if ($actor['role'] === 'franchisor') {
                $fp = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE user_id = :uid LIMIT 1');
                $fp->execute([':uid' => $actor['id']]);
                $where[] = 'fb.franchisor_id = :fid';
                $params[':fid'] = (int) ($fp->fetchColumn() ?: 0);
            } elseif ($actor['role'] === 'franchisee') {
                $fe = $pdo->prepare('SELECT id FROM franchisee_profiles WHERE user_id = :uid LIMIT 1');
                $fe->execute([':uid' => $actor['id']]);
                $where[] = '(b.franchisee_id = :feid OR fa.user_id = :uid)';
                $params[':feid'] = (int) ($fe->fetchColumn() ?: 0);
                $params[':uid'] = $actor['id'];
            } elseif ($actor['role'] === 'branch_manager') {
                $where[] = 'EXISTS (SELECT 1 FROM branch_managers bm2 WHERE bm2.branch_id = b.id AND bm2.user_id = :bmuid AND bm2.unassigned_at IS NULL)';
                $params[':bmuid'] = $actor['id'];
            }
        }

        $whereSql = $where !== [] ? 'WHERE ' . implode(' AND ', $where) : '';
        $sql = "SELECT b.*, fb.name AS brand_name, fa.reference_code AS application_ref,
                       pu_fe.full_name AS franchisee_name, pu_fe.email AS franchisee_email
                FROM branches b
                JOIN franchise_brands fb ON fb.id = b.brand_id
                LEFT JOIN franchise_applications fa ON fa.id = b.application_id
                LEFT JOIN franchisee_profiles fep ON fep.id = b.franchisee_id
                LEFT JOIN portal_users pu_fe ON pu_fe.id = fep.user_id
                {$whereSql}
                ORDER BY b.created_at DESC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $branches = $stmt->fetchAll();

        $branchIds = array_map(static fn(array $r): int => (int) $r['id'], $branches);
        $mgrsByBranch = [];
        $perfByBranch = [];

        if ($branchIds !== []) {
            $ph = implode(',', array_fill(0, count($branchIds), '?'));
            $mStmt = $pdo->prepare(
                "SELECT bm.*, pu.full_name, pu.email, pu.phone
                 FROM branch_managers bm
                 JOIN portal_users pu ON pu.id = bm.user_id
                 WHERE bm.branch_id IN ({$ph}) AND bm.unassigned_at IS NULL
                 ORDER BY bm.assigned_at DESC"
            );
            $mStmt->execute($branchIds);
            foreach ($mStmt->fetchAll() as $m) {
                $mgrsByBranch[(int) $m['branch_id']][] = $m;
            }

            $pStmt = $pdo->prepare(
                "SELECT * FROM branch_performance WHERE branch_id IN ({$ph}) ORDER BY period_month DESC LIMIT 200"
            );
            $pStmt->execute($branchIds);
            foreach ($pStmt->fetchAll() as $p) {
                $perfByBranch[(int) $p['branch_id']][] = $p;
            }
        }

        $totalRevenue = 0.0;
        $totalExpenses = 0.0;
        $totalCustomers = 0;

        foreach ($branches as &$b) {
            $bid = (int) $b['id'];
            $perfs = $perfByBranch[$bid] ?? [];
            $bRev = 0.0;
            $bExp = 0.0;
            $bCust = 0;
            foreach ($perfs as $pf) {
                $bRev += (float) $pf['revenue'];
                $bExp += (float) $pf['expenses'];
                $bCust += (int) ($pf['customers_count'] ?? 0);
            }
            $totalRevenue += $bRev;
            $totalExpenses += $bExp;
            $totalCustomers += $bCust;
            $b['managers'] = $mgrsByBranch[$bid] ?? [];
            $b['performance'] = $perfs;
            $b['analytics'] = [
                'totalRevenue' => round($bRev, 2),
                'totalExpenses' => round($bExp, 2),
                'netProfit' => round($bRev - $bExp, 2),
                'totalCustomers' => $bCust,
                'monthsLogged' => count($perfs),
            ];
        }
        unset($b);

        $availableManagers = [];
        if ($actor['actor_type'] === 'admin' || $actor['role'] === 'franchisor') {
            $availableManagers = $pdo->query(
                "SELECT pu.id, pu.full_name, pu.email, r.name AS role
                 FROM portal_users pu
                 JOIN roles r ON r.id = pu.role_id
                 WHERE pu.is_active = 1
                 ORDER BY pu.full_name ASC"
            )->fetchAll();
        }

        Response::json([
            'success' => true,
            'branches' => $branches,
            'summary' => [
                'totalBranches' => count($branches),
                'activeBranches' => count(array_filter($branches, static fn(array $r): bool => $r['status'] === 'active')),
                'totalRevenue' => round($totalRevenue, 2),
                'totalExpenses' => round($totalExpenses, 2),
                'netProfit' => round($totalRevenue - $totalExpenses, 2),
                'totalCustomers' => $totalCustomers,
            ],
            'availableManagers' => $availableManagers,
        ]);
    }

    if ($method === 'POST') {
        $input = Response::getJsonBody();
        $action = (string) ($input['action'] ?? 'create_branch');

        if ($action === 'log_performance') {
            $branchId = (int) ($input['branchId'] ?? 0);
            $periodMonth = trim((string) ($input['periodMonth'] ?? date('Y-m-01')));
            if (preg_match('/^\d{4}-\d{2}$/', $periodMonth)) {
                $periodMonth .= '-01';
            }
            $revenue = (float) ($input['revenue'] ?? 0);
            $expenses = (float) ($input['expenses'] ?? 0);
            $customers = isset($input['customersCount']) && $input['customersCount'] !== '' ? (int) $input['customersCount'] : null;
            $notes = trim((string) ($input['notes'] ?? ''));

            if ($branchId <= 0 || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $periodMonth)) {
                Response::json(['success' => false, 'message' => 'Valid branchId and periodMonth (YYYY-MM) are required.'], 422);
            }
            if ($revenue < 0 || $expenses < 0 || ($customers !== null && $customers < 0) || mb_strlen($notes) > 500) {
                Response::json(['success' => false, 'message' => 'Revenue/expenses/customers must be non-negative and notes max 500 chars.'], 422);
            }

            $brCheck = $pdo->prepare(
                'SELECT b.id, fb.franchisor_id, fep.user_id AS franchisee_user_id, fa.user_id AS app_user_id
                 FROM branches b
                 JOIN franchise_brands fb ON fb.id = b.brand_id
                 LEFT JOIN franchisee_profiles fep ON fep.id = b.franchisee_id
                 LEFT JOIN franchise_applications fa ON fa.id = b.application_id
                 WHERE b.id = :id LIMIT 1'
            );
            $brCheck->execute([':id' => $branchId]);
            $brRow = $brCheck->fetch();
            if (!$brRow) {
                Response::json(['success' => false, 'message' => 'Branch not found.'], 404);
            }

            if ($actor['actor_type'] === 'user') {
                $allowed = false;
                if ($actor['role'] === 'franchisor') {
                    $own = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE id = :fid AND user_id = :uid LIMIT 1');
                    $own->execute([':fid' => (int) ($brRow['franchisor_id'] ?? 0), ':uid' => $actor['id']]);
                    $allowed = (bool) $own->fetch();
                } elseif ($actor['role'] === 'franchisee') {
                    $allowed = ((int) ($brRow['franchisee_user_id'] ?? 0) === $actor['id'])
                        || ((int) ($brRow['app_user_id'] ?? 0) === $actor['id']);
                } elseif ($actor['role'] === 'branch_manager') {
                    $bm = $pdo->prepare('SELECT id FROM branch_managers WHERE branch_id = :bid AND user_id = :uid AND unassigned_at IS NULL LIMIT 1');
                    $bm->execute([':bid' => $branchId, ':uid' => $actor['id']]);
                    $allowed = (bool) $bm->fetch();
                }
                if (!$allowed) {
                    Response::json(['success' => false, 'message' => 'Forbidden: you do not have access to log performance for this branch.'], 403);
                }
            }

            $upsert = $pdo->prepare(
                'INSERT INTO branch_performance (branch_id, period_month, revenue, expenses, customers_count, notes)
                 VALUES (:bid, :pm, :rev, :exp, :cust, :notes)
                 ON DUPLICATE KEY UPDATE revenue = VALUES(revenue), expenses = VALUES(expenses), customers_count = VALUES(customers_count), notes = VALUES(notes)'
            );
            $upsert->execute([
                ':bid' => $branchId,
                ':pm' => $periodMonth,
                ':rev' => $revenue,
                ':exp' => $expenses,
                ':cust' => $customers,
                ':notes' => $notes !== '' ? $notes : null,
            ]);

            Audit::log($pdo, $actor['actor_type'], $actor['id'], 'branch_performance_logged', 'branches', $branchId, $periodMonth);
            Response::json(['success' => true, 'message' => 'Branch performance recorded.']);
        }

        if ($action === 'assign_manager') {
            if ($actor['actor_type'] === 'user' && !in_array($actor['role'], ['franchisor'], true)) {
                Response::json(['success' => false, 'message' => 'Only Admin or Franchisor can assign branch managers.'], 403);
            }
            $branchId = (int) ($input['branchId'] ?? 0);
            $userId = (int) ($input['userId'] ?? 0);
            if ($branchId <= 0 || $userId <= 0) {
                Response::json(['success' => false, 'message' => 'Valid branchId and userId are required.'], 422);
            }

            $brCheck = $pdo->prepare(
                'SELECT b.id, fb.franchisor_id FROM branches b JOIN franchise_brands fb ON fb.id = b.brand_id WHERE b.id = :id LIMIT 1'
            );
            $brCheck->execute([':id' => $branchId]);
            $brRow = $brCheck->fetch();
            if (!$brRow) {
                Response::json(['success' => false, 'message' => 'Branch not found.'], 404);
            }
            if ($actor['actor_type'] === 'user') {
                $own = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE id = :fid AND user_id = :uid LIMIT 1');
                $own->execute([':fid' => (int) ($brRow['franchisor_id'] ?? 0), ':uid' => $actor['id']]);
                if (!$own->fetch()) {
                    Response::json(['success' => false, 'message' => 'Forbidden: you can only assign managers to your own brand branches.'], 403);
                }
            }

            $uChk = $pdo->prepare('SELECT id FROM portal_users WHERE id = :uid AND is_active = 1 LIMIT 1');
            $uChk->execute([':uid' => $userId]);
            if (!$uChk->fetch()) {
                Response::json(['success' => false, 'message' => 'Selected manager account not found or inactive.'], 404);
            }

            $stmt = $pdo->prepare(
                'INSERT INTO branch_managers (branch_id, user_id, assigned_at, unassigned_at)
                 VALUES (:bid, :uid, NOW(), NULL)
                 ON DUPLICATE KEY UPDATE assigned_at = NOW(), unassigned_at = NULL'
            );
            $stmt->execute([':bid' => $branchId, ':uid' => $userId]);
            Audit::notify($pdo, $userId, false, 'branch_assigned', 'Assigned as Branch Manager', "You have been assigned to manage branch #{$branchId}.", '/branches');
            Audit::log($pdo, $actor['actor_type'], $actor['id'], 'branch_manager_assigned', 'branches', $branchId, "User #{$userId}");
            Response::json(['success' => true, 'message' => 'Branch manager assigned.']);
        }

        // Create Branch
        if ($actor['actor_type'] === 'user' && !in_array($actor['role'], ['franchisor'], true)) {
            Response::json(['success' => false, 'message' => 'Only Admin or Franchisor can create branches.'], 403);
        }

        $brandId = (int) ($input['brandId'] ?? 0);
        $name = trim((string) ($input['name'] ?? ''));
        $code = strtoupper(trim((string) ($input['code'] ?? '')));
        $address = trim((string) ($input['address'] ?? ''));
        $city = trim((string) ($input['city'] ?? ''));
        $state = trim((string) ($input['state'] ?? ''));
        $status = in_array(($input['status'] ?? 'planned'), $allowedStatuses, true) ? (string) $input['status'] : 'planned';
        $openedOn = !empty($input['openedOn']) ? trim((string) $input['openedOn']) : null;
        $franchiseeId = !empty($input['franchiseeId']) ? (int) $input['franchiseeId'] : null;
        $applicationId = !empty($input['applicationId']) ? (int) $input['applicationId'] : null;

        if ($brandId <= 0 || mb_strlen($name) < 2 || mb_strlen($name) > 160) {
            Response::json(['success' => false, 'message' => 'Brand and branch name (2–160 chars) are required.'], 422);
        }
        if (mb_strlen($code) > 30 || mb_strlen($address) > 255 || mb_strlen($city) > 100 || mb_strlen($state) > 100) {
            Response::json(['success' => false, 'message' => 'Branch code/address/city/state exceeds maximum length.'], 422);
        }
        if ($openedOn !== null && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $openedOn)) {
            Response::json(['success' => false, 'message' => 'Opened date must use YYYY-MM-DD format.'], 422);
        }
        if ($code === '') {
            $code = 'BR-' . date('ymd') . '-' . strtoupper(bin2hex(random_bytes(2)));
        }

        $bStmt = $pdo->prepare('SELECT id, name, franchisor_id FROM franchise_brands WHERE id = :id LIMIT 1');
        $bStmt->execute([':id' => $brandId]);
        $brand = $bStmt->fetch();
        if (!$brand) {
            Response::json(['success' => false, 'message' => 'Brand not found.'], 404);
        }

        if ($actor['actor_type'] === 'user') {
            $own = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE id = :fid AND user_id = :uid LIMIT 1');
            $own->execute([':fid' => (int) ($brand['franchisor_id'] ?? 0), ':uid' => $actor['id']]);
            if (!$own->fetch()) {
                Response::json(['success' => false, 'message' => 'Forbidden: you can only create branches for your own brands.'], 403);
            }
        }

        $ins = $pdo->prepare(
            'INSERT INTO branches (brand_id, franchisee_id, application_id, name, code, address, city, state, status, opened_on)
             VALUES (:bid, :feid, :aid, :name, :code, :addr, :city, :state, :status, :opened)'
        );
        $ins->execute([
            ':bid' => $brandId,
            ':feid' => $franchiseeId,
            ':aid' => $applicationId,
            ':name' => $name,
            ':code' => $code,
            ':addr' => $address !== '' ? $address : null,
            ':city' => $city !== '' ? $city : null,
            ':state' => $state !== '' ? $state : null,
            ':status' => $status,
            ':opened' => $openedOn,
        ]);
        $branchId = (int) $pdo->lastInsertId();

        Audit::log($pdo, $actor['actor_type'], $actor['id'], 'branch_created', 'branches', $branchId, "{$name} ({$code})");
        Audit::notify($pdo, null, true, 'new_branch', "New branch created: {$name}", "{$brand['name']} • {$city}", '/admin');

        $mailResult = Mailer::sendEventEmail(
            'new_branch',
            sprintf('New Branch Created [%s] - %s', $code, $name),
            'New Franchise Branch Created',
            [
                'Branch Name' => $name,
                'Branch Code' => $code,
                'Brand' => (string) $brand['name'],
                'Status' => strtoupper($status),
                'City / State' => trim($city . ($state !== '' ? ', ' . $state : '')) ?: 'N/A',
                'Address' => $address ?: 'N/A',
                'Created By' => $actor['name'],
                'Created At' => date('Y-m-d H:i:s'),
            ],
            $config['mail'],
            $pdo,
            [
                'entity_type' => 'branch',
                'entity_id' => $branchId,
                'dedup_key' => "branch_{$branchId}",
            ]
        );

        Response::json([
            'success' => true,
            'branchId' => $branchId,
            'code' => $code,
            'mailDelivered' => $mailResult['sent'],
            'message' => 'Branch created successfully.',
        ], 201);
    }

    if ($method === 'PATCH') {
        if ($actor['actor_type'] === 'user' && !in_array($actor['role'], ['franchisor'], true)) {
            Response::json(['success' => false, 'message' => 'Only Admin or Franchisor can update branches.'], 403);
        }

        $input = Response::getJsonBody();
        $branchId = (int) ($input['id'] ?? 0);
        if ($branchId <= 0) {
            Response::json(['success' => false, 'message' => 'Valid branch id is required.'], 422);
        }
        $bStmt = $pdo->prepare(
            'SELECT b.*, fb.franchisor_id FROM branches b JOIN franchise_brands fb ON fb.id = b.brand_id WHERE b.id = :id LIMIT 1'
        );
        $bStmt->execute([':id' => $branchId]);
        $branch = $bStmt->fetch();
        if (!$branch) {
            Response::json(['success' => false, 'message' => 'Branch not found.'], 404);
        }

        if ($actor['actor_type'] === 'user') {
            $own = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE id = :fid AND user_id = :uid LIMIT 1');
            $own->execute([':fid' => (int) ($branch['franchisor_id'] ?? 0), ':uid' => $actor['id']]);
            if (!$own->fetch()) {
                Response::json(['success' => false, 'message' => 'Forbidden: you can only update branches belonging to your brands.'], 403);
            }
        }

        $nextStatus = isset($input['status']) && in_array($input['status'], $allowedStatuses, true)
            ? (string) $input['status']
            : (string) $branch['status'];
        $nextName = trim((string) ($input['name'] ?? $branch['name']));
        if (mb_strlen($nextName) < 2 || mb_strlen($nextName) > 160) {
            Response::json(['success' => false, 'message' => 'Branch name must be between 2 and 160 characters.'], 422);
        }
        $nextAddress = array_key_exists('address', $input) ? (trim((string) $input['address']) ?: null) : $branch['address'];
        $nextCity = array_key_exists('city', $input) ? (trim((string) $input['city']) ?: null) : $branch['city'];
        $nextState = array_key_exists('state', $input) ? (trim((string) $input['state']) ?: null) : $branch['state'];
        $nextOpened = array_key_exists('openedOn', $input) ? ($input['openedOn'] ?: null) : $branch['opened_on'];

        if (($nextAddress !== null && mb_strlen((string) $nextAddress) > 255) || ($nextCity !== null && mb_strlen((string) $nextCity) > 100) || ($nextState !== null && mb_strlen((string) $nextState) > 100)) {
            Response::json(['success' => false, 'message' => 'Address/city/state exceeds maximum allowed length.'], 422);
        }
        if ($nextOpened !== null && !preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $nextOpened)) {
            Response::json(['success' => false, 'message' => 'Opened date must use YYYY-MM-DD format.'], 422);
        }

        $pdo->prepare(
            'UPDATE branches SET name = :name, address = :addr, city = :city, state = :state, status = :status, opened_on = :opened WHERE id = :id'
        )->execute([
            ':name' => $nextName,
            ':addr' => $nextAddress,
            ':city' => $nextCity,
            ':state' => $nextState,
            ':status' => $nextStatus,
            ':opened' => $nextOpened,
            ':id' => $branchId,
        ]);

        Audit::log($pdo, $actor['actor_type'], $actor['id'], 'branch_updated', 'branches', $branchId);
        Response::json(['success' => true, 'message' => 'Branch updated.']);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    Response::json([
        'success' => false,
        'message' => 'Branch API error.',
        'error' => $config['app']['env'] === 'development' ? $e->getMessage() : null,
    ], 500);
}
