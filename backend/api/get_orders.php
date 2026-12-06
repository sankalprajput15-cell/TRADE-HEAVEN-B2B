<?php
declare(strict_types=1);

/**
 * Trade Heaven — Public Open Buy Orders Feed
 * GET https://tradeheaven.net/api/get_orders.php
 * Returns ONLY status = 'live' orders.
 * Strictly strips buyer_company, buyer_contact, and raw_message at the SQL level.
 */

require_once __DIR__ . '/config.php';

apply_cors_headers(true);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    json_response(['success' => false, 'error' => 'Method not allowed. Use GET.'], 405);
}

$search = clean_text($_GET['search'] ?? '', 120);
$incoterms = strtoupper(clean_text($_GET['incoterms'] ?? '', 24));
$sort = strtolower(clean_text($_GET['sort'] ?? 'latest', 24));
$rawLimit = strtolower(trim((string) ($_GET['limit'] ?? 'all')));
$offset = max(0, (int) ($_GET['offset'] ?? 0));

$limitClause = '';
if ($rawLimit !== '' && $rawLimit !== 'all' && is_numeric($rawLimit)) {
    $limitInt = max(1, (int) $rawLimit);
    $limitClause = sprintf(' LIMIT %d OFFSET %d', $limitInt, $offset);
}

$where = ["`status` = 'live'"];
$params = [];

if ($search !== '') {
    $where[] = '(`product_name` LIKE :search_product OR `destination_port` LIKE :search_port OR `summary` LIKE :search_summary)';
    $like = '%' . $search . '%';
    $params[':search_product'] = $like;
    $params[':search_port'] = $like;
    $params[':search_summary'] = $like;
}

if ($incoterms !== '' && $incoterms !== 'ALL') {
    $where[] = 'UPPER(`incoterms`) = :incoterms';
    $params[':incoterms'] = $incoterms;
}

// Strict ORDER BY allowlist to prevent SQL injection
$orderBySql = match ($sort) {
    'highest_quantity', 'quantity' => 'COALESCE(`quantity_mt`, 0) DESC, COALESCE(`published_at`, `created_at`) DESC',
    default => 'COALESCE(`published_at`, `posted_at`, `created_at`) DESC, `id` DESC',
};

// Explicit public column projection — buyer_company, buyer_contact, and raw_message are NEVER selected
$sql = sprintf(
    'SELECT
        `id`,
        `product_name`,
        `trade_type`,
        `quantity_mt`,
        `quantity_display`,
        `target_price`,
        `incoterms`,
        `destination_port`,
        `payment_terms`,
        `is_corporate_email`,
        `summary`,
        COALESCE(`published_at`, `posted_at`, `created_at`) AS `posted_date`
     FROM `open_orders`
     WHERE %s
     ORDER BY %s%s',
    implode(' AND ', $where),
    $orderBySql,
    $limitClause
);

try {
    $pdo = get_pdo();
    $countStmt = $pdo->prepare('SELECT COUNT(*) FROM `open_orders` WHERE ' . implode(' AND ', $where));
    $countStmt->execute($params);
    $totalCount = (int) $countStmt->fetchColumn();

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    $orders = array_map(static function (array $row): array {
        return [
            'id' => (int) $row['id'],
            'reference_code' => sprintf('TH-%04d', (int) $row['id']),
            'product_name' => $row['product_name'],
            'trade_type' => $row['trade_type'],
            'quantity_mt' => $row['quantity_mt'] !== null ? (float) $row['quantity_mt'] : null,
            'quantity_display' => $row['quantity_display'],
            'target_price' => $row['target_price'],
            'incoterms' => $row['incoterms'],
            'destination_port' => $row['destination_port'],
            'payment_terms' => $row['payment_terms'],
            'is_corporate_email' => (int) $row['is_corporate_email'],
            'summary' => $row['summary'],
            'posted_date' => $row['posted_date'],
        ];
    }, $rows);

    json_response([
        'success' => true,
        'total_count' => $totalCount,
        'count' => count($orders),
        'orders' => $orders,
    ], 200);
} catch (Throwable $e) {
    error_log('[get_orders.php] DB Error: ' . $e->getMessage());
    json_response(['success' => false, 'error' => 'Failed to fetch open orders'], 500);
}
