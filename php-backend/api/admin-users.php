<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/Audit.php';

Response::applyCors($config['app']['allowed_origins']);
$admin = Auth::requireAdmin($config['admin']);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = Database::connection($config['db']);

    if ($method === 'GET') {
        $users = $pdo->query(
            'SELECT pu.id, pu.role_id, pu.full_name, pu.email, pu.phone, pu.is_active, pu.last_login_at, pu.created_at,
                    r.name AS role_name,
                    fp.company_name, fp.verification_status AS franchisor_status,
                    fep.city AS franchisee_city, fep.occupation
             FROM portal_users pu
             JOIN roles r ON r.id = pu.role_id
             LEFT JOIN franchisor_profiles fp ON fp.user_id = pu.id
             LEFT JOIN franchisee_profiles fep ON fep.user_id = pu.id
             ORDER BY pu.created_at DESC
             LIMIT 250'
        )->fetchAll();

        $roles = $pdo->query('SELECT * FROM roles ORDER BY id ASC')->fetchAll();
        $permissions = $pdo->query('SELECT * FROM permissions ORDER BY name ASC')->fetchAll();
        $rpRows = $pdo->query('SELECT role_id, permission_id FROM role_permissions')->fetchAll();

        $rolePermMap = [];
        foreach ($rpRows as $rp) {
            $rolePermMap[(int) $rp['role_id']][] = (int) $rp['permission_id'];
        }
        foreach ($roles as &$r) {
            $r['permission_ids'] = $rolePermMap[(int) $r['id']] ?? [];
        }
        unset($r);

        Response::json([
            'success' => true,
            'users' => $users,
            'roles' => $roles,
            'permissions' => $permissions,
        ]);
    }

    if ($method === 'POST') {
        if (($admin['role'] ?? '') !== 'super_admin') {
            Response::json(['success' => false, 'message' => 'Forbidden: super_admin role required.'], 403);
        }
        $input = Response::getJsonBody();
        $roleName = strtolower(trim((string) ($input['role'] ?? 'branch_manager')));
        $fullName = trim((string) ($input['fullName'] ?? ''));
        $email = strtolower(trim((string) ($input['email'] ?? '')));
        $phone = trim((string) ($input['phone'] ?? ''));
        $password = (string) ($input['password'] ?? '');

        if (!in_array($roleName, ['franchisor', 'franchisee', 'branch_manager'], true) || mb_strlen($fullName) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) {
            Response::json(['success' => false, 'message' => 'Valid role, fullName, email, and password (8+ chars) are required.'], 422);
        }

        $rStmt = $pdo->prepare('SELECT id FROM roles WHERE name = :name LIMIT 1');
        $rStmt->execute([':name' => $roleName]);
        $roleId = (int) ($rStmt->fetchColumn() ?: 0);
        if ($roleId <= 0) {
            Response::json(['success' => false, 'message' => 'Role configuration missing in database.'], 500);
        }

        $dup = $pdo->prepare('SELECT id FROM portal_users WHERE email = :email LIMIT 1');
        $dup->execute([':email' => $email]);
        if ($dup->fetch()) {
            Response::json(['success' => false, 'message' => 'Email already exists.'], 409);
        }

        $pdo->prepare(
            'INSERT INTO portal_users (role_id, full_name, email, phone, password_hash, is_active)
             VALUES (:rid, :name, :email, :phone, :ph, 1)'
        )->execute([
            ':rid' => $roleId,
            ':name' => $fullName,
            ':email' => $email,
            ':phone' => $phone !== '' ? $phone : null,
            ':ph' => password_hash($password, PASSWORD_BCRYPT),
        ]);
        $newUid = (int) $pdo->lastInsertId();

        if ($roleName === 'franchisor') {
            $pdo->prepare('INSERT IGNORE INTO franchisor_profiles (user_id, company_name, verification_status) VALUES (:uid, :comp, :vs)')
                ->execute([':uid' => $newUid, ':comp' => trim((string) ($input['companyName'] ?? $fullName)), ':vs' => 'verified']);
        } elseif ($roleName === 'franchisee') {
            $pdo->prepare('INSERT IGNORE INTO franchisee_profiles (user_id) VALUES (:uid)')->execute([':uid' => $newUid]);
        }

        Audit::log($pdo, 'admin', (int) ($admin['sub'] ?? 0), 'user_created_by_admin', 'portal_users', $newUid, "{$email} ({$roleName})");
        Response::json(['success' => true, 'userId' => $newUid, 'message' => 'User account created.'], 201);
    }

    if ($method === 'PATCH') {
        if (($admin['role'] ?? '') !== 'super_admin') {
            Response::json(['success' => false, 'message' => 'Forbidden: super_admin role required.'], 403);
        }
        $input = Response::getJsonBody();
        $action = (string) ($input['action'] ?? 'toggle_user');

        if ($action === 'set_role_permissions') {
            $roleId = (int) ($input['roleId'] ?? 0);
            $permIds = is_array($input['permissionIds'] ?? null) ? array_map('intval', $input['permissionIds']) : [];
            if ($roleId <= 0) {
                Response::json(['success' => false, 'message' => 'Valid roleId is required.'], 422);
            }
            $pdo->beginTransaction();
            $pdo->prepare('DELETE FROM role_permissions WHERE role_id = :rid')->execute([':rid' => $roleId]);
            $ins = $pdo->prepare('INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (:rid, :pid)');
            foreach ($permIds as $pid) {
                if ($pid > 0) {
                    $ins->execute([':rid' => $roleId, ':pid' => $pid]);
                }
            }
            $pdo->commit();
            Audit::log($pdo, 'admin', (int) ($admin['sub'] ?? 0), 'role_permissions_updated', 'roles', $roleId);
            Response::json(['success' => true, 'message' => 'Role permissions updated.']);
        }

        $userId = (int) ($input['userId'] ?? 0);
        if ($userId <= 0) {
            Response::json(['success' => false, 'message' => 'Valid userId is required.'], 422);
        }

        if (array_key_exists('isActive', $input)) {
            $isActive = (int) ((bool) $input['isActive']);
            $pdo->prepare('UPDATE portal_users SET is_active = :active WHERE id = :id')
                ->execute([':active' => $isActive, ':id' => $userId]);
            if ($isActive === 0) {
                $pdo->prepare('DELETE FROM auth_tokens WHERE user_id = :uid')->execute([':uid' => $userId]);
            }
            Audit::log($pdo, 'admin', (int) ($admin['sub'] ?? 0), $isActive ? 'user_activated' : 'user_deactivated', 'portal_users', $userId);
        }

        if (!empty($input['roleId'])) {
            $nextRoleId = (int) $input['roleId'];
            $chkRole = $pdo->prepare('SELECT id FROM roles WHERE id = :rid LIMIT 1');
            $chkRole->execute([':rid' => $nextRoleId]);
            if (!$chkRole->fetch()) {
                Response::json(['success' => false, 'message' => 'Invalid roleId specified.'], 422);
            }
            $pdo->prepare('UPDATE portal_users SET role_id = :rid WHERE id = :id')
                ->execute([':rid' => $nextRoleId, ':id' => $userId]);
            Audit::log($pdo, 'admin', (int) ($admin['sub'] ?? 0), 'user_role_changed', 'portal_users', $userId);
        }

        if (!empty($input['franchisorStatus']) && in_array($input['franchisorStatus'], ['pending', 'verified', 'rejected'], true)) {
            $pdo->prepare('UPDATE franchisor_profiles SET verification_status = :vs WHERE user_id = :uid')
                ->execute([':vs' => $input['franchisorStatus'], ':uid' => $userId]);
            Audit::log($pdo, 'admin', (int) ($admin['sub'] ?? 0), 'franchisor_verification_' . $input['franchisorStatus'], 'portal_users', $userId);
        }

        Response::json(['success' => true, 'message' => 'User updated successfully.']);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    Response::json(['success' => false, 'message' => 'Admin users API error.'], 500);
}
