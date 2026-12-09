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
    $aiStatus = AiEngine::status($config['ai'], $pdo);

    if ($method === 'GET') {
        $profiles = $pdo->query('SELECT * FROM location_profiles ORDER BY city ASC')->fetchAll();
        Response::json([
            'success' => true,
            'aiStatus' => $aiStatus,
            'locationProfiles' => $profiles,
        ]);
    }

    if ($method === 'POST') {
        require_once __DIR__ . '/../lib/RateLimiter.php';
        RateLimiter::check('ai_location', RateLimiter::clientIp(), 20, 300);

        $input = Response::getJsonBody();
        $city = trim((string) ($input['city'] ?? ''));
        $state = trim((string) ($input['state'] ?? ''));
        $brandId = isset($input['brandId']) && $input['brandId'] !== '' ? (int) $input['brandId'] : null;

        if (mb_strlen($city) < 2 || mb_strlen($city) > 100 || mb_strlen($state) > 100) {
            Response::json(['success' => false, 'message' => 'Please enter a valid city (2–100 chars) and state (max 100 chars).'], 422);
        }

        // Look up real/seeded location profile in MySQL — NEVER invent fake demographics if missing
        $stmt = $pdo->prepare('SELECT * FROM location_profiles WHERE LOWER(city) = LOWER(:city) LIMIT 1');
        $stmt->execute([':city' => $city]);
        $profile = $stmt->fetch();

        // Check existing SBS branches in that city from MySQL
        $brStmt = $pdo->prepare("SELECT COUNT(*) FROM branches WHERE LOWER(city) = LOWER(:city) AND status IN ('planned','active')");
        $brStmt->execute([':city' => $city]);
        $existingBranches = (int) $brStmt->fetchColumn();

        if ($profile) {
            $pop = $profile['population'] ? (int) $profile['population'] : null;
            $comp = $profile['competition_level'];
            $footfall = $profile['footfall_score'] !== null ? (float) $profile['footfall_score'] : null;

            $score = 60.0;
            if ($footfall !== null) {
                $score = ($footfall * 0.55) + 30.0;
            }
            if ($comp === 'low') {
                $score += 10.0;
            } elseif ($comp === 'high') {
                $score -= 6.0;
            }
            if ($existingBranches > 0) {
                $score -= min(15.0, $existingBranches * 5.0);
            }
            $suitability = max(20.0, min(98.0, round($score, 2)));

            $reasoning = sprintf(
                'Matched location profile for %s, %s (%s). Stored population indicator: %s; competition indicator: %s; footfall score: %s/100. Active/planned SBS branches in city: %d.',
                $profile['city'],
                $profile['state'],
                $profile['area'] ?: 'Citywide',
                $pop !== null ? number_format($pop) : 'Unavailable',
                $comp ? strtoupper((string) $comp) : 'Unavailable',
                $footfall !== null ? (string) $footfall : 'Unavailable',
                $existingBranches
            );

            $dataStatus = !empty($profile['is_demo']) ? 'DEMO BASELINE DATA' : 'VERIFIED DATA';
            $dataSource = (string) ($profile['data_source'] ?? 'Internal location_profiles table');
            $profileId = (int) $profile['id'];
        } else {
            // Honest fallback: no invented demographics!
            $suitability = max(40.0, 68.0 - ($existingBranches * 6.0));
            $reasoning = sprintf(
                'Verified demographic, population, and competitor counts are NOT available in our database for "%s". Suitability score (%.1f/100) reflects only internal SBS branch saturation (%d existing/planned SBS branches in %s). Manual territory verification is recommended.',
                $city,
                $suitability,
                $existingBranches,
                $city
            );
            $dataStatus = 'UNAVAILABLE (No demographic dataset for this city)';
            $dataSource = 'Internal SBS branches count only (no external demographic/competition feed)';
            $profileId = null;
        }

        $label = trim($city . ($state !== '' ? ', ' . $state : ''));
        $pdo->prepare(
            'INSERT INTO location_recommendations (brand_id, location_profile_id, location_label, suitability_score, reasoning, provider, is_demo)
             VALUES (:bid, :lpid, :lbl, :score, :reason, :prov, :demo)'
        )->execute([
            ':bid' => $brandId,
            ':lpid' => $profileId,
            ':lbl' => $label,
            ':score' => $suitability,
            ':reason' => $reasoning,
            ':prov' => $aiStatus['provider'],
            ':demo' => $aiStatus['is_demo'] ? 1 : 0,
        ]);

        AiEngine::logUsage($pdo, 'location', $aiStatus['provider'], $aiStatus['is_demo'], 'success');

        Response::json([
            'success' => true,
            'isDemo' => $aiStatus['is_demo'],
            'modeLabel' => $aiStatus['mode_label'],
            'analysis' => [
                'locationLabel' => $label,
                'suitabilityScore' => $suitability,
                'dataStatus' => $dataStatus,
                'dataSource' => $dataSource,
                'population' => $profile['population'] ?? null,
                'competitionLevel' => $profile['competition_level'] ?? null,
                'footfallScore' => $profile['footfall_score'] ?? null,
                'existingSbsBranches' => $existingBranches,
                'reasoning' => $reasoning,
            ],
        ]);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    Response::json([
        'success' => false,
        'message' => 'Location intelligence error.',
        'error' => $config['app']['env'] === 'development' ? $e->getMessage() : null,
    ], 500);
}
