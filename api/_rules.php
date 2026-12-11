<?php
require_once __DIR__ . "/_db.php";

function validate_order_transition(array $order, string $nextStatus, string $nextPaymentStatus): ?string {
    $currentStatus = $order['status'];

    if ($currentStatus === 'claimed' && $nextStatus !== 'claimed') {
        return "Rule violation: A claimed order cannot be reopened or changed.";
    }

    if ($currentStatus === 'claimed' && $nextStatus === 'claimed') {
        return "Rule violation: Order is already claimed.";
    }

    if ($currentStatus === 'cancelled') {
        return "Rule violation: Cancelled orders cannot be updated.";
    }

    if ($nextStatus === 'claimed') {
        if ($currentStatus !== 'ready') {
            return "Rule violation: Order must be 'ready' before it can be claimed (currently '{$currentStatus}').";
        }
        if ($nextPaymentStatus !== 'paid') {
            return "Rule violation: Order must be 'paid' before it can be claimed.";
        }
    }

    // Optional: enforce sequential wash progression when moving forward
    $flow = ['received', 'washing', 'drying', 'folding', 'ready', 'claimed'];
    if ($nextStatus !== 'cancelled' && in_array($currentStatus, $flow, true) && in_array($nextStatus, $flow, true)) {
        $currIdx = array_search($currentStatus, $flow, true);
        $nextIdx = array_search($nextStatus, $flow, true);
        if ($nextIdx > $currIdx + 1) {
            return "Rule violation: Cannot skip stages from '{$currentStatus}' to '{$nextStatus}'.";
        }
    }

    return null;
}

function log_status_change(PDO $pdo, int $orderId, ?string $oldStatus, string $newStatus, int $userId, ?string $remarks = null): void {
    $stmt = $pdo->prepare("
        INSERT INTO status_logs (order_id, old_status, new_status, changed_by, remarks)
        VALUES (:order_id, :old_status, :new_status, :changed_by, :remarks)
    ");
    $stmt->execute([
        ":order_id" => $orderId,
        ":old_status" => $oldStatus,
        ":new_status" => $newStatus,
        ":changed_by" => $userId,
        ":remarks" => $remarks,
    ]);
}