<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Auth.php';

Response::applyCors($config['app']['allowed_origins']);
Auth::requireAdmin($config['admin']);

try {
    $pdo = Database::connection($config['db']);

    $totalUsers = (int) $pdo->query('SELECT COUNT(*) FROM portal_users')->fetchColumn();
    $totalFranchisors = (int) $pdo->query("SELECT COUNT(*) FROM portal_users pu JOIN roles r ON r.id = pu.role_id WHERE r.name = 'franchisor'")->fetchColumn();
    $totalFranchisees = (int) $pdo->query("SELECT COUNT(*) FROM portal_users pu JOIN roles r ON r.id = pu.role_id WHERE r.name = 'franchisee'")->fetchColumn();
    $totalBranchManagers = (int) $pdo->query("SELECT COUNT(*) FROM portal_users pu JOIN roles r ON r.id = pu.role_id WHERE r.name = 'branch_manager'")->fetchColumn();
    $totalBrands = (int) $pdo->query('SELECT COUNT(*) FROM franchise_brands')->fetchColumn();
    $publishedBrands = (int) $pdo->query('SELECT COUNT(*) FROM franchise_brands WHERE is_published = 1')->fetchColumn();

    $appRow = $pdo->query(
        "SELECT
            COUNT(*) AS total,
            SUM(CASE WHEN status IN ('submitted','under_review','documents_requested') THEN 1 ELSE 0 END) AS pending,
            SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
            SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
         FROM franchise_applications"
    )->fetch();

    $branchRow = $pdo->query(
        "SELECT
            COUNT(*) AS total_branches,
            SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_branches
         FROM branches"
    )->fetch();

    $revRow = $pdo->query(
        'SELECT COALESCE(SUM(revenue), 0) AS total_revenue, COALESCE(SUM(expenses), 0) AS total_expenses, COALESCE(SUM(customers_count), 0) AS total_customers FROM branch_performance'
    )->fetch();

    $monthlyRev = $pdo->query(
        'SELECT period_month, SUM(revenue) AS revenue, SUM(expenses) AS expenses FROM branch_performance GROUP BY period_month ORDER BY period_month DESC LIMIT 12'
    )->fetchAll();

    $enqTotal = (int) $pdo->query('SELECT COUNT(*) FROM enquiries')->fetchColumn();
    $docPending = (int) $pdo->query("SELECT COUNT(*) FROM application_documents WHERE verification_status = 'pending'")->fetchColumn();
    $openTickets = (int) $pdo->query("SELECT COUNT(*) FROM partner_support_tickets WHERE status IN ('open','in_progress')")->fetchColumn();

    // Update daily snapshot safely
    $pdo->prepare(
        'INSERT INTO analytics_daily_snapshots
         (snapshot_date, total_users, total_franchisors, total_franchisees, total_brands, total_applications, pending_applications, approved_applications, rejected_applications, total_branches)
         VALUES (CURDATE(), :tu, :tfr, :tfe, :tb, :ta, :pa, :aa, :ra, :tbr)
         ON DUPLICATE KEY UPDATE
           total_users = VALUES(total_users),
           total_franchisors = VALUES(total_franchisors),
           total_franchisees = VALUES(total_franchisees),
           total_brands = VALUES(total_brands),
           total_applications = VALUES(total_applications),
           pending_applications = VALUES(pending_applications),
           approved_applications = VALUES(approved_applications),
           rejected_applications = VALUES(rejected_applications),
           total_branches = VALUES(total_branches)'
    )->execute([
        ':tu' => $totalUsers,
        ':tfr' => $totalFranchisors,
        ':tfe' => $totalFranchisees,
        ':tb' => $totalBrands,
        ':ta' => (int) ($appRow['total'] ?? 0),
        ':pa' => (int) ($appRow['pending'] ?? 0),
        ':aa' => (int) ($appRow['approved'] ?? 0),
        ':ra' => (int) ($appRow['rejected'] ?? 0),
        ':tbr' => (int) ($branchRow['total_branches'] ?? 0),
    ]);

    $auditLogs = $pdo->query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 60')->fetchAll();

    Response::json([
        'success' => true,
        'kpis' => [
            'totalUsers' => $totalUsers,
            'totalFranchisors' => $totalFranchisors,
            'totalFranchisees' => $totalFranchisees,
            'totalBranchManagers' => $totalBranchManagers,
            'totalBrands' => $totalBrands,
            'publishedBrands' => $publishedBrands,
            'totalApplications' => (int) ($appRow['total'] ?? 0),
            'pendingApplications' => (int) ($appRow['pending'] ?? 0),
            'approvedApplications' => (int) ($appRow['approved'] ?? 0),
            'rejectedApplications' => (int) ($appRow['rejected'] ?? 0),
            'totalBranches' => (int) ($branchRow['total_branches'] ?? 0),
            'activeBranches' => (int) ($branchRow['active_branches'] ?? 0),
            'totalRevenue' => round((float) ($revRow['total_revenue'] ?? 0), 2),
            'totalExpenses' => round((float) ($revRow['total_expenses'] ?? 0), 2),
            'netProfit' => round((float) ($revRow['total_revenue'] ?? 0) - (float) ($revRow['total_expenses'] ?? 0), 2),
            'totalCustomers' => (int) ($revRow['total_customers'] ?? 0),
            'totalEnquiries' => $enqTotal,
            'pendingDocuments' => $docPending,
            'openTickets' => $openTickets,
        ],
        'monthlyRevenue' => array_reverse($monthlyRev),
        'auditLogs' => $auditLogs,
    ]);
} catch (Throwable $e) {
    Response::json([
        'success' => false,
        'message' => 'Failed to load admin overview.',
        'error' => $config['app']['env'] === 'development' ? $e->getMessage() : null,
    ], 500);
}
