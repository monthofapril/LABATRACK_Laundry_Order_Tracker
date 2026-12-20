<?php
require_once __DIR__ . "/_auth.php";

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    json_out(["error" => "Method not allowed"], 405);
}

// Staff and admin pick which customer account owns an order
require_role('admin', 'staff');

$stmt = db()->query("SELECT user_id AS id, username, full_name FROM users WHERE role NOT IN ('admin', 'staff') ORDER BY full_name");
json_out(["accounts" => $stmt->fetchAll()]);
