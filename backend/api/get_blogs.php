<?php
declare(strict_types=1);

/**
 * Trade Heaven — Public B2B SEO Blog Reader API
 * GET https://tradeheaven.net/api/get_blogs.php
 *   - Returns all published blog posts (supports optional ?region=USA|Canada|Europe|Global & ?search=...)
 * GET https://tradeheaven.net/api/get_blogs.php?slug=<slug>
 *   - Returns the full published article matching <slug>
 */

require_once __DIR__ . '/config.php';

apply_cors_headers(true);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    json_response(['success' => false, 'error' => 'Method not allowed. Use GET.'], 405);
}

$slug = strtolower(clean_text($_GET['slug'] ?? '', 190));

try {
    $pdo = get_pdo();

    if ($slug !== '') {
        $stmt = $pdo->prepare(
            "SELECT
                `id`,
                `slug`,
                `title`,
                `meta_description`,
                `target_region`,
                `primary_keyword`,
                `content_html`,
                `faq_json`,
                `schema_json_ld`,
                `status`,
                `published_at`
             FROM `blogs`
             WHERE `slug` = :slug AND `status` = 'published'
             LIMIT 1"
        );
        $stmt->execute([':slug' => $slug]);
        $row = $stmt->fetch();

        if (!$row) {
            json_response(['success' => false, 'error' => 'Blog post not found'], 404);
        }

        $faqDecoded = is_string($row['faq_json'])
            ? (json_decode($row['faq_json'], true) ?: [])
            : (is_array($row['faq_json']) ? $row['faq_json'] : []);

        $blog = [
            'id' => (int) $row['id'],
            'slug' => (string) $row['slug'],
            'title' => (string) $row['title'],
            'meta_description' => (string) $row['meta_description'],
            'target_region' => (string) $row['target_region'],
            'primary_keyword' => (string) $row['primary_keyword'],
            'content_html' => (string) $row['content_html'],
            'faq_json' => $faqDecoded,
            'schema_json_ld' => (string) $row['schema_json_ld'],
            'status' => (string) $row['status'],
            'published_at' => (string) $row['published_at'],
        ];

        json_response([
            'success' => true,
            'blog' => $blog,
        ], 200);
    }

    $region = clean_text($_GET['region'] ?? 'ALL', 24);
    $search = clean_text($_GET['search'] ?? '', 120);

    $where = ["`status` = 'published'"];
    $params = [];

    if ($region !== '' && strtoupper($region) !== 'ALL') {
        $allowedRegions = ['USA', 'Canada', 'Europe', 'Global'];
        foreach ($allowedRegions as $validRegion) {
            if (strcasecmp($region, $validRegion) === 0) {
                $where[] = '`target_region` = :target_region';
                $params[':target_region'] = $validRegion;
                break;
            }
        }
    }

    if ($search !== '') {
        $where[] = '(`title` LIKE :search_title OR `meta_description` LIKE :search_desc OR `primary_keyword` LIKE :search_kw)';
        $like = '%' . $search . '%';
        $params[':search_title'] = $like;
        $params[':search_desc'] = $like;
        $params[':search_kw'] = $like;
    }

    $sql = 'SELECT
                `id`,
                `slug`,
                `title`,
                `meta_description`,
                `target_region`,
                `primary_keyword`,
                `content_html`,
                `faq_json`,
                `schema_json_ld`,
                `status`,
                `published_at`
            FROM `blogs`
            WHERE ' . implode(' AND ', $where) . '
            ORDER BY `published_at` DESC, `id` DESC';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    $blogs = array_map(static function (array $row): array {
        $faqDecoded = is_string($row['faq_json'])
            ? (json_decode($row['faq_json'], true) ?: [])
            : (is_array($row['faq_json']) ? $row['faq_json'] : []);

        return [
            'id' => (int) $row['id'],
            'slug' => (string) $row['slug'],
            'title' => (string) $row['title'],
            'meta_description' => (string) $row['meta_description'],
            'target_region' => (string) $row['target_region'],
            'primary_keyword' => (string) $row['primary_keyword'],
            'content_html' => (string) $row['content_html'],
            'faq_json' => $faqDecoded,
            'schema_json_ld' => (string) $row['schema_json_ld'],
            'status' => (string) $row['status'],
            'published_at' => (string) $row['published_at'],
        ];
    }, $rows);

    json_response([
        'success' => true,
        'count' => count($blogs),
        'blogs' => $blogs,
    ], 200);
} catch (Throwable $e) {
    error_log('[get_blogs.php] DB Error: ' . $e->getMessage());
    json_response(['success' => false, 'error' => 'Failed to fetch blogs'], 500);
}
