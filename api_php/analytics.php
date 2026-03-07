<?php
require_once 'config.php';

$user = requireRole('admin');
$db = getDB();
$method = $_SERVER['REQUEST_METHOD'];

function getAnalytics(PDO $db): array
{
    $stats = [];
    // Ticket counts by status
    $stmt = $db->query("SELECT status, COUNT(*) as cnt FROM tickets GROUP BY status");
    $byStatus = [];
    foreach ($stmt->fetchAll() as $row)
        $byStatus[$row['status']] = (int)$row['cnt'];
    $stats['tickets'] = [
        'total' => array_sum($byStatus),
        'open' => $byStatus['open'] ?? 0,
        'pending' => $byStatus['pending'] ?? 0,
        'resolved' => $byStatus['resolved'] ?? 0,
        'closed' => $byStatus['closed'] ?? 0,
    ];

    // Tickets by priority
    $stmt = $db->query("SELECT priority, COUNT(*) as cnt FROM tickets GROUP BY priority");
    $byPriority = [];
    foreach ($stmt->fetchAll() as $row)
        $byPriority[$row['priority']] = (int)$row['cnt'];
    $stats['by_priority'] = $byPriority;

    // Active agents
    $stmt = $db->query("SELECT COUNT(*) as cnt FROM users WHERE role = 'agent' AND is_active = 1");
    $stats['active_agents'] = (int)$stmt->fetch()['cnt'];

    // Total customers
    $stmt = $db->query("SELECT COUNT(*) as cnt FROM users WHERE role = 'customer' AND is_active = 1");
    $stats['total_customers'] = (int)$stmt->fetch()['cnt'];

    // Average resolution time (hours)
    $stmt = $db->query("SELECT AVG(TIMESTAMPDIFF(HOUR, created_at, resolved_at)) as avg_hours FROM tickets WHERE resolved_at IS NOT NULL");
    $stats['avg_resolution_hours'] = round($stmt->fetch()['avg_hours'] ?? 0, 1);

    // Tickets created in last 7 days
    $stmt = $db->query("SELECT DATE(created_at) as d, COUNT(*) as cnt FROM tickets WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) GROUP BY DATE(created_at) ORDER BY d ASC");
    $stats['last_7_days'] = $stmt->fetchAll();

    // Top agents by resolved tickets
    $stmt = $db->query("SELECT u.name, COUNT(t.id) as solved FROM users u JOIN tickets t ON u.id = t.assigned_to WHERE u.role='agent' AND t.status='resolved' GROUP BY u.id ORDER BY solved DESC LIMIT 5");
    $stats['top_agents'] = $stmt->fetchAll();

    // Recent tickets
    $stmt = $db->query("SELECT t.id, t.ticket_number, t.subject, t.status, t.priority, t.created_at, u.name as customer_name FROM tickets t JOIN users u ON t.customer_id = u.id ORDER BY t.created_at DESC LIMIT 10");
    $stats['recent_tickets'] = $stmt->fetchAll();

    return $stats;
}

jsonSuccess(getAnalytics($db));
