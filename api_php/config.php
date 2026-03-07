<?php
// ============================================================
// GenDesk Enterprise Support System - API Configuration
// ============================================================

define('APP_NAME', 'GenDesk Support');
define('APP_VERSION', '2.0.0');
define('APP_URL', 'http://localhost/desk');
define('UPLOAD_DIR', dirname(__DIR__) . '/uploads/');
define('UPLOAD_URL', APP_URL . '/uploads/');
define('MAX_FILE_SIZE', 10 * 1024 * 1024); // 10MB
define('ALLOWED_EXTENSIONS', ['jpg', 'jpeg', 'png', 'gif', 'pdf', 'doc', 'docx', 'txt', 'csv', 'zip']);

// ============================================================
// Database Configuration
// ============================================================
define('DB_HOST', 'localhost');
define('DB_NAME', 'helpdesk_system');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_CHARSET', 'utf8mb4');

// ============================================================
// CORS Headers
// ============================================================
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// ============================================================
// Session Config
// ============================================================
if (session_status() === PHP_SESSION_NONE) {
    ini_set('session.cookie_httponly', 1);
    ini_set('session.use_strict_mode', 1);
    session_start();
}

// ============================================================
// Database Connection (Singleton PDO)
// ============================================================
function getDB(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        try {
            $dsn = "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=" . DB_CHARSET;
            $options = [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ];
            $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
        }
        catch (PDOException $e) {
            jsonError('Database connection failed: ' . $e->getMessage(), 500);
        }
    }
    return $pdo;
}

// ============================================================
// Helper Functions
// ============================================================
function jsonResponse(array $data, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    exit();
}

function jsonError(string $message, int $code = 400): void
{
    jsonResponse(['success' => false, 'error' => $message], $code);
}

function jsonSuccess($data = null, string $message = 'Success'): void
{
    $response = ['success' => true, 'message' => $message];
    if ($data !== null)
        $response['data'] = $data;
    jsonResponse($response);
}

function requireAuth(): array
{
    if (!isset($_SESSION['user_id'])) {
        jsonError('Unauthorized. Please login.', 401);
    }
    return [
        'id' => $_SESSION['user_id'],
        'role' => $_SESSION['role'],
        'name' => $_SESSION['name'],
    ];
}

function requireRole(string...$roles): array
{
    $user = requireAuth();
    if (!in_array($user['role'], $roles)) {
        jsonError('Forbidden. Insufficient permissions.', 403);
    }
    return $user;
}

function sanitize(string $input): string
{
    return htmlspecialchars(strip_tags(trim($input)), ENT_QUOTES, 'UTF-8');
}

function generateTicketNumber(): string
{
    $db = getDB();
    $stmt = $db->query("SELECT COUNT(*) as cnt FROM tickets");
    $count = $stmt->fetch()['cnt'] + 1;
    return 'TKT-' . str_pad($count, 6, '0', STR_PAD_LEFT);
}

function createNotification(int $userId, ?int $ticketId, string $type, string $title, string $message): void
{
    try {
        $db = getDB();
        $stmt = $db->prepare("INSERT INTO notifications (user_id, ticket_id, type, title, message) VALUES (?, ?, ?, ?, ?)");
        $stmt->execute([$userId, $ticketId, $type, $title, $message]);
    }
    catch (Exception $e) {
    // Silent fail - notifications are non-critical
    }
}

function logActivity(int $ticketId, ?int $userId, string $action, ?string $oldVal = null, ?string $newVal = null): void
{
    try {
        $db = getDB();
        $stmt = $db->prepare("INSERT INTO ticket_activity (ticket_id, user_id, action, old_value, new_value) VALUES (?, ?, ?, ?, ?)");
        $stmt->execute([$ticketId, $userId, $action, $oldVal, $newVal]);
    }
    catch (Exception $e) {
    // Silent fail
    }
}

function getInput(): array
{
    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
    if (str_contains($contentType, 'application/json')) {
        $raw = file_get_contents('php://input');
        return json_decode($raw, true) ?? [];
    }
    return array_merge($_GET, $_POST);
}
