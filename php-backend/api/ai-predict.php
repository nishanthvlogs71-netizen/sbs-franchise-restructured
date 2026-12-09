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
        $estimates = [];
        if ($actor && $actor['actor_type'] === 'user') {
            $stmt = $pdo->prepare('SELECT * FROM investment_estimates WHERE user_id = :uid ORDER BY created_at DESC LIMIT 10');
            $stmt->execute([':uid' => $actor['id']]);
            $estimates = $stmt->fetchAll();
        }
        Response::json(['success' => true, 'aiStatus' => $aiStatus, 'recentEstimates' => $estimates]);
    }

    if ($method === 'POST') {
        require_once __DIR__ . '/../lib/RateLimiter.php';
        RateLimiter::check('ai_predict', RateLimiter::clientIp(), 20, 300);

        $input = Response::getJsonBody();
        $brandId = isset($input['brandId']) && $input['brandId'] !== '' ? (int) $input['brandId'] : null;
        $packageId = isset($input['packageId']) && $input['packageId'] !== '' ? (int) $input['packageId'] : null;
        $city = mb_substr(trim((string) ($input['city'] ?? 'Erode')), 0, 100);
        $cityTier = strtolower(trim((string) ($input['cityTier'] ?? 'tier2')));
        $customInvestment = isset($input['investmentAmount']) && $input['investmentAmount'] !== '' ? (float) $input['investmentAmount'] : 0.0;
        if ($customInvestment < 0) {
            Response::json(['success' => false, 'message' => 'Investment amount cannot be negative.'], 422);
        }

        $baseInvestment = $customInvestment > 0 ? $customInvestment : 300000.0;
        $franchiseFee = round($baseInvestment * 0.45, 2);

        if ($packageId !== null) {
            $pStmt = $pdo->prepare('SELECT brand_id, investment_amount, franchise_fee FROM franchise_packages WHERE id = :id LIMIT 1');
            $pStmt->execute([':id' => $packageId]);
            $pkg = $pStmt->fetch();
            if ($pkg) {
                $brandId = (int) $pkg['brand_id'];
                if ($customInvestment <= 0 && !empty($pkg['investment_amount'])) {
                    $baseInvestment = (float) $pkg['investment_amount'];
                }
                if (!empty($pkg['franchise_fee'])) {
                    $franchiseFee = (float) $pkg['franchise_fee'];
                }
            }
        }

        // Setup & working capital model
        $tierFactor = match ($cityTier) {
            'metro', 'tier1' => 1.25,
            'tier3' => 0.85,
            default => 1.0,
        };
        $setupCost = round(max(40000.0, ($baseInvestment - $franchiseFee) * 0.55 + 35000 * $tierFactor), 2);
        $workingCapital = round(max(45000.0, $baseInvestment * 0.30 * $tierFactor), 2);
        $totalInvestment = round($franchiseFee + $setupCost + $workingCapital, 2);

        $monthlyFixedOpex = round((28000 + $baseInvestment * 0.035) * $tierFactor, 2);
        $baseMonthlyRevenue = round(($baseInvestment * 0.16 + 45000) * ($cityTier === 'metro' ? 1.3 : ($cityTier === 'tier3' ? 0.82 : 1.0)), 2);

        $assumptions = sprintf(
            '%s projection for %s (%s market factor %.2fx). Includes estimated franchise fee, office/IT setup, and 3-month working capital buffer. Projections assume steady client acquisition and are NOT guaranteed financial returns.',
            $aiStatus['is_demo'] ? 'DEMO MODE illustrative' : 'AI-assisted',
            $city ?: 'Target City',
            strtoupper($cityTier),
            $tierFactor
        );

        $userId = ($actor && $actor['actor_type'] === 'user') ? (int) $actor['id'] : null;
        $ins = $pdo->prepare(
            'INSERT INTO investment_estimates
             (brand_id, package_id, user_id, city, setup_cost, franchise_fee, working_capital, total_investment, assumptions, provider, is_demo)
             VALUES (:bid, :pid, :uid, :city, :setup, :fee, :wc, :total, :assump, :prov, :demo)'
        );
        $ins->execute([
            ':bid' => $brandId,
            ':pid' => $packageId,
            ':uid' => $userId,
            ':city' => $city !== '' ? $city : null,
            ':setup' => $setupCost,
            ':fee' => $franchiseFee,
            ':wc' => $workingCapital,
            ':total' => $totalInvestment,
            ':assump' => $assumptions,
            ':prov' => $aiStatus['provider'],
            ':demo' => $aiStatus['is_demo'] ? 1 : 0,
        ]);
        $estimateId = (int) $pdo->lastInsertId();

        $rpIns = $pdo->prepare(
            'INSERT INTO revenue_predictions (estimate_id, month_number, predicted_revenue, predicted_expenses, predicted_profit)
             VALUES (:eid, :m, :rev, :exp, :prof)'
        );

        $months = [];
        $cumProfit = -$totalInvestment;
        $breakEvenMonth = null;
        $totalRev12 = 0.0;
        $totalProfit12 = 0.0;

        // 12-month ramp-up curve (gradual sales ramp)
        $rampFactors = [0.35, 0.50, 0.65, 0.80, 0.92, 1.00, 1.08, 1.15, 1.22, 1.28, 1.35, 1.42];
        foreach ($rampFactors as $idx => $factor) {
            $m = $idx + 1;
            $rev = round($baseMonthlyRevenue * $factor, 2);
            $exp = round($monthlyFixedOpex + ($rev * 0.22), 2);
            $prof = round($rev - $exp, 2);
            $cumProfit += $prof;
            if ($breakEvenMonth === null && $cumProfit >= 0) {
                $breakEvenMonth = $m;
            }
            $totalRev12 += $rev;
            $totalProfit12 += $prof;

            $rpIns->execute([
                ':eid' => $estimateId,
                ':m' => $m,
                ':rev' => $rev,
                ':exp' => $exp,
                ':prof' => $prof,
            ]);

            $months[] = [
                'month' => $m,
                'predicted_revenue' => $rev,
                'predicted_expenses' => $exp,
                'predicted_profit' => $prof,
                'cumulative_cashflow' => round($cumProfit, 2),
            ];
        }

        // Estimate break-even if beyond 12 months using month 12 run-rate
        if ($breakEvenMonth === null && ($months[11]['predicted_profit'] ?? 0) > 0) {
            $remaining = abs($cumProfit);
            $extraMonths = (int) ceil($remaining / $months[11]['predicted_profit']);
            $breakEvenEstimated = 12 + $extraMonths;
        } else {
            $breakEvenEstimated = $breakEvenMonth;
        }

        $roi12 = $totalInvestment > 0 ? round(($totalProfit12 / $totalInvestment) * 100, 1) : 0.0;

        AiEngine::logUsage($pdo, 'prediction', $aiStatus['provider'], $aiStatus['is_demo'], 'success');

        Response::json([
            'success' => true,
            'estimateId' => $estimateId,
            'isDemo' => $aiStatus['is_demo'],
            'provider' => $aiStatus['provider'],
            'modeLabel' => $aiStatus['mode_label'],
            'disclaimer' => 'IMPORTANT: All figures are estimated projections for planning purposes only and do NOT constitute guaranteed financial returns. Actual results depend on sales execution, local market demand, and operational management.',
            'breakdown' => [
                'franchiseFee' => $franchiseFee,
                'setupCost' => $setupCost,
                'workingCapital' => $workingCapital,
                'totalInitialInvestment' => $totalInvestment,
                'estimatedMonthlyOperatingExpenses' => $monthlyFixedOpex,
                'projected12MonthRevenue' => round($totalRev12, 2),
                'projected12MonthOperatingProfit' => round($totalProfit12, 2),
                'estimatedBreakEvenMonths' => $breakEvenEstimated,
                'estimated12MonthRoiPercent' => $roi12,
            ],
            'assumptions' => $assumptions,
            'monthlyProjections' => $months,
        ]);
    }

    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    Response::json([
        'success' => false,
        'message' => 'Investment prediction error.',
        'error' => $config['app']['env'] === 'development' ? $e->getMessage() : null,
    ], 500);
}
