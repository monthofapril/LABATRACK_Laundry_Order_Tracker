<?php
require_once __DIR__ . "/_auth.php";
require_once __DIR__ . "/_rules.php";

$method = $_SERVER['REQUEST_METHOD'];
$pdo = db();

if ($method === 'GET') {
    $user = require_login();
    $status = $_GET['status'] ?? null;
    $claimCode = trim($_GET['claim_code'] ?? '');

    $sql = "
        SELECT o.*, o.order_id AS id, s.name AS service_name, s.price_per_kg, u.full_name AS created_by_name
        FROM orders o
        JOIN services s ON o.service_id = s.service_id
        JOIN users u ON o.user_id = u.user_id
        WHERE 1=1
    ";
    $params = [];

    if ($status !== null && $status !== '') {
        $sql .= " AND o.status = :status";
        $params[":status"] = $status;
    }
    if ($claimCode !== '') {
        $sql .= " AND o.claim_code = :claim_code";
        $params[":claim_code"] = $claimCode;
    }

    // Only admin and staff see every order
    if (!in_array($user['role'], ['admin', 'staff'], true)) {
        $sql .= " AND o.customer_id = :customer_id";
        $params[":customer_id"] = $user['id'];
    }

    $sql .= " ORDER BY o.order_id DESC";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    json_out(["orders" => $stmt->fetchAll()]);
}

if ($method === 'POST') {
    $user = require_role('admin', 'staff');
    $input = json_in();

    $customerName = trim($input['customer_name'] ?? '');
    $customerPhone = trim($input['customer_phone'] ?? '');
    $serviceId = (int)($input['service_id'] ?? 0);
    $weightKg = (float)($input['weight_kg'] ?? 0);
    $paymentStatus = $input['payment_status'] ?? 'unpaid';
    $customerId = (int)($input['customer_id'] ?? 0);

    if ($customerName === '' || $customerPhone === '' || $serviceId <= 0 || $weightKg <= 0) {
        json_out(["error" => "customer_name, customer_phone, service_id, and weight_kg (> 0) are required"], 400);
    }
    if (!in_array($paymentStatus, ['unpaid', 'paid'], true)) {
        json_out(["error" => "Invalid payment_status"], 400);
    }

    // Optional: link the order to a customer account so they can see it
    if ($customerId > 0) {
        $check = $pdo->prepare("SELECT user_id FROM users WHERE user_id = :id AND role NOT IN ('admin', 'staff')");
        $check->execute([":id" => $customerId]);
        if (!$check->fetch()) {
            json_out(["error" => "Customer account not found"], 400);
        }
    }

    $stmt = $pdo->prepare("SELECT * FROM services WHERE service_id = :id");
    $stmt->execute([":id" => $serviceId]);
    $service = $stmt->fetch();

    if (!$service) {
        json_out(["error" => "Service not found"], 404);
    }
    if ($service['status'] !== 'active') {
        json_out(["error" => "Rule violation: Cannot create an order using an inactive service."], 400);
    }
    if ($weightKg < (float)$service['min_kg']) {
        json_out(["error" => "Rule violation: Minimum weight for '{$service['name']}' is {$service['min_kg']} kg."], 400);
    }

    $billableWeight = max($weightKg, (float)$service['min_kg']);
    $totalAmount = round($billableWeight * (float)$service['price_per_kg'], 2);
    $claimCode = "LBT-" . random_int(10000, 99999);

    $pdo->beginTransaction();
    try {
        $insert = $pdo->prepare("
            INSERT INTO orders (claim_code, customer_name, customer_phone, service_id, weight_kg, total_amount, status, payment_status, user_id, customer_id)
            VALUES (:claim_code, :customer_name, :customer_phone, :service_id, :weight_kg, :total_amount, 'received', :payment_status, :user_id, :customer_id)
        ");
        $insert->execute([
            ":claim_code" => $claimCode,
            ":customer_name" => $customerName,
            ":customer_phone" => $customerPhone,
            ":service_id" => $serviceId,
            ":weight_kg" => $weightKg,
            ":total_amount" => $totalAmount,
            ":payment_status" => $paymentStatus,
            ":user_id" => $user['id'],
            ":customer_id" => $customerId > 0 ? $customerId : null
        ]);

        $orderId = (int)$pdo->lastInsertId();
        log_status_change($pdo, $orderId, null, 'received', (int)$user['id'], "Order created");
        $pdo->commit();

        json_out([
            "message" => "Order created",
            "id" => $orderId,
            "claim_code" => $claimCode,
            "total_amount" => $totalAmount
        ], 201);
    } catch (Throwable $e) {
        $pdo->rollBack();
        json_out(["error" => "Failed to create order", "details" => $e->getMessage()], 500);
    }
}

if ($method === 'PUT') {
    $user = require_role('admin', 'staff');
    $input = json_in();

    $id = (int)($input['id'] ?? 0);
    if ($id <= 0) {
        json_out(["error" => "Valid order id is required"], 400);
    }

    $stmt = $pdo->prepare("SELECT * FROM orders WHERE order_id = :id");
    $stmt->execute([":id" => $id]);
    $order = $stmt->fetch();
    if (!$order) {
        json_out(["error" => "Order not found"], 404);
    }

    $nextStatus = $input['status'] ?? $order['status'];
    $nextPaymentStatus = $input['payment_status'] ?? $order['payment_status'];
    $remarks = trim($input['remarks'] ?? '');

    $allowedStatuses = ['received', 'washing', 'drying', 'folding', 'ready', 'claimed', 'cancelled'];
    if (!in_array($nextStatus, $allowedStatuses, true) || !in_array($nextPaymentStatus, ['unpaid', 'paid'], true)) {
        json_out(["error" => "Invalid status or payment_status"], 400);
    }

    $ruleError = validate_order_transition($order, $nextStatus, $nextPaymentStatus);
    if ($ruleError !== null) {
        json_out(["error" => $ruleError], 400);
    }

    $claimedAt = ($nextStatus === 'claimed') ? date('Y-m-d H:i:s') : $order['claimed_at'];

    $pdo->beginTransaction();
    try {
        $update = $pdo->prepare("
            UPDATE orders
            SET status = :status, payment_status = :payment_status, claimed_at = :claimed_at
            WHERE order_id = :id
        ");
        $update->execute([
            ":status" => $nextStatus,
            ":payment_status" => $nextPaymentStatus,
            ":claimed_at" => $claimedAt,
            ":id" => $id
        ]);

        if ($nextStatus !== $order['status']) {
            log_status_change(
                $pdo,
                $id,
                $order['status'],
                $nextStatus,
                (int)$user['id'],
                $remarks !== '' ? $remarks : "Updated via API"
            );
        }

        $pdo->commit();
        json_out([
            "message" => "Order updated",
            "id" => $id,
            "status" => $nextStatus,
            "payment_status" => $nextPaymentStatus
        ]);
    } catch (Throwable $e) {
        $pdo->rollBack();
        json_out(["error" => "Failed to update order", "details" => $e->getMessage()], 500);
    }
}

if ($method === 'DELETE') {
    require_role('admin');
    $id = (int)($_GET['id'] ?? 0);
    if ($id <= 0) {
        json_out(["error" => "Valid order id is required"], 400);
    }

    $stmt = $pdo->prepare("SELECT order_id FROM orders WHERE order_id = :id");
    $stmt->execute([":id" => $id]);
    if (!$stmt->fetch()) {
        json_out(["error" => "Order not found"], 404);
    }

    $pdo->beginTransaction();
    try {
        $pdo->prepare("DELETE FROM status_logs WHERE order_id = :id")->execute([":id" => $id]);
        $pdo->prepare("DELETE FROM orders WHERE order_id = :id")->execute([":id" => $id]);
        $pdo->commit();
        json_out(["message" => "Order deleted", "id" => $id]);
    } catch (Throwable $e) {
        $pdo->rollBack();
        json_out(["error" => "Failed to delete order", "details" => $e->getMessage()], 500);
    }
}