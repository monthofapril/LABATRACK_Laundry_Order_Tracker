<?php
require_once __DIR__ . "/_db.php";

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    json_out(["error" => "Method not allowed"], 405);
}

$pdo = db();
$stmt = $pdo->query("SELECT 1 AS ok");
$row = $stmt->fetch();

json_out([
    "status" => "ok",
    "system" => "LabaTrack API",
    "db_check" => (int)($row['ok'] ?? 0) === 1
]);