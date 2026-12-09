<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/Audit.php';
require_once __DIR__ . '/../lib/Mailer.php';
require_once __DIR__ . '/../lib/RateLimiter.php';

Response::applyCors($config['app']['allowed_origins'], !empty($config['app']['allow_vercel_previews']));

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
}

Auth::assertConfigured($config['admin']);
RateLimiter::check('portal_register', RateLimiter::clientIp(), 10, 600);

$input = Response::getJsonBody();
$roleName = strtolower(trim((string) ($input['role'] ?? 'franchisee')));
$fullName = trim((string) ($input['fullName'] ?? $input['full_name'] ?? ''));
$email = strtolower(trim((string) ($input['email'] ?? '')));
$phone = trim((string) ($input['phone'] ?? ''));
$password = (string) ($input['password'] ?? '');
$city = trim((string) ($input['city'] ?? ''));
$state = trim((string) ($input['state'] ?? ''));
$companyName = trim((string) ($input['companyName'] ?? $input['company_name'] ?? ''));
$website = trim((string) ($input['website'] ?? ''));
$occupation = trim((string) ($input['occupation'] ?? ''));
$invMin = isset($input['investmentMin']) && $input['investmentMin'] !== '' ? (float) $input['investmentMin'] : null;
$invMax = isset($input['investmentMax']) && $input['investmentMax'] !== '' ? (float) $input['investmentMax'] : null;

$errors = [];
if (!in_array($roleName, ['franchisor', 'franchisee'], true)) {
    $errors['role'] = 'Please choose either Franchisor or Franchisee.';
}
if (mb_strlen($fullName) < 2 || mb_strlen($fullName) > 120) {
    $errors['fullName'] = 'Full name must be between 2 and 120 characters.';
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) {
    $errors['email'] = 'Please enter a valid email address.';
}
if (mb_strlen($phone) < 10 || mb_strlen($phone) > 20) {
    $errors['phone'] = 'Please enter a valid 10–20 character phone number.';
}
if (strlen($password) < 8 || strlen($password) > 256) {
    $errors['password'] = 'Password must be between 8 and 256 characters.';
}
if ($roleName === 'franchisor' && (mb_strlen($companyName) < 2 || mb_strlen($companyName) > 160)) {
    $errors['companyName'] = 'Company or brand organization name (2–160 chars) is required for franchisors.';
}
if ($website !== '' && (!filter_var($website, FILTER_VALIDATE_URL) || !preg_match('#^https?://#i', $website))) {
    $errors['website'] = 'Please enter a valid http:// or https:// website URL.';
}
if ($invMin !== null && $invMax !== null && $invMax < $invMin) {
    $errors['investmentMax'] = 'Maximum investment capacity must be greater than or equal to minimum.';
}

if ($errors !== []) {
    Response::json(['success' => false, 'message' => 'Validation failed.', 'errors' => $errors], 422);
}

try {
    $pdo = Database::connection($config['db']);

    $roleStmt = $pdo->prepare('SELECT id, name FROM roles WHERE name = :name LIMIT 1');
    $roleStmt->execute([':name' => $roleName]);
    $roleRow = $roleStmt->fetch();
    if (!$roleRow) {
        Response::json(['success' => false, 'message' => 'Role configuration missing in database.'], 500);
    }

    $dupStmt = $pdo->prepare('SELECT id FROM portal_users WHERE email = :email LIMIT 1');
    $dupStmt->execute([':email' => $email]);
    if ($dupStmt->fetch()) {
        Response::json([
            'success' => false,
            'message' => 'An account with this email already exists.',
            'errors' => ['email' => 'Email is already registered.'],
        ], 409);
    }

    $pdo->beginTransaction();

    $insertUser = $pdo->prepare(
        'INSERT INTO portal_users (role_id, full_name, email, phone, password_hash, is_active, last_login_at)
         VALUES (:role_id, :full_name, :email, :phone, :password_hash, 1, NOW())'
    );
    $insertUser->execute([
        ':role_id' => (int) $roleRow['id'],
        ':full_name' => $fullName,
        ':email' => $email,
        ':phone' => $phone,
        ':password_hash' => password_hash($password, PASSWORD_BCRYPT),
    ]);
    $userId = (int) $pdo->lastInsertId();

    if ($roleName === 'franchisor') {
        $fp = $pdo->prepare(
            'INSERT INTO franchisor_profiles (user_id, company_name, website, city, state, verification_status)
             VALUES (:uid, :company, :website, :city, :state, :status)'
        );
        $fp->execute([
            ':uid' => $userId,
            ':company' => $companyName,
            ':website' => $website !== '' ? $website : null,
            ':city' => $city !== '' ? $city : null,
            ':state' => $state !== '' ? $state : null,
            ':status' => 'pending',
        ]);
    } else {
        $fe = $pdo->prepare(
            'INSERT INTO franchisee_profiles (user_id, city, state, occupation, investment_capacity_min, investment_capacity_max)
             VALUES (:uid, :city, :state, :occ, :imin, :imax)'
        );
        $fe->execute([
            ':uid' => $userId,
            ':city' => $city !== '' ? $city : null,
            ':state' => $state !== '' ? $state : null,
            ':occ' => $occupation !== '' ? $occupation : null,
            ':imin' => $invMin,
            ':imax' => $invMax,
        ]);
    }

    $pdo->commit();

    $portalUser = [
        'id' => $userId,
        'role_id' => (int) $roleRow['id'],
        'full_name' => $fullName,
        'email' => $email,
    ];
    $token = Auth::issuePortalToken($portalUser, $roleName, $config['admin'], $pdo);

    Audit::log($pdo, 'user', $userId, 'portal_register', 'portal_users', $userId, "Registered as {$roleName}");
    Audit::notify(
        $pdo,
        null,
        true,
        'user_registered',
        "New {$roleName} registered: {$fullName}",
        "{$email} ({$phone}) joined the portal as {$roleName}.",
        '/admin'
    );
    Audit::notify(
        $pdo,
        $userId,
        false,
        'welcome',
        'Welcome to SBS Franchise Partner Network',
        $roleName === 'franchisor'
            ? 'Your franchisor account is active. You can create franchise brands and packages while admin verification is pending.'
            : 'Your franchisee account is active. Explore franchise opportunities, run AI budget checks, and submit applications.',
        $roleName === 'franchisor' ? '/franchisor' : '/franchisee'
    );

    $eventKey = $roleName === 'franchisor' ? 'new_franchisor' : 'new_franchisee';
    $mailResult = Mailer::sendEventEmail(
        $eventKey,
        sprintf('New %s Registration - %s', ucfirst($roleName), $fullName),
        sprintf('New %s Partner Registration', ucfirst($roleName)),
        [
            'Full Name' => $fullName,
            'Role' => ucfirst($roleName),
            'Email' => $email,
            'Phone' => $phone,
            'City / State' => trim($city . ($state !== '' ? ', ' . $state : '')) ?: 'N/A',
            'Company' => $roleName === 'franchisor' ? $companyName : ($occupation ?: 'N/A'),
            'Registered At' => date('Y-m-d H:i:s'),
        ],
        $config['mail'],
        $pdo,
        [
            'entity_type' => 'portal_user',
            'entity_id' => $userId,
            'reply_to_name' => $fullName,
            'reply_to_email' => $email,
            'dedup_key' => "{$eventKey}_{$userId}",
        ]
    );

    Response::json([
        'success' => true,
        'token' => $token,
        'user' => [
            'id' => $userId,
            'fullName' => $fullName,
            'email' => $email,
            'phone' => $phone,
            'role' => $roleName,
        ],
        'mailDelivered' => $mailResult['sent'],
        'message' => 'Registration completed successfully.',
    ], 201);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    Response::json([
        'success' => false,
        'message' => 'Registration failed.',
        'error' => $config['app']['env'] === 'development' ? $e->getMessage() : null,
    ], 500);
}
