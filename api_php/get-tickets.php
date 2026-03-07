<?php
require_once 'config.php';

$user = requireAuth();
$db = getDB();

// Filters
$status = $_GET['status'] ?? '';
$priority = $_GET['priority'] ?? '';
$search = $_GET['search'] ?? '';
$page = max(1, (int)($_GET['page'] ?? 1));
$limit = min(50, (int)($_GET['limit'] ?? 20));
$offset = ($page - 1) * $limit;

$where = ['1=1'];
$params = [];

// Role-based filtering
if ($user['role'] === 'customer') {
    $where[] = 't.customer_id = ?';
    $params[] = $user['id'];
}
elseif ($user['role'] === 'agent') {
    $where[] = 't.assigned_to = ?';
    $params[] = $user['id'];
}
// Admin sees all

if ($status) {
    $where[] = 't.status = ?';
    $params[] = $status;
}
if ($priority) {
    $where[] = 't.priority = ?';
    $params[] = $priority;
}
if ($search) {
    $where[] = '(t.subject LIKE ? OR t.ticket_number LIKE ? OR c.name LIKE ?)';
    $params[] = "%{$search}%";
    $params[] = "%{$search}%";
    $params[] = "%{$search}%";
}

$whereClause = implode(' AND ', $where);

// Count total
$countParams = $params;
$countStmt = $db->prepare("
    SELECT COUNT(*) as total
    FROM tickets t
    JOIN users c ON t.customer_id = c.id
    WHERE {$whereClause}
");
$countStmt->execute($countParams);
$total = $countStmt->fetch()['total'];

// Get tickets
$params[] = $limit;
$params[] = $offset;

$stmt = $db->prepare("
    SELECT
        t.id, t.ticket_number, t.subject, t.priority, t.status, t.category,
        t.created_at, t.updated_at,
        c.id as customer_id, c.name as customer_name, c.email as customer_email,
        a.id as agent_id, a.name as agent_name,
        (SELECT COUNT(*) FROM messages m WHERE m.ticket_id = t.id AND m.is_internal = 0) as message_count,
        (SELECT COUNT(*) FROM attachments att WHERE att.ticket_id = t.id) as attachment_count
    FROM tickets t
    JOIN users c ON t.customer_id = c.id
    LEFT JOIN users a ON t.assigned_to = a.id
    WHERE {$whereClause}
    ORDER BY
        FIELD(t.priority, 'urgent','high','medium','low'),
        FIELD(t.status,'open','pending','resolved','closed'),
        t.updated_at DESC
    LIMIT ? OFFSET ?
");
$stmt->execute($params);
$tickets = $stmt->fetchAll();

jsonSuccess([
    'tickets' => $tickets,
    'total' => (int)$total,
    'page' => $page,
    'limit' => $limit,
    'totalPages' => ceil($total / $limit),
]);
