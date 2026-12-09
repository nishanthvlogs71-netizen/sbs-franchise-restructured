<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Mailer.php';
require_once __DIR__ . '/../lib/RateLimiter.php';

Response::applyCors($config['app']['allowed_origins'], !empty($config['app']['allow_vercel_previews']));

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
}

RateLimiter::check('submit_enquiry', RateLimiter::clientIp(), 15, 600);

$input = Response::getJsonBody();
if ($input === [] && $_POST !== []) {
    $input = $_POST;
}

$fullName = trim((string) ($input['fullName'] ?? ''));
$email = trim((string) ($input['email'] ?? ''));
$phone = trim((string) ($input['phone'] ?? ''));
$cityState = trim((string) ($input['cityState'] ?? ''));
$profile = trim((string) ($input['profile'] ?? ''));
$plan = trim((string) ($input['plan'] ?? ''));
$message = trim((string) ($input['message'] ?? ''));

$errors = [];
if (mb_strlen($fullName) < 2 || mb_strlen($fullName) > 150) {
    $errors['fullName'] = 'Please enter your full name (2–150 characters).';
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 180) {
    $errors['email'] = 'Please enter a valid email address.';
}
if (mb_strlen($phone) < 10 || mb_strlen($phone) > 20) {
    $errors['phone'] = 'Please enter a valid phone number.';
}
if (mb_strlen($cityState) < 2 || mb_strlen($cityState) > 160) {
    $errors['cityState'] = 'Please enter your city and state.';
}
if ($profile === '' || mb_strlen($profile) > 120) {
    $errors['profile'] = 'Please select your profile.';
}
if ($plan === '' || mb_strlen($plan) > 120) {
    $errors['plan'] = 'Please select a franchise plan.';
}
if (mb_strlen($message) > 4000) {
    $errors['message'] = 'Message must be 4000 characters or fewer.';
}

if ($errors !== []) {
    Response::json([
        'success' => false,
        'message' => 'Validation failed.',
        'errors' => $errors,
    ], 422);
}

try {
    $pdo = Database::connection($config['db']);

    $referenceCode = sprintf('SBS-%s-%s', date('Ymd'), strtoupper(bin2hex(random_bytes(2))));
    $ipAddress = $_SERVER['REMOTE_ADDR'] ?? null;
    $userAgent = isset($_SERVER['HTTP_USER_AGENT']) ? substr((string) $_SERVER['HTTP_USER_AGENT'], 0, 300) : null;

    $stmt = $pdo->prepare(
        'INSERT INTO enquiries
            (reference_code, full_name, email, phone, city_state, profile, plan, message, status, mail_status, ip_address, user_agent)
         VALUES
            (:reference_code, :full_name, :email, :phone, :city_state, :profile, :plan, :message, :status, :mail_status, :ip_address, :user_agent)'
    );

    $stmt->execute([
        ':reference_code' => $referenceCode,
        ':full_name' => $fullName,
        ':email' => $email,
        ':phone' => $phone,
        ':city_state' => $cityState,
        ':profile' => $profile,
        ':plan' => $plan,
        ':message' => $message !== '' ? $message : null,
        ':status' => 'new',
        ':mail_status' => 'pending',
        ':ip_address' => $ipAddress,
        ':user_agent' => $userAgent,
    ]);

    $enquiryId = (int) $pdo->lastInsertId();

    $enquiryRecord = [
        'id' => $enquiryId,
        'reference_code' => $referenceCode,
        'full_name' => $fullName,
        'email' => $email,
        'phone' => $phone,
        'city_state' => $cityState,
        'profile' => $profile,
        'plan' => $plan,
        'message' => $message,
        'created_at' => date('Y-m-d H:i:s'),
    ];

    $mailResult = Mailer::sendFranchiseEnquiry($enquiryRecord, $config['mail'], $pdo);

    Response::json([
        'success' => true,
        'referenceCode' => $referenceCode,
        'enquiryId' => $enquiryId,
        'mailDelivered' => $mailResult['sent'],
        'mailTo' => $mailResult['to'],
        'mailCc' => $mailResult['cc'],
        'mailError' => $mailResult['sent'] ? null : $mailResult['error'],
        'message' => $mailResult['sent']
            ? 'Your franchise enquiry has been saved and emailed to our team.'
            : 'Your enquiry has been saved, though automatic mail delivery needs SMTP configuration.',
    ], 201);
} catch (Throwable $e) {
    Response::json([
        'success' => false,
        'message' => 'Unable to save enquiry. Please verify MySQL configuration.',
        'error' => $config['app']['env'] === 'development' ? $e->getMessage() : null,
    ], 500);
}
