<?php
require_once __DIR__ . "/_db.php";

function current_user(): ?array {
    return $_SESSION['user'] ?? null;
}

function require_login(): array {
    $user = current_user();
    if (!$user) {
        json_out(["error" => "Unauthorized. Please log in first."], 401);
    }
    return $user;
}

function require_role(string ...$roles): array {
    $user = require_login();
    if (!in_array($user['role'] ?? '', $roles, true)) {
        json_out(["error" => "Forbidden. Insufficient permissions."], 403);
    }
    return $user;
}