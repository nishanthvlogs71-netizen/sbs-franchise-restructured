<?php
declare(strict_types=1);

$config = require __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Database.php';

if (!in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', ['GET', 'HEAD'], true)) {
    Response::json(['success' => false, 'message' => 'Method not allowed.'], 405);
}

try {
    $pdo = Database::connection($config['db']);
    $pages = $pdo->query('SELECT page_path, updated_at FROM seo_pages WHERE in_sitemap = 1 ORDER BY page_path ASC')->fetchAll();

    $baseUrl = $config['app']['base_url'] ?: 'https://sbs-franchise.vercel.app';
    header('Content-Type: application/xml; charset=utf-8');
    echo "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n";
    echo "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n";
    foreach ($pages as $p) {
        $loc = htmlspecialchars($baseUrl . $p['page_path'], ENT_XML1, 'UTF-8');
        $lastmod = date('Y-m-d', strtotime((string) ($p['updated_at'] ?? 'now')));
        echo "  <url>\n";
        echo "    <loc>{$loc}</loc>\n";
        echo "    <lastmod>{$lastmod}</lastmod>\n";
        echo "    <changefreq>weekly</changefreq>\n";
        echo "    <priority>" . ($p['page_path'] === '/' ? '1.0' : '0.8') . "</priority>\n";
        echo "  </url>\n";
    }
    echo "</urlset>\n";
} catch (Throwable $e) {
    http_response_code(500);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Unable to generate sitemap.';
}
