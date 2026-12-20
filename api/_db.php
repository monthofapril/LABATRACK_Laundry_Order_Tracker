<?php
// Never print PHP warnings into the JSON answers
ini_set("display_errors", "0");

require_once __DIR__ . "/_session.php";

header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        // Online: Vercel Environment Variables. On your laptop: the XAMPP defaults.
        $host = getenv("DB_HOST") ?: "127.0.0.1";
        $port = getenv("DB_PORT") ?: "3306";
        $dbName = getenv("DB_NAME") ?: "april_labatrack_db";
        $username = getenv("DB_USER") ?: "root";
        $password = getenv("DB_PASS") ?: "";

        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ];

        // Online databases require an encrypted connection
        if (getenv("DB_HOST")) {
            $caFiles = ["/etc/pki/tls/certs/ca-bundle.crt", "/etc/ssl/certs/ca-certificates.crt"];
            foreach ($caFiles as $ca) {
                if (is_file($ca)) {
                    // PHP 8.5 renamed this constant
                    $sslCaAttr = defined("Pdo\\Mysql::ATTR_SSL_CA") ? constant("Pdo\\Mysql::ATTR_SSL_CA") : PDO::MYSQL_ATTR_SSL_CA;
                    $options[$sslCaAttr] = $ca;
                    break;
                }
            }
        }

        $dsn = "mysql:host={$host};port={$port};dbname={$dbName};charset=utf8mb4";
        try {
            $pdo = new PDO($dsn, $username, $password, $options);
        } catch (PDOException $e) {
            error_log($e->getMessage()); // shown in the server logs only
            json_out(["error" => "Database connection failed", "details" => $e->getMessage()], 500); // TEMPORARY: remove "details" once it works
        }
    }
    return $pdo;
}

function json_in(): array {
    $raw = file_get_contents("php://input");
    if (!$raw) {
        return [];
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function json_out($data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data, JSON_PRETTY_PRINT);
    exit;
}

// Start the session last, because it needs db() above
if (session_status() === PHP_SESSION_NONE) {
    session_set_save_handler(new DbSessionHandler(), true);
    session_set_cookie_params([
        "httponly" => true,
        "samesite" => "Lax",
        "secure" => (bool) getenv("VERCEL"),
    ]);
    ini_set("session.use_strict_mode", "1");
    session_start();
}