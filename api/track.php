<?php
require __DIR__ . '/_db.php';   // no _auth.php: this endpoint is public

$code = strtoupper(trim($_GET['code'] ?? ''));

// Same 404 for a malformed code and a missing one
if (!preg_match('/^[A-Z0-9-]{4,20}$/', $code)) {
    json_out(['error' => 'Order not found'], 404);
}

// Only what a customer needs: no name, phone or amount
$stmt = db()->prepare('SELECT status, created_at FROM orders WHERE claim_code = ?');
$stmt->execute([$code]);
$order = $stmt->fetch();

if (!$order) {
    json_out(['error' => 'Order not found'], 404);
}

json_out(['order' => $order]);