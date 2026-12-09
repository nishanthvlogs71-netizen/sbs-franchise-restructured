<?php
declare(strict_types=1);

final class SeoEngine
{
    public static function analyzePage(array $pageRow, array $keywords, array $aiConfig, PDO $pdo): array
    {
        $aiStatus = AiEngine::status($aiConfig, $pdo);
        $pagePath = (string) $pageRow['page_path'];
        $title = trim((string) ($pageRow['meta_title'] ?? ''));
        $desc = trim((string) ($pageRow['meta_description'] ?? ''));
        $canonical = trim((string) ($pageRow['canonical_url'] ?? ''));
        $ogTitle = trim((string) ($pageRow['og_title'] ?? ''));
        $ogDesc = trim((string) ($pageRow['og_description'] ?? ''));
        $schema = trim((string) ($pageRow['schema_json'] ?? ''));
        $robots = trim((string) ($pageRow['robots'] ?? 'index,follow'));

        $score = 100.0;
        $issues = [];
        $suggestions = [];

        if ($title === '') {
            $score -= 22;
            $issues[] = ['type' => 'missing_title', 'severity' => 'critical', 'desc' => 'Meta title is missing.', 'suggestion' => 'Add a concise 50–60 character title including SBS Technologies and franchise intent.'];
            $suggestions[] = ['field' => 'meta_title', 'current' => '', 'suggested' => 'SBS Technologies Franchise Partner | ' . self::humanizePath($pagePath)];
        } elseif (mb_strlen($title) < 35 || mb_strlen($title) > 65) {
            $score -= 8;
            $issues[] = ['type' => 'title_length', 'severity' => 'warning', 'desc' => 'Meta title length (' . mb_strlen($title) . ' chars) is outside ideal 45–60 char window.', 'suggestion' => 'Trim or expand title to 45–60 characters for optimal SERP display.'];
            $suggestions[] = ['field' => 'meta_title', 'current' => $title, 'suggested' => mb_substr($title, 0, 58)];
        }

        if ($desc === '') {
            $score -= 20;
            $issues[] = ['type' => 'missing_description', 'severity' => 'critical', 'desc' => 'Meta description is missing.', 'suggestion' => 'Add a compelling 130–160 character meta description with primary franchise keywords.'];
            $suggestions[] = ['field' => 'meta_description', 'current' => '', 'suggested' => 'Explore SBS Technologies franchise opportunities in software, ERP, CRM, POS, and AI automation across India with full training & partner support.'];
        } elseif (mb_strlen($desc) < 100 || mb_strlen($desc) > 165) {
            $score -= 8;
            $issues[] = ['type' => 'description_length', 'severity' => 'warning', 'desc' => 'Meta description length (' . mb_strlen($desc) . ' chars) should ideally be 120–160 characters.', 'suggestion' => 'Refine meta description to fit cleanly without SERP truncation.'];
        }

        if ($canonical === '') {
            $score -= 10;
            $issues[] = ['type' => 'missing_canonical', 'severity' => 'warning', 'desc' => 'Canonical URL is not specified.', 'suggestion' => 'Set canonical URL to https://sbstechnologies.in' . $pagePath];
        }

        if ($ogTitle === '' || $ogDesc === '') {
            $score -= 8;
            $issues[] = ['type' => 'missing_opengraph', 'severity' => 'info', 'desc' => 'Open Graph title or description is incomplete.', 'suggestion' => 'Populate OG tags for clean LinkedIn, WhatsApp, and Facebook link previews.'];
        }

        if ($schema === '' && $pagePath !== '/') {
            $score -= 7;
            $issues[] = ['type' => 'missing_schema', 'severity' => 'info', 'desc' => 'Page-specific JSON-LD Schema markup is empty.', 'suggestion' => 'Add WebPage / Organization / OfferCatalog JSON-LD schema markup.'];
        }

        if (count($keywords) < 3) {
            $score -= 10;
            $issues[] = ['type' => 'low_keywords', 'severity' => 'warning', 'desc' => 'Fewer than 3 target keywords tracked for this route.', 'suggestion' => 'Add high-intent franchise category keywords (e.g. IT franchise India, software franchise partner).'];
            $suggestions[] = [
                'field' => 'keywords',
                'current' => implode(', ', array_column($keywords, 'keyword')),
                'suggested' => 'SBS franchise India, software business franchise, ERP CRM franchise partner, AI solutions franchise',
            ];
        }

        if (str_contains(strtolower($robots), 'noindex')) {
            $score -= 15;
            $issues[] = ['type' => 'noindex_directive', 'severity' => 'critical', 'desc' => 'Robots directive contains noindex.', 'suggestion' => 'Change robots to index,follow if this page should rank in search engines.'];
        }

        // H1/H2/H3 & Image ALT advisory suggestions
        $suggestions[] = [
            'field' => 'h1',
            'current' => $title ?: self::humanizePath($pagePath),
            'suggested' => self::recommendedH1($pagePath),
        ];
        $suggestions[] = [
            'field' => 'image_alt',
            'current' => '',
            'suggested' => 'SBS Technologies ' . self::humanizePath($pagePath) . ' franchise partner network illustration',
        ];

        $summary = sprintf(
            '[%s] Analyzed %s: score %d/100 with %d issue(s) and %d actionable suggestion(s).',
            $aiStatus['is_demo'] ? 'DEMO MODE' : strtoupper($aiStatus['provider']),
            $pagePath,
            max(0, (int) round($score)),
            count($issues),
            count($suggestions)
        );

        if (!$aiStatus['is_demo']) {
            $aiText = AiEngine::callRealText(
                'You are an SEO specialist for SBS Technologies Franchise Portal in India. Provide concise actionable SEO recommendations.',
                "Analyze route {$pagePath}. Current title: {$title}. Description: {$desc}. Give a 2-sentence summary.",
                $aiConfig,
                $pdo
            );
            if ($aiText !== null) {
                $summary = '[LIVE AI - ' . strtoupper($aiText['provider']) . '] ' . trim($aiText['text']);
            }
        }

        return [
            'score' => max(0.0, min(100.0, round($score, 2))),
            'provider' => $aiStatus['provider'],
            'is_demo' => $aiStatus['is_demo'],
            'summary' => $summary,
            'issues' => $issues,
            'suggestions' => $suggestions,
        ];
    }

    private static function humanizePath(string $path): string
    {
        if ($path === '/' || $path === '') {
            return 'Home & Partner Network';
        }
        return ucwords(str_replace(['/', '-', '_'], [' ', ' ', ' '], trim($path, '/')));
    }

    private static function recommendedH1(string $path): string
    {
        return match ($path) {
            '/' => 'Start Your Own Technology & AI Franchise Business with SBS Technologies',
            '/opportunities' => 'Explore Verified SBS Franchise Opportunities & Investment Tiers',
            '/ai-tools' => 'AI Franchise Matchmaker, Investment Predictor & Location Intelligence',
            default => 'SBS Technologies – ' . self::humanizePath($path),
        };
    }
}
