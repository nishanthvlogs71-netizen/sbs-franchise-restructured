<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/AiEngine.php';

Response::applyCors($config['app']['allowed_origins']);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = Database::connection($config['db']);
    $actor = Auth::optionalAuth($config['admin'], $pdo);
    $aiStatus = AiEngine::status($config['ai'], $pdo);

    if ($method === 'GET') {
        $categories = $pdo->query('SELECT id, name, slug FROM franchise_categories ORDER BY name ASC')->fetchAll();
        $recentRuns = [];
        if ($actor && $actor['actor_type'] === 'user') {
            $stmt = $pdo->prepare('SELECT * FROM ai_recommendation_runs WHERE user_id = :uid ORDER BY created_at DESC LIMIT 10');
            $stmt->execute([':uid' => $actor['id']]);
            $recentRuns = $stmt->fetchAll();
        }
        Response::json([
            'success' => true,
            'aiStatus' => $aiStatus,
            'categories' => $categories,
            'recentRuns' => $recentRuns,
        ]);
    }

    if ($method === 'POST') {
        if (($aiStatus['settings']['recommendations_enabled'] ?? '1') === '0') {
            Response::json(['success' => false, 'message' => 'AI franchise recommendations are currently disabled by the administrator.'], 403);
        }
        require_once __DIR__ . '/../lib/RateLimiter.php';
        RateLimiter::check('ai_recommend', RateLimiter::clientIp(), 20, 300);

        $input = Response::getJsonBody();
        $budgetMin = isset($input['budgetMin']) && $input['budgetMin'] !== '' ? max(0.0, (float) $input['budgetMin']) : 100000.0;
        $budgetMax = isset($input['budgetMax']) && $input['budgetMax'] !== '' ? max(0.0, (float) $input['budgetMax']) : 1000000.0;
        $categoryId = isset($input['categoryId']) && $input['categoryId'] !== '' ? (int) $input['categoryId'] : 0;
        $city = mb_substr(trim((string) ($input['city'] ?? '')), 0, 100);
        $interests = mb_substr(trim((string) ($input['interests'] ?? '')), 0, 255);

        if ($budgetMax < $budgetMin) {
            $budgetMax = $budgetMin;
        }

        $brands = $pdo->query(
            'SELECT fb.*, fc.name AS category_name
             FROM franchise_brands fb
             LEFT JOIN franchise_categories fc ON fc.id = fb.category_id
             WHERE fb.is_published = 1
             ORDER BY fb.id ASC'
        )->fetchAll();

        $pkgStmt = $pdo->query('SELECT * FROM franchise_packages WHERE is_active = 1 ORDER BY investment_amount ASC');
        $pkgsByBrand = [];
        foreach ($pkgStmt->fetchAll() as $p) {
            $pkgsByBrand[(int) $p['brand_id']][] = $p;
        }

        $scored = [];
        foreach ($brands as $b) {
            $bid = (int) $b['id'];
            $bMin = (float) ($b['min_investment'] ?? 100000);
            $bMax = (float) ($b['max_investment'] ?? $bMin);
            $score = 45.0;
            $reasons = [];

            // 1. Budget overlap scoring
            if ($budgetMax >= $bMin && $budgetMin <= $bMax) {
                $score += 32.0;
                $reasons[] = sprintf(
                    'Budget (₹%s–₹%s) fits within brand range (₹%s–₹%s).',
                    number_format($budgetMin),
                    number_format($budgetMax),
                    number_format($bMin),
                    number_format($bMax)
                );
            } elseif ($budgetMax >= $bMin * 0.8) {
                $score += 14.0;
                $reasons[] = 'Entry tier is close to your upper budget ceiling.';
            } else {
                $score -= 15.0;
                $reasons[] = sprintf('Minimum investment (₹%s) exceeds your current budget.', number_format($bMin));
            }

            // 2. Category / Industry match
            if ($categoryId > 0 && (int) ($b['category_id'] ?? 0) === $categoryId) {
                $score += 18.0;
                $reasons[] = 'Direct match for your selected industry: ' . ($b['category_name'] ?? 'Technology') . '.';
            } elseif ($interests !== '') {
                $hay = strtolower($b['name'] . ' ' . ($b['description'] ?? '') . ' ' . ($b['category_name'] ?? ''));
                foreach (preg_split('/[\s,]+/', strtolower($interests)) ?: [] as $kw) {
                    if (strlen($kw) >= 3 && str_contains($hay, $kw)) {
                        $score += 8.0;
                        $reasons[] = "Matches your interest keyword '{$kw}'.";
                        break;
                    }
                }
            }

            // 3. Matching packages within budget
            $matchingPkgs = [];
            foreach ($pkgsByBrand[$bid] ?? [] as $pkg) {
                $amt = (float) ($pkg['investment_amount'] ?? 0);
                if ($amt <= $budgetMax * 1.1) {
                    $matchingPkgs[] = $pkg;
                }
            }
            if ($matchingPkgs !== []) {
                $score += 5.0;
                $reasons[] = count($matchingPkgs) . ' active franchise package(s) fit your budget.';
            }

            // 4. Location note
            if ($city !== '') {
                $reasons[] = "Available for territory evaluation in {$city} (subject to official franchise agreement).";
            }

            $finalScore = max(5.0, min(99.0, round($score, 2)));
            $scored[] = [
                'brand_id' => $bid,
                'brand_name' => $b['name'],
                'slug' => $b['slug'],
                'category_name' => $b['category_name'],
                'min_investment' => $bMin,
                'max_investment' => $bMax,
                'match_score' => $finalScore,
                'reasoning' => implode(' ', $reasons),
                'matching_packages' => $matchingPkgs,
            ];
        }

        usort($scored, static fn(array $a, array $b): int => $b['match_score'] <=> $a['match_score']);

        // Optional live AI narrative enrichment if real API key is active
        $aiNarrative = null;
        if (!$aiStatus['is_demo']) {
            $summaryList = implode("\n", array_map(
                static fn(array $r): string => "- {$r['brand_name']} (Score {$r['match_score']}): {$r['reasoning']}",
                array_slice($scored, 0, 3)
            ));
            $aiResp = AiEngine::callRealText(
                'You are an SBS Technologies franchise advisor in India. Summarize why the top matched franchises suit the applicant in 3 concise bullet points.',
                "Budget: INR {$budgetMin} to {$budgetMax}, City: {$city}, Interests: {$interests}.\nTop matches:\n{$summaryList}",
                $config['ai'],
                $pdo
            );
            if ($aiResp !== null) {
                $aiNarrative = $aiResp['text'];
            }
        }

        $userId = ($actor && $actor['actor_type'] === 'user') ? (int) $actor['id'] : null;
        $runIns = $pdo->prepare(
            'INSERT INTO ai_recommendation_runs (user_id, budget_min, budget_max, city, interests, provider, is_demo)
             VALUES (:uid, :bmin, :bmax, :city, :int, :prov, :demo)'
        );
        $runIns->execute([
            ':uid' => $userId,
            ':bmin' => $budgetMin,
            ':bmax' => $budgetMax,
            ':city' => $city !== '' ? $city : null,
            ':int' => $interests !== '' ? $interests : null,
            ':prov' => $aiStatus['provider'],
            ':demo' => $aiStatus['is_demo'] ? 1 : 0,
        ]);
        $runId = (int) $pdo->lastInsertId();

        $recIns = $pdo->prepare(
            'INSERT INTO ai_franchise_recommendations (run_id, brand_id, match_score, reasoning, rank_position)
             VALUES (:rid, :bid, :score, :reason, :pos)'
        );
        foreach ($scored as $idx => $item) {
            $recIns->execute([
                ':rid' => $runId,
                ':bid' => $item['brand_id'],
                ':score' => $item['match_score'],
                ':reason' => $item['reasoning'],
                ':pos' => $idx + 1,
            ]);
        }

        AiEngine::logUsage($pdo, 'recommendation', $aiStatus['provider'], $aiStatus['is_demo'], 'success');

        Response::json([
            'success' => true,
            'runId' => $runId,
            'isDemo' => $aiStatus['is_demo'],
            'provider' => $aiStatus['provider'],
            'modeLabel' => $aiStatus['mode_label'],
            'aiNarrative' => $aiNarrative,
            'recommendations' => $scored,
        ]);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    Response::json([
        'success' => false,
        'message' => 'AI recommendation error.',
        'error' => $config['app']['env'] === 'development' ? $e->getMessage() : null,
    ], 500);
}
