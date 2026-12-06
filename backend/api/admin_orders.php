<?php
declare(strict_types=1);

/**
 * Trade Heaven — Admin Lead Verification & Quote Management API
 * Protected by ADMIN_SECRET_KEY via X-Admin-Key or Authorization: Bearer <key>.
 *
 * GET    ?status=all|pending_review|live|rejected  -> Returns all matching orders + supplier quotes
 * POST   { action: "approve"|"reject"|"edit"|"delete", id, ... }
 * PUT    { id, product_name, quantity_mt, ... }    -> Edits order fields
 * DELETE ?id=<id> or JSON { id }                   -> Deletes an order
 */

require_once __DIR__ . '/config.php';

apply_cors_headers(false);

$adminKey = get_request_header('X-Admin-Key');
if ($adminKey === '') {
    $authHeader = get_request_header('Authorization');
    if (stripos($authHeader, 'Bearer ') === 0) {
        $adminKey = trim(substr($authHeader, 7));
    }
}

if (!verify_secret_key(ADMIN_SECRET_KEY, $adminKey)) {
    json_response(['success' => false, 'error' => 'Unauthorized: invalid or missing admin key'], 401);
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = get_pdo();

    if ($method === 'GET') {
        $statusFilter = strtolower(clean_text($_GET['status'] ?? 'all', 32));
        $allowedStatuses = ['pending_review', 'live', 'rejected'];
        $rawLimit = strtolower(trim((string) ($_GET['limit'] ?? 'all')));
        $limitSql = ($rawLimit !== '' && $rawLimit !== 'all' && is_numeric($rawLimit))
            ? sprintf(' LIMIT %d', max(1, (int) $rawLimit))
            : '';

        if (in_array($statusFilter, $allowedStatuses, true)) {
            $orderStmt = $pdo->prepare(
                'SELECT * FROM `open_orders` WHERE `status` = :status ORDER BY `created_at` DESC, `id` DESC' . $limitSql
            );
            $orderStmt->execute([':status' => $statusFilter]);
        } else {
            $orderStmt = $pdo->query(
                'SELECT * FROM `open_orders` ORDER BY `created_at` DESC, `id` DESC' . $limitSql
            );
        }

        $orders = array_map(static function (array $row): array {
            $row['id'] = (int) $row['id'];
            $row['quantity_mt'] = $row['quantity_mt'] !== null ? (float) $row['quantity_mt'] : null;
            $row['is_corporate_email'] = (int) $row['is_corporate_email'];
            $row['lead_score'] = (int) $row['lead_score'];
            $row['red_flags'] = $row['red_flags'] ? (json_decode((string) $row['red_flags'], true) ?: []) : [];
            return $row;
        }, $orderStmt->fetchAll());

        $quoteStmt = $pdo->query(
            'SELECT
                q.*,
                o.`product_name` AS `order_product_name`,
                o.`destination_port` AS `order_destination_port`,
                o.`quantity_mt` AS `order_quantity_mt`
             FROM `supplier_quotes` q
             LEFT JOIN `open_orders` o ON o.`id` = q.`order_id`
             ORDER BY q.`created_at` DESC, q.`id` DESC' . $limitSql
        );

        $quotes = array_map(static function (array $row): array {
            $row['id'] = (int) $row['id'];
            $row['order_id'] = (int) $row['order_id'];
            $row['order_quantity_mt'] = $row['order_quantity_mt'] !== null ? (float) $row['order_quantity_mt'] : null;
            return $row;
        }, $quoteStmt->fetchAll());

        json_response([
            'success' => true,
            'orders' => $orders,
            'quotes' => $quotes,
        ], 200);
    }

    $body = read_json_body();
    $action = strtolower(clean_text($body['action'] ?? '', 32));
    if ($action === '') {
        $action = match ($method) {
            'PUT', 'PATCH' => 'edit',
            'DELETE' => 'delete',
            default => '',
        };
    }

    $orderId = (int) ($body['id'] ?? $_GET['id'] ?? 0);
    if ($orderId <= 0) {
        json_response(['success' => false, 'error' => 'Valid numeric order id is required'], 422);
    }

    if ($action === 'approve') {
        $stmt = $pdo->prepare(
            "UPDATE `open_orders` SET `status` = 'live', `published_at` = COALESCE(`published_at`, NOW()) WHERE `id` = :id"
        );
        $stmt->execute([':id' => $orderId]);
        json_response(['success' => true, 'id' => $orderId, 'status' => 'live'], 200);
    }

    if ($action === 'reject') {
        $stmt = $pdo->prepare("UPDATE `open_orders` SET `status` = 'rejected' WHERE `id` = :id");
        $stmt->execute([':id' => $orderId]);
        json_response(['success' => true, 'id' => $orderId, 'status' => 'rejected'], 200);
    }

    if ($action === 'delete') {
        $stmt = $pdo->prepare('DELETE FROM `open_orders` WHERE `id` = :id');
        $stmt->execute([':id' => $orderId]);
        json_response(['success' => true, 'id' => $orderId, 'deleted' => $stmt->rowCount() > 0], 200);
    }

    if ($action === 'edit') {
        $fields = is_array($body['fields'] ?? null) ? $body['fields'] : $body;

        $productName = clean_text($fields['product_name'] ?? '', 255);
        if ($productName === '') {
            json_response(['success' => false, 'error' => 'product_name cannot be empty'], 422);
        }

        $quantityMt = parse_quantity_mt($fields['quantity_mt'] ?? null);
        $quantityDisplay = clean_text($fields['quantity_display'] ?? '', 120)
            ?: ($quantityMt !== null ? number_format($quantityMt, 0) . ' MT' : null);
        $destinationPort = clean_text($fields['destination_port'] ?? '', 180) ?: null;
        $incoterms = strtoupper(clean_text($fields['incoterms'] ?? '', 32)) ?: null;
        $targetPrice = clean_text($fields['target_price'] ?? '', 120) ?: null;
        $paymentTerms = clean_text($fields['payment_terms'] ?? '', 180) ?: null;
        $buyerCompany = clean_text($fields['buyer_company'] ?? '', 255) ?: null;
        $buyerContact = clean_text($fields['buyer_contact'] ?? '', 255) ?: null;
        $summary = trim((string) ($fields['summary'] ?? '')) ?: null;

        $statusUpdateSql = '';
        $params = [
            ':id' => $orderId,
            ':product_name' => $productName,
            ':quantity_mt' => $quantityMt,
            ':quantity_display' => $quantityDisplay,
            ':destination_port' => $destinationPort,
            ':incoterms' => $incoterms,
            ':target_price' => $targetPrice,
            ':payment_terms' => $paymentTerms,
            ':buyer_company' => $buyerCompany,
            ':buyer_contact' => $buyerContact,
            ':summary' => $summary,
        ];

        $requestedStatus = strtolower(clean_text($fields['status'] ?? '', 32));
        if (in_array($requestedStatus, ['pending_review', 'live', 'rejected'], true)) {
            $statusUpdateSql = ', `status` = :status'
                . ($requestedStatus === 'live' ? ', `published_at` = COALESCE(`published_at`, NOW())' : '');
            $params[':status'] = $requestedStatus;
        }

        $sql = 'UPDATE `open_orders` SET
                    `product_name` = :product_name,
                    `quantity_mt` = :quantity_mt,
                    `quantity_display` = :quantity_display,
                    `destination_port` = :destination_port,
                    `incoterms` = :incoterms,
                    `target_price` = :target_price,
                    `payment_terms` = :payment_terms,
                    `buyer_company` = :buyer_company,
                    `buyer_contact` = :buyer_contact,
                    `summary` = :summary'
                . $statusUpdateSql . '
                WHERE `id` = :id';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        json_response(['success' => true, 'id' => $orderId, 'updated' => true], 200);
    }

    json_response(['success' => false, 'error' => 'Unsupported action. Use approve, reject, edit, or delete.'], 400);
} catch (Throwable $e) {
    error_log('[admin_orders.php] DB Error: ' . $e->getMessage());
    json_response(['success' => false, 'error' => 'Admin operation failed'], 500);
}
