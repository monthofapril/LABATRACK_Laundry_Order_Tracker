<?php
require_once __DIR__ . "/_auth.php";

$method = $_SERVER['REQUEST_METHOD'];
$pdo = db();

if ($method === 'GET') {
    $stmt = $pdo->query("SELECT service_id AS id, name, price_per_kg, min_kg, status, created_at FROM services ORDER BY service_id ASC");
    json_out(["services" => $stmt->fetchAll()]);
}

if ($method === 'POST') {
    require_role('admin');
    $input = json_in();

    $name = trim($input['name'] ?? '');
    $price = (float)($input['price_per_kg'] ?? 0);
    $minKg = (float)($input['min_kg'] ?? 1);
    $status = $input['status'] ?? 'active';

    if ($name === '' || $price <= 0 || $minKg <= 0) {
        json_out(["error" => "Valid name, price_per_kg (> 0), and min_kg (> 0) are required"], 400);
    }
    if (!in_array($status, ['active', 'inactive'], true)) {
        json_out(["error" => "Invalid status"], 400);
    }

    $stmt = $pdo->prepare("
        INSERT INTO services (name, price_per_kg, min_kg, status)
        VALUES (:name, :price_per_kg, :min_kg, :status)
    ");
    $stmt->execute([
        ":name" => $name,
        ":price_per_kg" => $price,
        ":min_kg" => $minKg,
        ":status" => $status
    ]);

    json_out(["message" => "Service created", "id" => (int)$pdo->lastInsertId()], 201);
}

if ($method === 'PUT') {
    require_role('admin');
    $input = json_in();
    $id = (int)($input['id'] ?? 0);

    if ($id <= 0) {
        json_out(["error" => "Valid service id is required"], 400);
    }

    $stmt = $pdo->prepare("SELECT * FROM services WHERE service_id = :id");
    $stmt->execute([":id" => $id]);
    $existing = $stmt->fetch();
    if (!$existing) {
        json_out(["error" => "Service not found"], 404);
    }

    $name = trim($input['name'] ?? $existing['name']);
    $price = isset($input['price_per_kg']) ? (float)$input['price_per_kg'] : (float)$existing['price_per_kg'];
    $minKg = isset($input['min_kg']) ? (float)$input['min_kg'] : (float)$existing['min_kg'];
    $status = $input['status'] ?? $existing['status'];

    if ($price <= 0 || $minKg <= 0 || !in_array($status, ['active', 'inactive'], true)) {
        json_out(["error" => "Invalid service values"], 400);
    }

    $update = $pdo->prepare("
        UPDATE services
        SET name = :name, price_per_kg = :price_per_kg, min_kg = :min_kg, status = :status
        WHERE service_id = :id
    ");
    $update->execute([
        ":name" => $name,
        ":price_per_kg" => $price,
        ":min_kg" => $minKg,
        ":status" => $status,
        ":id" => $id
    ]);

    json_out(["message" => "Service updated", "id" => $id]);
}

json_out(["error" => "Method not allowed"], 405);