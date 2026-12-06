<?php
declare(strict_types=1);

/**
 * Trade Heaven — Supplier Quote Submission Endpoint
 * POST https://tradeheaven.net/api/submit_quote.php
 * Validates input, confirms the target order is live, and stores the supplier quote.
 */

require_once __DIR__ . '/config.php';

apply_cors_headers(true);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    json_response(['success' => false, 'error' => 'Method not allowed. Use POST.'], 405);
}

$body = read_json_body();

$orderId = (int) ($body['order_id'] ?? 0);
$supplierName = clean_text($body['supplier_name'] ?? '', 160);
$companyName = clean_text($body['company_name'] ?? '', 255);
$email = clean_text($body['email'] ?? '', 255);
$whatsappPhone = clean_text($body['whatsapp_phone'] ?? ($body['phone'] ?? ''), 80);
$offeredPriceMt = clean_text($body['offered_price_mt'] ?? '', 120);
$remarks = trim((string) ($body['remarks'] ?? ''));

$errors = [];
if ($orderId <= 0) {
    $errors[] = 'Valid order_id is required.';
}
if ($supplierName === '') {
    $errors[] = 'Supplier name is required.';
}
if ($companyName === '') {
    $errors[] = 'Company name is required.';
}
if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $errors[] = 'A valid email address is required.';
}
if ($whatsappPhone === '' || strlen($whatsappPhone) < 6) {
    $errors[] = 'A valid WhatsApp or phone number is required.';
}
if ($offeredPriceMt === '') {
    $errors[] = 'Offered price per MT is required.';
}
if (strlen($remarks) > 3000) {
    $errors[] = 'Remarks must be under 3,000 characters.';
}

if (!empty($errors)) {
    json_response(['success' => false, 'error' => implode(' ', $errors)], 422);
}

$clientIp = clean_text($_SERVER['REMOTE_ADDR'] ?? '', 64);

try {
    $pdo = get_pdo();

    // Verify target buy order exists and is currently live
    $checkStmt = $pdo->prepare("SELECT `id` FROM `open_orders` WHERE `id` = :id AND `status` = 'live' LIMIT 1");
    $checkStmt->execute([':id' => $orderId]);
    if (!$checkStmt->fetch()) {
        json_response(['success' => false, 'error' => 'Target buy order not found or no longer active.'], 404);
    }

    $insertStmt = $pdo->prepare(
        'INSERT INTO `supplier_quotes` (
            `order_id`,
            `supplier_name`,
            `company_name`,
            `email`,
            `whatsapp_phone`,
            `offered_price_mt`,
            `remarks`,
            `ip_address`,
            `status`
        ) VALUES (
            :order_id,
            :supplier_name,
            :company_name,
            :email,
            :whatsapp_phone,
            :offered_price_mt,
            :remarks,
            :ip_address,
            \'new\'
        )'
    );

    $insertStmt->execute([
        ':order_id' => $orderId,
        ':supplier_name' => $supplierName,
        ':company_name' => $companyName,
        ':email' => $email,
        ':whatsapp_phone' => $whatsappPhone,
        ':offered_price_mt' => $offeredPriceMt,
        ':remarks' => $remarks !== '' ? $remarks : null,
        ':ip_address' => $clientIp !== '' ? $clientIp : null,
    ]);

    json_response([
        'success' => true,
        'quote_id' => (int) $pdo->lastInsertId(),
        'message' => 'Your quote has been submitted. Trade Heaven compliance will connect you with the verified buyer.',
    ], 200);
} catch (Throwable $e) {
    error_log('[submit_quote.php] DB Error: ' . $e->getMessage());
    json_response(['success' => false, 'error' => 'Failed to submit supplier quote'], 500);
}
