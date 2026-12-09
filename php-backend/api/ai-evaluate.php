<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/Audit.php';
require_once __DIR__ . '/../lib/AiEngine.php';

Response::applyCors($config['app']['allowed_origins']);
$admin = Auth::requireAdmin($config['admin']);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = Database::connection($config['db']);
    $aiStatus = AiEngine::status($config['ai'], $pdo);

    if ($method === 'GET') {
        $criteria = $pdo->query('SELECT * FROM evaluation_criteria ORDER BY id ASC')->fetchAll();
        $appId = (int) ($_GET['application_id'] ?? 0);
        $evaluations = [];
        if ($appId > 0) {
            $eStmt = $pdo->prepare('SELECT * FROM application_evaluations WHERE application_id = :aid ORDER BY created_at DESC LIMIT 10');
            $eStmt->execute([':aid' => $appId]);
            $evaluations = $eStmt->fetchAll();
            foreach ($evaluations as &$ev) {
                $sStmt = $pdo->prepare(
                    'SELECT aes.*, ec.code, ec.label, ec.weight
                     FROM application_evaluation_scores aes
                     JOIN evaluation_criteria ec ON ec.id = aes.criterion_id
                     WHERE aes.evaluation_id = :eid'
                );
                $sStmt->execute([':eid' => (int) $ev['id']]);
                $ev['breakdown'] = $sStmt->fetchAll();
            }
            unset($ev);
        }
        Response::json([
            'success' => true,
            'aiStatus' => $aiStatus,
            'criteria' => $criteria,
            'evaluations' => $evaluations,
        ]);
    }

    if ($method === 'PATCH') {
        $input = Response::getJsonBody();
        $criteria = $input['criteria'] ?? [];
        if (!is_array($criteria)) {
            Response::json(['success' => false, 'message' => 'Criteria array is required.'], 422);
        }
        $upd = $pdo->prepare('UPDATE evaluation_criteria SET weight = :w, is_active = :act WHERE id = :id');
        foreach ($criteria as $c) {
            $upd->execute([
                ':w' => max(0.0, min(100.0, (float) ($c['weight'] ?? 0))),
                ':act' => !empty($c['is_active']) ? 1 : 0,
                ':id' => (int) ($c['id'] ?? 0),
            ]);
        }
        Audit::log($pdo, 'admin', (int) ($admin['sub'] ?? 0), 'evaluation_criteria_updated', 'evaluation_criteria');
        Response::json(['success' => true, 'message' => 'Evaluation criteria updated.']);
    }

    if ($method === 'POST') {
        $input = Response::getJsonBody();
        $appId = (int) ($input['applicationId'] ?? 0);
        if ($appId <= 0) {
            Response::json(['success' => false, 'message' => 'Valid applicationId is required.'], 422);
        }

        $appStmt = $pdo->prepare(
            'SELECT fa.*, fb.name AS brand_name, fb.min_investment, fb.max_investment, fp.investment_amount AS package_investment
             FROM franchise_applications fa
             LEFT JOIN franchise_brands fb ON fb.id = fa.brand_id
             LEFT JOIN franchise_packages fp ON fp.id = fa.package_id
             WHERE fa.id = :id LIMIT 1'
        );
        $appStmt->execute([':id' => $appId]);
        $app = $appStmt->fetch();
        if (!$app) {
            Response::json(['success' => false, 'message' => 'Application not found.'], 404);
        }

        $docsStmt = $pdo->prepare('SELECT verification_status FROM application_documents WHERE application_id = :aid');
        $docsStmt->execute([':aid' => $appId]);
        $docs = $docsStmt->fetchAll();

        $reqTypesCount = (int) $pdo->query('SELECT COUNT(*) FROM document_types WHERE is_required = 1')->fetchColumn();
        $verifiedCount = 0;
        $rejectedCount = 0;
        foreach ($docs as $d) {
            if ($d['verification_status'] === 'verified') {
                $verifiedCount++;
            } elseif ($d['verification_status'] === 'rejected') {
                $rejectedCount++;
            }
        }

        $locStmt = $pdo->prepare('SELECT footfall_score FROM location_profiles WHERE LOWER(city) = LOWER(:city) LIMIT 1');
        $locStmt->execute([':city' => (string) $app['city']]);
        $locRow = $locStmt->fetch();

        $criteria = $pdo->query('SELECT * FROM evaluation_criteria WHERE is_active = 1 ORDER BY id ASC')->fetchAll();
        $totalWeight = 0.0;
        $weightedSum = 0.0;
        $criterionScores = [];

        foreach ($criteria as $c) {
            $code = (string) $c['code'];
            $weight = (float) $c['weight'];
            $totalWeight += $weight;

            $cScore = 60.0;
            $comment = '';
            if ($code === 'documents') {
                if (count($docs) === 0) {
                    $cScore = 20.0;
                    $comment = 'No supporting documents uploaded yet.';
                } else {
                    $base = min(100.0, ($verifiedCount / max(1, $reqTypesCount)) * 80.0 + (count($docs) > 0 ? 20.0 : 0.0));
                    $cScore = max(15.0, $base - ($rejectedCount * 20.0));
                    $comment = sprintf('%d uploaded, %d verified, %d rejected.', count($docs), $verifiedCount, $rejectedCount);
                }
            } elseif ($code === 'budget_fit') {
                $budgetStr = preg_replace('/[^0-9]/', '', (string) ($app['budget_range'] ?? ''));
                $budgetNum = $budgetStr !== '' ? (float) $budgetStr : 0.0;
                $targetAmt = (float) ($app['package_investment'] ?? $app['min_investment'] ?? 100000);
                if ($budgetNum <= 0) {
                    $cScore = 65.0;
                    $comment = 'Budget range text provided without numeric value; manual confirmation advised.';
                } elseif ($budgetNum >= $targetAmt) {
                    $cScore = 92.0;
                    $comment = 'Declared budget meets or exceeds target package investment.';
                } else {
                    $cScore = 45.0;
                    $comment = 'Declared budget appears below target package investment.';
                }
            } elseif ($code === 'location') {
                if ($locRow && $locRow['footfall_score'] !== null) {
                    $cScore = (float) $locRow['footfall_score'];
                    $comment = "City {$app['city']} matched reference location profile.";
                } else {
                    $cScore = mb_strlen((string) ($app['proposed_location'] ?? '')) >= 5 ? 72.0 : 58.0;
                    $comment = 'No reference demographic dataset for city; scored on location completeness.';
                }
            } elseif ($code === 'experience') {
                $msgLen = mb_strlen((string) ($app['message'] ?? ''));
                $cScore = $msgLen >= 60 ? 85.0 : ($msgLen >= 15 ? 70.0 : 50.0);
                $comment = $msgLen >= 15 ? 'Applicant provided business background details.' : 'Minimal background description provided.';
            }

            $weightedSum += ($cScore * $weight);
            $criterionScores[] = [
                'criterion_id' => (int) $c['id'],
                'code' => $code,
                'label' => $c['label'],
                'weight' => $weight,
                'score' => round($cScore, 2),
                'comment' => $comment,
            ];
        }

        $overallScore = $totalWeight > 0 ? round($weightedSum / $totalWeight, 2) : 65.0;
        $recommendation = $overallScore >= 75.0 && $rejectedCount === 0 ? 'approve' : ($overallScore < 45.0 ? 'reject' : 'review');
        $summary = sprintf(
            '[%s Advisory] Overall weighted score: %.1f/100. Recommended action: %s. Note: AI scores are advisory only and NEVER automatically approve or reject applications.',
            $aiStatus['is_demo'] ? 'DEMO MODE' : strtoupper($aiStatus['provider']),
            $overallScore,
            strtoupper($recommendation)
        );

        $evIns = $pdo->prepare(
            'INSERT INTO application_evaluations (application_id, overall_score, recommendation, summary, provider, is_demo)
             VALUES (:aid, :score, :rec, :sum, :prov, :demo)'
        );
        $evIns->execute([
            ':aid' => $appId,
            ':score' => $overallScore,
            ':rec' => $recommendation,
            ':sum' => $summary,
            ':prov' => $aiStatus['provider'],
            ':demo' => $aiStatus['is_demo'] ? 1 : 0,
        ]);
        $evalId = (int) $pdo->lastInsertId();

        $scIns = $pdo->prepare(
            'INSERT INTO application_evaluation_scores (evaluation_id, criterion_id, score, comment) VALUES (:eid, :cid, :sc, :com)'
        );
        foreach ($criterionScores as $cs) {
            $scIns->execute([
                ':eid' => $evalId,
                ':cid' => $cs['criterion_id'],
                ':sc' => $cs['score'],
                ':com' => $cs['comment'],
            ]);
        }

        $pdo->prepare('UPDATE franchise_applications SET evaluation_score = :sc WHERE id = :id')
            ->execute([':sc' => $overallScore, ':id' => $appId]);

        AiEngine::logUsage($pdo, 'evaluation', $aiStatus['provider'], $aiStatus['is_demo'], 'success');
        Audit::log($pdo, 'admin', (int) ($admin['sub'] ?? 0), 'application_evaluated', 'franchise_applications', $appId, "Score: {$overallScore}");

        Response::json([
            'success' => true,
            'isDemo' => $aiStatus['is_demo'],
            'modeLabel' => $aiStatus['mode_label'],
            'evaluation' => [
                'id' => $evalId,
                'overall_score' => $overallScore,
                'recommendation' => $recommendation,
                'summary' => $summary,
                'breakdown' => $criterionScores,
            ],
        ]);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    Response::json([
        'success' => false,
        'message' => 'Evaluation API error.',
        'error' => $config['app']['env'] === 'development' ? $e->getMessage() : null,
    ], 500);
}
