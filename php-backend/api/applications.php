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
$allowedStatuses = ['submitted', 'under_review', 'documents_requested', 'approved', 'rejected', 'withdrawn'];

try {
    $pdo = Database::connection($config['db']);

    if ($method === 'GET') {
        $actor = Auth::requireAnyAuth($config['admin'], $pdo, ['admin', 'super_admin', 'manager', 'franchisor', 'franchisee']);
        $search = trim((string) ($_GET['search'] ?? ''));
        $status = trim((string) ($_GET['status'] ?? ''));
        $brandId = isset($_GET['brand_id']) && $_GET['brand_id'] !== '' ? (int) $_GET['brand_id'] : 0;

        $where = [];
        $params = [];

        if ($actor['actor_type'] === 'user') {
            if ($actor['role'] === 'franchisee') {
                $where[] = 'fa.user_id = :uid';
                $params[':uid'] = $actor['id'];
            } elseif ($actor['role'] === 'franchisor') {
                $fpStmt = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE user_id = :uid LIMIT 1');
                $fpStmt->execute([':uid' => $actor['id']]);
                $fid = (int) ($fpStmt->fetchColumn() ?: 0);
                $where[] = 'fb.franchisor_id = :fid';
                $params[':fid'] = $fid;
            }
        }

        if ($search !== '') {
            $where[] = '(fa.reference_code LIKE :s_ref OR fa.full_name LIKE :s_name OR fa.email LIKE :s_email OR fa.city LIKE :s_city OR fa.proposed_location LIKE :s_loc)';
            $like = '%' . $search . '%';
            $params[':s_ref'] = $like;
            $params[':s_name'] = $like;
            $params[':s_email'] = $like;
            $params[':s_city'] = $like;
            $params[':s_loc'] = $like;
        }
        if ($status !== '' && in_array($status, $allowedStatuses, true)) {
            $where[] = 'fa.status = :status';
            $params[':status'] = $status;
        }
        if ($brandId > 0) {
            $where[] = 'fa.brand_id = :bid';
            $params[':bid'] = $brandId;
        }

        $whereSql = $where !== [] ? 'WHERE ' . implode(' AND ', $where) : '';
        $sql = "SELECT fa.*, fb.name AS brand_name, fb.franchisor_id, fp.name AS package_name, fp.investment_amount AS package_investment
                FROM franchise_applications fa
                LEFT JOIN franchise_brands fb ON fb.id = fa.brand_id
                LEFT JOIN franchise_packages fp ON fp.id = fa.package_id
                {$whereSql}
                ORDER BY fa.created_at DESC
                LIMIT 200";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $apps = $stmt->fetchAll();

        $appIds = array_map(static fn(array $r): int => (int) $r['id'], $apps);
        $docsByApp = [];
        $histByApp = [];
        $notesByApp = [];
        $evalByApp = [];

        if ($appIds !== []) {
            $placeholders = implode(',', array_fill(0, count($appIds), '?'));

            $docStmt = $pdo->prepare(
                "SELECT ad.*, dt.code AS doc_type_code, dt.label AS doc_type_label
                 FROM application_documents ad
                 LEFT JOIN document_types dt ON dt.id = ad.document_type_id
                 WHERE ad.application_id IN ({$placeholders})
                 ORDER BY ad.uploaded_at DESC"
            );
            $docStmt->execute($appIds);
            foreach ($docStmt->fetchAll() as $d) {
                $docsByApp[(int) $d['application_id']][] = $d;
            }

            $histStmt = $pdo->prepare(
                "SELECT * FROM application_status_history WHERE application_id IN ({$placeholders}) ORDER BY created_at DESC"
            );
            $histStmt->execute($appIds);
            foreach ($histStmt->fetchAll() as $h) {
                $histByApp[(int) $h['application_id']][] = $h;
            }

            $notesSql = $actor['actor_type'] === 'admin'
                ? "SELECT * FROM application_notes WHERE application_id IN ({$placeholders}) ORDER BY created_at DESC"
                : "SELECT * FROM application_notes WHERE application_id IN ({$placeholders}) AND is_internal = 0 ORDER BY created_at DESC";
            $notesStmt = $pdo->prepare($notesSql);
            $notesStmt->execute($appIds);
            foreach ($notesStmt->fetchAll() as $n) {
                $notesByApp[(int) $n['application_id']][] = $n;
            }

            $evalStmt = $pdo->prepare(
                "SELECT * FROM application_evaluations WHERE application_id IN ({$placeholders}) ORDER BY created_at DESC"
            );
            $evalStmt->execute($appIds);
            foreach ($evalStmt->fetchAll() as $ev) {
                $aid = (int) $ev['application_id'];
                if (!isset($evalByApp[$aid])) {
                    $evalByApp[$aid] = $ev;
                }
            }
        }

        foreach ($apps as &$a) {
            $aid = (int) $a['id'];
            $a['documents'] = $docsByApp[$aid] ?? [];
            $a['history'] = $histByApp[$aid] ?? [];
            $a['notes'] = $notesByApp[$aid] ?? [];
            $a['latest_evaluation'] = $evalByApp[$aid] ?? null;
        }
        unset($a);

        Response::json([
            'success' => true,
            'applications' => $apps,
        ]);
    }

    if ($method === 'POST') {
        require_once __DIR__ . '/../lib/RateLimiter.php';
        $actor = Auth::optionalAuth($config['admin'], $pdo);
        if (!$actor) {
            RateLimiter::check('submit_application', RateLimiter::clientIp(), 15, 600);
        }
        $input = Response::getJsonBody();

        $brandId = isset($input['brandId']) && $input['brandId'] !== '' ? (int) $input['brandId'] : null;
        $packageId = isset($input['packageId']) && $input['packageId'] !== '' ? (int) $input['packageId'] : null;
        $fullName = trim((string) ($input['fullName'] ?? ($actor['name'] ?? '')));
        $email = strtolower(trim((string) ($input['email'] ?? ($actor['email'] ?? ''))));
        $phone = trim((string) ($input['phone'] ?? ($actor['phone'] ?? '')));
        $city = trim((string) ($input['city'] ?? ''));
        $state = trim((string) ($input['state'] ?? ''));
        $franchiseType = trim((string) ($input['franchiseType'] ?? ''));
        $budgetRange = trim((string) ($input['budgetRange'] ?? ''));
        $proposedLocation = trim((string) ($input['proposedLocation'] ?? ''));
        $message = trim((string) ($input['message'] ?? ''));

        $errors = [];
        if (mb_strlen($fullName) < 2 || mb_strlen($fullName) > 120) {
            $errors['fullName'] = 'Full name is required (2–120 characters).';
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) {
            $errors['email'] = 'Valid email is required.';
        }
        if (mb_strlen($phone) < 10 || mb_strlen($phone) > 20) {
            $errors['phone'] = 'Valid phone number is required.';
        }
        if (mb_strlen($city) < 2 || mb_strlen($city) > 100) {
            $errors['city'] = 'Target city is required (2–100 characters).';
        }
        if (mb_strlen($state) > 100) {
            $errors['state'] = 'State must be 100 characters or fewer.';
        }
        if (mb_strlen($franchiseType) > 80) {
            $errors['franchiseType'] = 'Franchise type must be 80 characters or fewer.';
        }
        if (mb_strlen($budgetRange) > 40) {
            $errors['budgetRange'] = 'Budget range must be 40 characters or fewer.';
        }
        if (mb_strlen($proposedLocation) > 255) {
            $errors['proposedLocation'] = 'Proposed location must be 255 characters or fewer.';
        }
        if (mb_strlen($message) > 4000) {
            $errors['message'] = 'Message must be 4000 characters or fewer.';
        }
        if ($errors !== []) {
            Response::json(['success' => false, 'message' => 'Validation failed.', 'errors' => $errors], 422);
        }

        $brandName = 'SBS Franchise Network';
        $franchisorUserId = null;
        if ($brandId !== null) {
            $bStmt = $pdo->prepare(
                'SELECT fb.id, fb.name, fp.user_id AS franchisor_user_id
                 FROM franchise_brands fb
                 LEFT JOIN franchisor_profiles fp ON fp.id = fb.franchisor_id
                 WHERE fb.id = :id LIMIT 1'
            );
            $bStmt->execute([':id' => $brandId]);
            $bRow = $bStmt->fetch();
            if (!$bRow) {
                Response::json(['success' => false, 'message' => 'Selected franchise brand was not found.'], 422);
            }
            $brandName = (string) $bRow['name'];
            $franchisorUserId = $bRow['franchisor_user_id'] ? (int) $bRow['franchisor_user_id'] : null;
        }

        $packageName = $franchiseType ?: 'Standard Package';
        if ($packageId !== null) {
            $pStmt = $pdo->prepare('SELECT id, name FROM franchise_packages WHERE id = :id LIMIT 1');
            $pStmt->execute([':id' => $packageId]);
            $pRow = $pStmt->fetch();
            if (!$pRow) {
                Response::json(['success' => false, 'message' => 'Selected franchise package was not found.'], 422);
            }
            $packageName = (string) $pRow['name'];
        }

        $referenceCode = sprintf('APP-%s-%s', date('Ymd'), strtoupper(bin2hex(random_bytes(2))));
        $userId = ($actor && $actor['actor_type'] === 'user') ? (int) $actor['id'] : null;

        $pdo->beginTransaction();

        $ins = $pdo->prepare(
            'INSERT INTO franchise_applications
             (reference_code, user_id, brand_id, package_id, full_name, email, phone, city, state, franchise_type, budget_range, proposed_location, message, status)
             VALUES
             (:ref, :uid, :bid, :pid, :name, :email, :phone, :city, :state, :ftype, :budget, :loc, :msg, :status)'
        );
        $ins->execute([
            ':ref' => $referenceCode,
            ':uid' => $userId,
            ':bid' => $brandId,
            ':pid' => $packageId,
            ':name' => $fullName,
            ':email' => $email,
            ':phone' => $phone,
            ':city' => $city,
            ':state' => $state !== '' ? $state : null,
            ':ftype' => $packageName,
            ':budget' => $budgetRange !== '' ? $budgetRange : null,
            ':loc' => $proposedLocation !== '' ? $proposedLocation : null,
            ':msg' => $message !== '' ? $message : null,
            ':status' => 'submitted',
        ]);
        $appId = (int) $pdo->lastInsertId();

        $pdo->prepare(
            'INSERT INTO application_status_history (application_id, old_status, new_status, changed_by_user_id, note)
             VALUES (:aid, NULL, :new_status, :uid, :note)'
        )->execute([
            ':aid' => $appId,
            ':new_status' => 'submitted',
            ':uid' => $userId,
            ':note' => 'Application submitted via SBS Franchise Portal.',
        ]);

        $pdo->commit();

        Audit::log($pdo, $userId ? 'user' : 'system', $userId, 'application_submitted', 'franchise_applications', $appId, $referenceCode);
        Audit::notify($pdo, null, true, 'new_application', "New application {$referenceCode} from {$fullName}", "{$brandName} • {$city}", '/admin');
        if ($userId !== null) {
            Audit::notify($pdo, $userId, false, 'application_submitted', "Application {$referenceCode} submitted", "We received your application for {$brandName}.", '/franchisee');
        }
        if ($franchisorUserId !== null) {
            Audit::notify($pdo, $franchisorUserId, false, 'new_application', "New applicant for {$brandName}", "{$fullName} applied from {$city}.", '/franchisor');
        }

        $mailResult = Mailer::sendEventEmail(
            'new_application',
            sprintf('New Franchise Application [%s] - %s (%s)', $referenceCode, $fullName, $brandName),
            'New Franchise Application Received',
            [
                'Reference Code' => $referenceCode,
                'Applicant Name' => $fullName,
                'Email' => $email,
                'Phone' => $phone,
                'Brand' => $brandName,
                'Package' => $packageName,
                'City / State' => trim($city . ($state !== '' ? ', ' . $state : '')),
                'Proposed Location' => $proposedLocation ?: 'N/A',
                'Budget Range' => $budgetRange ?: 'N/A',
                'Message' => $message ?: 'N/A',
                'Submitted At' => date('Y-m-d H:i:s'),
            ],
            $config['mail'],
            $pdo,
            [
                'entity_type' => 'franchise_application',
                'entity_id' => $appId,
                'reply_to_name' => $fullName,
                'reply_to_email' => $email,
                'dedup_key' => "new_app_{$appId}",
            ]
        );

        Response::json([
            'success' => true,
            'applicationId' => $appId,
            'referenceCode' => $referenceCode,
            'mailDelivered' => $mailResult['sent'],
            'message' => 'Franchise application submitted successfully.',
        ], 201);
    }

    if ($method === 'PATCH') {
        $actor = Auth::requireAnyAuth($config['admin'], $pdo, ['admin', 'super_admin', 'manager', 'franchisor', 'franchisee']);
        $input = Response::getJsonBody();
        $appId = (int) ($input['id'] ?? 0);
        if ($appId <= 0) {
            Response::json(['success' => false, 'message' => 'Valid application id is required.'], 422);
        }

        $stmt = $pdo->prepare(
            'SELECT fa.*, fb.name AS brand_name, fb.franchisor_id
             FROM franchise_applications fa
             LEFT JOIN franchise_brands fb ON fb.id = fa.brand_id
             WHERE fa.id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $appId]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::json(['success' => false, 'message' => 'Application not found.'], 404);
        }

        // Authorization rules
        if ($actor['actor_type'] === 'user' && $actor['role'] === 'franchisee') {
            if ((int) ($existing['user_id'] ?? 0) !== $actor['id']) {
                Response::json(['success' => false, 'message' => 'Forbidden.'], 403);
            }
            $nextStatus = (string) ($input['status'] ?? '');
            if ($nextStatus !== 'withdrawn') {
                Response::json(['success' => false, 'message' => 'Franchisees can only withdraw their own applications.'], 403);
            }
        } elseif ($actor['actor_type'] === 'user' && $actor['role'] === 'franchisor') {
            $own = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE id = :fid AND user_id = :uid LIMIT 1');
            $own->execute([':fid' => (int) ($existing['franchisor_id'] ?? 0), ':uid' => $actor['id']]);
            if (!$own->fetch()) {
                Response::json(['success' => false, 'message' => 'Forbidden.'], 403);
            }
        }

        $oldStatus = (string) $existing['status'];
        $nextStatus = isset($input['status']) && in_array($input['status'], $allowedStatuses, true)
            ? (string) $input['status']
            : $oldStatus;

        $rejectionReason = array_key_exists('rejectionReason', $input)
            ? trim((string) $input['rejectionReason'])
            : (string) ($existing['rejection_reason'] ?? '');

        if ($nextStatus === 'rejected' && mb_strlen($rejectionReason) < 5) {
            Response::json(['success' => false, 'message' => 'Please provide a clear rejection reason (at least 5 characters).'], 422);
        }
        if (mb_strlen($rejectionReason) > 2000) {
            Response::json(['success' => false, 'message' => 'Rejection reason must be 2000 characters or fewer.'], 422);
        }

        $adminNotes = array_key_exists('adminNotes', $input)
            ? trim((string) $input['adminNotes'])
            : (string) ($existing['admin_notes'] ?? '');
        $noteText = trim((string) ($input['note'] ?? ''));
        if (mb_strlen($adminNotes) > 5000 || mb_strlen($noteText) > 2000) {
            Response::json(['success' => false, 'message' => 'Notes exceed maximum allowed length.'], 422);
        }
        $isInternalNote = isset($input['isInternal']) ? (int) ((bool) $input['isInternal']) : 1;

        $decidedAt = in_array($nextStatus, ['approved', 'rejected'], true)
            ? date('Y-m-d H:i:s')
            : $existing['decided_at'];

        $pdo->prepare(
            'UPDATE franchise_applications
             SET status = :status, rejection_reason = :rej, admin_notes = :notes, decided_at = :decided, assigned_admin_id = :aid
             WHERE id = :id'
        )->execute([
            ':status' => $nextStatus,
            ':rej' => $rejectionReason !== '' ? $rejectionReason : null,
            ':notes' => $adminNotes !== '' ? $adminNotes : null,
            ':decided' => $decidedAt,
            ':aid' => $actor['actor_type'] === 'admin' ? $actor['id'] : $existing['assigned_admin_id'],
            ':id' => $appId,
        ]);

        if ($nextStatus !== $oldStatus) {
            $historyNote = $noteText !== '' ? $noteText : ($nextStatus === 'rejected' ? "Rejected: {$rejectionReason}" : "Status updated to {$nextStatus}");
            $pdo->prepare(
                'INSERT INTO application_status_history (application_id, old_status, new_status, changed_by_admin_id, changed_by_user_id, note)
                 VALUES (:aid, :old_s, :new_s, :admin_id, :user_id, :note)'
            )->execute([
                ':aid' => $appId,
                ':old_s' => $oldStatus,
                ':new_s' => $nextStatus,
                ':admin_id' => $actor['actor_type'] === 'admin' ? $actor['id'] : null,
                ':user_id' => $actor['actor_type'] === 'user' ? $actor['id'] : null,
                ':note' => substr($historyNote, 0, 500),
            ]);
        }

        if ($noteText !== '') {
            $pdo->prepare(
                'INSERT INTO application_notes (application_id, admin_id, note, is_internal) VALUES (:aid, :admin_id, :note, :internal)'
            )->execute([
                ':aid' => $appId,
                ':admin_id' => $actor['actor_type'] === 'admin' ? $actor['id'] : null,
                ':note' => $noteText,
                ':internal' => $isInternalNote,
            ]);
        }

        $mailResult = null;
        if ($nextStatus !== $oldStatus) {
            if (!empty($existing['user_id'])) {
                Audit::notify(
                    $pdo,
                    (int) $existing['user_id'],
                    false,
                    'application_status',
                    "Application {$existing['reference_code']} is now " . strtoupper(str_replace('_', ' ', $nextStatus)),
                    $nextStatus === 'rejected' ? "Reason: {$rejectionReason}" : ($noteText ?: 'Check your Franchisee Portal for details.'),
                    '/franchisee'
                );
            }

            $eventKey = match ($nextStatus) {
                'approved' => 'application_approved',
                'rejected' => 'application_rejected',
                default => 'application_status',
            };

            $mailResult = Mailer::sendEventEmail(
                $eventKey,
                sprintf('Application %s [%s] - %s', ucfirst(str_replace('_', ' ', $nextStatus)), $existing['reference_code'], $existing['full_name']),
                'Franchise Application Status Update',
                [
                    'Reference Code' => (string) $existing['reference_code'],
                    'Applicant' => (string) $existing['full_name'],
                    'Applicant Email' => (string) $existing['email'],
                    'Brand' => (string) ($existing['brand_name'] ?? 'SBS Franchise'),
                    'Previous Status' => $oldStatus,
                    'New Status' => strtoupper(str_replace('_', ' ', $nextStatus)),
                    'Rejection Reason' => $nextStatus === 'rejected' ? $rejectionReason : 'N/A',
                    'Reviewer Note' => $noteText ?: ($adminNotes ?: 'N/A'),
                    'Updated By' => $actor['name'] . ' (' . $actor['role'] . ')',
                ],
                $config['mail'],
                $pdo,
                [
                    'entity_type' => 'franchise_application',
                    'entity_id' => $appId,
                    'reply_to_email' => (string) $existing['email'],
                    'reply_to_name' => (string) $existing['full_name'],
                    'dedup_key' => "app_{$appId}_{$oldStatus}_{$nextStatus}",
                ]
            );
        }

        Audit::log($pdo, $actor['actor_type'], $actor['id'], 'application_updated', 'franchise_applications', $appId, "{$oldStatus} -> {$nextStatus}");

        Response::json([
            'success' => true,
            'status' => $nextStatus,
            'mailDelivered' => $mailResult ? $mailResult['sent'] : null,
            'message' => 'Application updated successfully.',
        ]);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    Response::json([
        'success' => false,
        'message' => 'Application API error.',
        'error' => $config['app']['env'] === 'development' ? $e->getMessage() : null,
    ], 500);
}
