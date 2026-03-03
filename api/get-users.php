<?php
require_once 'config.php';

$user = requireRole('admin', 'agent');
$db = getDB();

$role = $_GET['role'] ?? '';
$search = $_GET['search'] ?? '';
$page = max(1, (int)($_GET['page'] ?? 1));
$limit = min(100, (int)($_GET['limit'] ?? 50));
$offset = ($page - 1) * $limit;

$where = ['u.is_active = 1'];
$params = [];

if ($role && in_array($role, ['admin', 'agent', 'customer'])) {
    $where[] = 'u.role = ?';
    $params[] = $role;
}

if ($search) {
    $where[] = '(u.name LIKE ? OR u.email LIKE ?)';
    $params[] = "%{$search}%";
    $params[] = "%{$search}%";
}

$whereClause = implode(' AND ', $where);
$countStmt = $db->prepare("SELECT COUNT(*) as total FROM users u WHERE {$whereClause}");
$countStmt->execute($params);
$total = $countStmt->fetch()['total'];

$params[] = $limit;
$params[] = $offset;

$stmt = $db->prepare("
    SELECT u.id, u.name, u.email, u.role, u.phone, u.department, u.created_at, u.last_login,
        (SELECT COUNT(*) FROM tickets t WHERE (t.customer_id = u.id OR t.assigned_to = u.id) AND t.status NOT IN ('closed')) as active_tickets
    FROM users u
    WHERE {$whereClause}
    ORDER BY u.created_at DESC
    LIMIT ? OFFSET ?
");
$stmt->execute($params);

jsonSuccess([
    'users' => $stmt->fetchAll(),
    'total' => (int)$total,
    'page' => $page,
    'limit' => $limit,
]);
