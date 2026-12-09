<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/Audit.php';
require_once __DIR__ . '/../lib/Upload.php';
require_once __DIR__ . '/../lib/Mailer.php';

Response::applyCors($config['app']['allowed_origins']);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = Database::connection($config['db']);

    if ($method === 'GET') {
        $docTypes = $pdo->query('SELECT id, code, label, is_required FROM document_types ORDER BY is_required DESC, id ASC')->fetchAll();
        $appId = (int) ($_GET['application_id'] ?? 0);
        $docs = [];

        if ($appId > 0) {
            $actor = Auth::requireAnyAuth($config['admin'], $pdo, ['admin', 'super_admin', 'manager', 'franchisor', 'franchisee']);
            $appStmt = $pdo->prepare(
                'SELECT fa.id, fa.user_id, fb.franchisor_id
                 FROM franchise_applications fa
                 LEFT JOIN franchise_brands fb ON fb.id = fa.brand_id
                 WHERE fa.id = :id LIMIT 1'
            );
            $appStmt->execute([':id' => $appId]);
            $app = $appStmt->fetch();
            if (!$app) {
                Response::json(['success' => false, 'message' => 'Application not found.'], 404);
            }
            if ($actor['actor_type'] === 'user') {
                if ($actor['role'] === 'franchisee' && (int) ($app['user_id'] ?? 0) !== $actor['id']) {
                    Response::json(['success' => false, 'message' => 'Forbidden.'], 403);
                }
                if ($actor['role'] === 'franchisor') {
                    $own = $pdo->prepare('SELECT id FROM franchisor_profiles WHERE id = :fid AND user_id = :uid LIMIT 1');
                    $own->execute([':fid' => (int) ($app['franchisor_id'] ?? 0), ':uid' => $actor['id']]);
                    if (!$own->fetch()) {
                        Response::json(['success' => false, 'message' => 'Forbidden.'], 403);
                    }
                }
            }
            $dStmt = $pdo->prepare(
                'SELECT ad.*, dt.code AS doc_type_code, dt.label AS doc_type_label
                 FROM application_documents ad
                 LEFT JOIN document_types dt ON dt.id = ad.document_type_id
                 WHERE ad.application_id = :aid
                 ORDER BY ad.uploaded_at DESC'
            );
            $dStmt->execute([':aid' => $appId]);
            $docs = $dStmt->fetchAll();
        }

        Response::json([
            'success' => true,
            'documentTypes' => $docTypes,
            'documents' => $docs,
        ]);
    }

    if ($method === 'POST') {
        $actor = Auth::requireAnyAuth($config['admin'], $pdo, ['admin', 'super_admin', 'manager', 'franchisee']);
        $appId = (int) ($_POST['applicationId'] ?? 0);
        $docTypeId = isset($_POST['documentTypeId']) && $_POST['documentTypeId'] !== '' ? (int) $_POST['documentTypeId'] : null;

        if ($appId <= 0) {
            Response::json(['success' => false, 'message' => 'Valid applicationId is required.'], 422);
        }

        $appStmt = $pdo->prepare('SELECT id, reference_code, user_id, full_name, email FROM franchise_applications WHERE id = :id LIMIT 1');
        $appStmt->execute([':id' => $appId]);
        $app = $appStmt->fetch();
        if (!$app) {
            Response::json(['success' => false, 'message' => 'Application not found.'], 404);
        }

        if ($actor['actor_type'] === 'user' && (int) ($app['user_id'] ?? 0) !== $actor['id']) {
            Response::json(['success' => false, 'message' => 'You can only upload documents to your own application.'], 403);
        }

        if (!isset($_FILES['file'])) {
            Response::json(['success' => false, 'message' => 'Document file field "file" is required.'], 422);
        }

        try {
            $stored = Upload::storeUploadedFile($_FILES['file'], 'documents', $config['uploads'], false);
        } catch (RuntimeException $e) {
            Response::json(['success' => false, 'message' => $e->getMessage()], 422);
        }

        $ins = $pdo->prepare(
            'INSERT INTO application_documents
             (application_id, document_type_id, uploaded_by_user_id, original_name, stored_path, mime_type, size_bytes, checksum_sha256, verification_status)
             VALUES (:aid, :dtid, :uid, :orig, :path, :mime, :size, :sha, :vstatus)'
        );
        $ins->execute([
            ':aid' => $appId,
            ':dtid' => $docTypeId,
            ':uid' => $actor['actor_type'] === 'user' ? $actor['id'] : null,
            ':orig' => $stored['original_name'],
            ':path' => $stored['stored_path'],
            ':mime' => $stored['mime_type'],
            ':size' => $stored['size_bytes'],
            ':sha' => $stored['checksum_sha256'],
            ':vstatus' => 'pending',
        ]);
        $docId = (int) $pdo->lastInsertId();

        Audit::log($pdo, $actor['actor_type'], $actor['id'], 'document_uploaded', 'application_documents', $docId, $stored['original_name']);
        Audit::notify($pdo, null, true, 'document_submitted', "Document uploaded for {$app['reference_code']}", "{$stored['original_name']} by {$app['full_name']}", '/admin');

        $mailResult = Mailer::sendEventEmail(
            'document_submitted',
            sprintf('Document Submitted [%s] - %s', $app['reference_code'], $stored['original_name']),
            'Application Supporting Document Uploaded',
            [
                'Application Ref' => (string) $app['reference_code'],
                'Applicant' => (string) $app['full_name'],
                'Document Name' => $stored['original_name'],
                'MIME Type' => $stored['mime_type'],
                'File Size' => number_format($stored['size_bytes'] / 1024, 1) . ' KB',
                'SHA-256' => (string) ($stored['checksum_sha256'] ?? ''),
                'Uploaded At' => date('Y-m-d H:i:s'),
            ],
            $config['mail'],
            $pdo,
            [
                'entity_type' => 'application_document',
                'entity_id' => $docId,
                'dedup_key' => "doc_{$docId}",
            ]
        );

        Response::json([
            'success' => true,
            'documentId' => $docId,
            'fileName' => $stored['original_name'],
            'mailDelivered' => $mailResult['sent'],
            'message' => 'Document uploaded and queued for verification.',
        ], 201);
    }

    if ($method === 'PATCH') {
        $admin = Auth::requireAdmin($config['admin']);
        $input = Response::getJsonBody();
        $docId = (int) ($input['id'] ?? 0);
        $status = strtolower(trim((string) ($input['verificationStatus'] ?? '')));
        $rejectionReason = trim((string) ($input['rejectionReason'] ?? ''));

        if ($docId <= 0 || !in_array($status, ['pending', 'verified', 'rejected'], true)) {
            Response::json(['success' => false, 'message' => 'Valid document id and verificationStatus are required.'], 422);
        }
        if ($status === 'rejected' && mb_strlen($rejectionReason) < 3) {
            Response::json(['success' => false, 'message' => 'Rejection reason is required when rejecting a document.'], 422);
        }

        $dStmt = $pdo->prepare(
            'SELECT ad.*, fa.reference_code, fa.user_id, fa.full_name
             FROM application_documents ad
             JOIN franchise_applications fa ON fa.id = ad.application_id
             WHERE ad.id = :id LIMIT 1'
        );
        $dStmt->execute([':id' => $docId]);
        $doc = $dStmt->fetch();
        if (!$doc) {
            Response::json(['success' => false, 'message' => 'Document not found.'], 404);
        }

        $pdo->prepare(
            'UPDATE application_documents
             SET verification_status = :vs, verified_by_admin_id = :aid, verified_at = NOW(), rejection_reason = :rej
             WHERE id = :id'
        )->execute([
            ':vs' => $status,
            ':aid' => (int) ($admin['sub'] ?? 0),
            ':rej' => $status === 'rejected' ? $rejectionReason : null,
            ':id' => $docId,
        ]);

        if (!empty($doc['user_id'])) {
            Audit::notify(
                $pdo,
                (int) $doc['user_id'],
                false,
                'document_' . $status,
                "Document '{$doc['original_name']}' marked {$status}",
                $status === 'rejected' ? "Reason: {$rejectionReason}" : "Application {$doc['reference_code']} document verified.",
                '/franchisee'
            );
        }

        Audit::log($pdo, 'admin', (int) ($admin['sub'] ?? 0), 'document_' . $status, 'application_documents', $docId, $doc['original_name']);
        Response::json(['success' => true, 'message' => "Document marked as {$status}."]);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    Response::json([
        'success' => false,
        'message' => 'Document API error.',
        'error' => ($config['app']['env'] ?? 'production') === 'development' ? $e->getMessage() : null,
    ], 500);
}
