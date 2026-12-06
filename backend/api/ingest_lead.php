<?php
declare(strict_types=1);

/**
 * Trade Heaven — Scraped Lead Ingestion Endpoint
 * POST https://tradeheaven.net/api/ingest_lead.php
 * Protected by X-API-Key header matching PHP_API_KEY.
 * Inserts new qualified leads as status = 'pending_review' using INSERT IGNORE.
 */

require_once __DIR__ . '/config.php';

apply_cors_headers(false);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    json_response(['success' => false, 'error' => 'Method not allowed. Use POST.'], 405);
}

$providedApiKey = get_request_header('X-API-Key');
if (!verify_secret_key(PHP_API_KEY, $providedApiKey)) {
    json_response(['success' => false, 'error' => 'Unauthorized: invalid or missing X-API-Key'], 401);
}

$body = read_json_body();
$leadData = is_array($body['lead_data'] ?? null) ? $body['lead_data'] : [];

$sourceChannel = clean_text($body['source_channel'] ?? '', 120);
$messageUrl = clean_text($body['message_url'] ?? '', 512);
$rawMessage = trim((string) ($body['raw_message'] ?? ''));

// Validate message_url scheme if provided
if ($messageUrl !== '' && !preg_match('#^https://#i', $messageUrl)) {
    $messageUrl = '';
}

$productName = clean_text($leadData['product_name'] ?? '', 255);
if ($productName === '' || $rawMessage === '') {
    json_response([
        'success' => false,
        'error' => 'Missing required fields: raw_message and lead_data.product_name are required.',
    ], 422);
}

$tradeTypeRaw = strtoupper(clean_text($leadData['trade_type'] ?? 'BUY', 16));
$allowedTradeTypes = ['BUY', 'RFQ', 'TENDER'];
if (!in_array($tradeTypeRaw, $allowedTradeTypes, true)) {
    json_response([
        'success' => false,
        'error' => 'Rejected trade_type: only BUY, RFQ, or TENDER leads are accepted.',
    ], 422);
}

$leadScore = (int) ($leadData['lead_score'] ?? 0);
if ($leadScore < 6 || $leadScore > 10) {
    json_response([
        'success' => false,
        'error' => 'Lead score must be between 6 and 10.',
    ], 422);
}

$buyerCompany = clean_text($leadData['buyer_company'] ?? '', 255) ?: null;
$buyerContact = clean_text($leadData['buyer_contact'] ?? '', 255) ?: null;
$quantityRaw = $leadData['quantity_mt'] ?? null;
$quantityMt = parse_quantity_mt($quantityRaw);
$quantityDisplay = $quantityRaw !== null && $quantityRaw !== ''
    ? clean_text((string) $quantityRaw, 120)
    : ($quantityMt !== null ? number_format($quantityMt, 0) . ' MT' : null);
$targetPrice = clean_text($leadData['target_price'] ?? '', 120) ?: null;
$incoterms = strtoupper(clean_text($leadData['incoterms'] ?? '', 32)) ?: null;
$destinationPort = clean_text($leadData['destination_port'] ?? '', 180) ?: null;
$paymentTerms = clean_text($leadData['payment_terms'] ?? '', 180) ?: null;
$isCorporateEmail = !empty($leadData['is_corporate_email']) ? 1 : 0;
$summary = trim((string) ($leadData['summary'] ?? '')) ?: null;

$redFlagsRaw = is_array($body['red_flags'] ?? null)
    ? $body['red_flags']
    : (is_array($leadData['red_flags'] ?? null) ? $leadData['red_flags'] : []);
$redFlagsJson = json_encode(array_values(array_map(
    static fn($flag) => clean_text((string) $flag, 200),
    $redFlagsRaw
)), JSON_UNESCAPED_UNICODE);

// Deterministic deduplication hash (prefer canonical message_url, fallback to channel + raw_message)
$hashInput = $messageUrl !== ''
    ? strtolower($messageUrl)
    : strtolower($sourceChannel) . '|' . preg_replace('/\s+/', ' ', $rawMessage);
$sourceHash = hash('sha256', $hashInput);

$postedAt = null;
if (!empty($body['posted_at']) && is_string($body['posted_at'])) {
    $ts = strtotime($body['posted_at']);
    if ($ts !== false) {
        $postedAt = gmdate('Y-m-d H:i:s', $ts);
    }
}

try {
    $pdo = get_pdo();
    $sql = <<<'SQL'
        INSERT IGNORE INTO `open_orders` (
            `source_hash`,
            `source_channel`,
            `message_url`,
            `product_name`,
            `trade_type`,
            `buyer_company`,
            `buyer_contact`,
            `quantity_mt`,
            `quantity_display`,
            `target_price`,
            `incoterms`,
            `destination_port`,
            `payment_terms`,
            `is_corporate_email`,
            `lead_score`,
            `summary`,
            `raw_message`,
            `red_flags`,
            `status`,
            `posted_at`
        ) VALUES (
            :source_hash,
            :source_channel,
            :message_url,
            :product_name,
            :trade_type,
            :buyer_company,
            :buyer_contact,
            :quantity_mt,
            :quantity_display,
            :target_price,
            :incoterms,
            :destination_port,
            :payment_terms,
            :is_corporate_email,
            :lead_score,
            :summary,
            :raw_message,
            :red_flags,
            'pending_review',
            :posted_at
        )
    SQL;

    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        ':source_hash' => $sourceHash,
        ':source_channel' => $sourceChannel,
        ':message_url' => $messageUrl,
        ':product_name' => $productName,
        ':trade_type' => $tradeTypeRaw,
        ':buyer_company' => $buyerCompany,
        ':buyer_contact' => $buyerContact,
        ':quantity_mt' => $quantityMt,
        ':quantity_display' => $quantityDisplay,
        ':target_price' => $targetPrice,
        ':incoterms' => $incoterms,
        ':destination_port' => $destinationPort,
        ':payment_terms' => $paymentTerms,
        ':is_corporate_email' => $isCorporateEmail,
        ':lead_score' => $leadScore,
        ':summary' => $summary,
        ':raw_message' => $rawMessage,
        ':red_flags' => $redFlagsJson,
        ':posted_at' => $postedAt,
    ]);

    $inserted = $stmt->rowCount() > 0;
    $newId = $inserted ? (int) $pdo->lastInsertId() : null;

    json_response([
        'success' => true,
        'inserted' => $inserted,
        'duplicate' => !$inserted,
        'order_id' => $newId,
        'status' => 'pending_review',
    ], 200);
} catch (Throwable $e) {
    error_log('[ingest_lead.php] DB Error: ' . $e->getMessage());
    json_response(['success' => false, 'error' => 'Failed to store lead'], 500);
}
