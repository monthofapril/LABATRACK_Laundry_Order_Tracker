<?php
require_once __DIR__ . "/_auth.php";

$method = $_SERVER['REQUEST_METHOD'];

function destroy_user_session(): void {
    $_SESSION = [];
    if (ini_get("session.use_cookies")) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            time() - 42000,
            $params["path"],
            $params["domain"],
            $params["secure"],
            $params["httponly"]
        );
    }
    session_destroy();
}

if ($method === 'GET') {
    $user = require_login();
    json_out(["user" => $user]);
}

if ($method === 'DELETE') {
    destroy_user_session();
    json_out(["message" => "Logged out successfully"]);
}

if ($method === 'POST') {
    $input = json_in();
    $action = $input['action'] ?? 'login';

    if ($action === 'logout') {
        destroy_user_session();
        json_out(["message" => "Logged out successfully"]);
    }

    $username = trim($input['username'] ?? '');
    $password = (string)($input['password'] ?? '');

    if ($username === '' || $password === '') {
        json_out(["error" => "Username and password are required"], 400);
    }

    $pdo = db();
    $stmt = $pdo->prepare("SELECT user_id AS id, username, full_name, password_hash, role FROM users WHERE username = :username LIMIT 1");
    $stmt->execute([":username" => $username]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password_hash'])) {
        json_out(["error" => "Invalid username or password"], 401);
    }

    unset($user['password_hash']);
    $_SESSION['user'] = $user;

    json_out([
        "message" => "Login successful",
        "user" => $user
    ]);
}

json_out(["error" => "Method not allowed"], 405);