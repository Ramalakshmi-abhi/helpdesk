<?php
require_once 'config.php';

$user = requireAuth();
$ticketId = (int)($_GET['id'] ?? 0);

if (!$ticketId)
    jsonError('Ticket ID is required.');

$db = getDB();

// Get ticket with access control
$stmt = $db->prepare("
    SELECT
        t.*,
        c.id as customer_id, c.name as customer_name, c.email as customer_email, c.phone as customer_phone, c.created_at as customer_since,
        a.id as agent_id, a.name as agent_name, a.email as agent_email, a.department as agent_department
    FROM tickets t
    JOIN users c ON t.customer_id = c.id
    LEFT JOIN users a ON t.assigned_to = a.id
    WHERE t.id = ?
");
$stmt->execute([$ticketId]);
$ticket = $stmt->fetch();

if (!$ticket)
    jsonError('Ticket not found.', 404);

// Access control
if ($user['role'] === 'customer' && $ticket['customer_id'] != $user['id']) {
    jsonError('Access denied.', 403);
}
if ($user['role'] === 'agent' && $ticket['agent_id'] != $user['id']) {
    jsonError('Access denied.', 403);
}

// Get messages
$showInternal = in_array($user['role'], ['admin', 'agent']);
$internalSQL = $showInternal ? '' : 'AND m.is_internal = 0';
$msgStmt = $db->prepare("
    SELECT m.*, u.name as sender_name, u.role as sender_role, u.avatar as sender_avatar
    FROM messages m
    JOIN users u ON m.sender_id = u.id
    WHERE m.ticket_id = ? {$internalSQL}
    ORDER BY m.created_at ASC
");
$msgStmt->execute([$ticketId]);
$messages = $msgStmt->fetchAll();

// Get attachments
$attStmt = $db->prepare("SELECT a.*, u.name as uploader_name FROM attachments a JOIN users u ON a.uploaded_by = u.id WHERE a.ticket_id = ?");
$attStmt->execute([$ticketId]);
$attachments = $attStmt->fetchAll();

// Get activity log (agents/admins only)
$activity = [];
if ($showInternal) {
    $actStmt = $db->prepare("SELECT ta.*, u.name as user_name FROM ticket_activity ta LEFT JOIN users u ON ta.user_id = u.id WHERE ta.ticket_id = ? ORDER BY ta.created_at ASC");
    $actStmt->execute([$ticketId]);
    $activity = $actStmt->fetchAll();
}

jsonSuccess([
    'ticket' => $ticket,
    'messages' => $messages,
    'attachments' => $attachments,
    'activity' => $activity,
]);
