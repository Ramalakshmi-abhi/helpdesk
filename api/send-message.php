<?php
require_once 'config.php';

$user = requireAuth();
$input = getInput();
$ticketId = (int)($input['ticket_id'] ?? 0);
$message = trim($input['message'] ?? '');
$isInternal = !empty($input['is_internal']) && in_array($user['role'], ['admin', 'agent']);

if (!$ticketId || empty($message)) {
    jsonError('Ticket ID and message are required.');
}

$db = getDB();

// Get ticket for access check
$stmt = $db->prepare("SELECT t.*, u.name as customer_name, u.id as cid FROM tickets t JOIN users u ON t.customer_id = u.id WHERE t.id = ?");
$stmt->execute([$ticketId]);
$ticket = $stmt->fetch();

if (!$ticket)
    jsonError('Ticket not found.', 404);
if ($user['role'] === 'customer' && $ticket['customer_id'] != $user['id'])
    jsonError('Access denied.', 403);
if ($user['role'] === 'agent' && $ticket['assigned_to'] != $user['id'])
    jsonError('Access denied.', 403);

// Insert message
$msgStmt = $db->prepare("INSERT INTO messages (ticket_id, sender_id, message, message_type, is_internal) VALUES (?, ?, ?, 'reply', ?)");
$msgStmt->execute([$ticketId, $user['id'], sanitize($message), $isInternal ? 1 : 0]);
$msgId = $db->lastInsertId();

// Update ticket timestamp and status
$newStatus = $ticket['status'];
if ($user['role'] === 'customer' && $ticket['status'] === 'pending') {
    $newStatus = 'open'; // Customer replied, re-open
}
if (in_array($user['role'], ['agent', 'admin']) && $ticket['status'] === 'open' && !$isInternal) {
    $newStatus = 'pending';
    // Set first response time if not set
    if (!$ticket['first_response_at']) {
        $db->prepare("UPDATE tickets SET first_response_at = NOW() WHERE id = ?")->execute([$ticketId]);
    }
}

$db->prepare("UPDATE tickets SET status = ?, updated_at = NOW() WHERE id = ?")->execute([$newStatus, $ticketId]);

if (!$isInternal) {
    // Notify customer if agent/admin replied
    if (in_array($user['role'], ['admin', 'agent'])) {
        createNotification($ticket['customer_id'], $ticketId, 'reply', 'New reply on your ticket', "{$user['name']} replied to ticket {$ticket['ticket_number']}");
    }
    // Notify agent if customer replied
    if ($user['role'] === 'customer' && $ticket['assigned_to']) {
        createNotification($ticket['assigned_to'], $ticketId, 'customer_reply', 'Customer replied', "{$ticket['customer_name']} replied to ticket {$ticket['ticket_number']}");
    }
}

logActivity($ticketId, $user['id'], $isInternal ? 'Internal note added' : 'Reply sent');

// Return the new message
$newMsg = $db->prepare("SELECT m.*, u.name as sender_name, u.role as sender_role FROM messages m JOIN users u ON m.sender_id = u.id WHERE m.id = ?");
$newMsg->execute([$msgId]);

jsonSuccess(['message' => $newMsg->fetch()], 'Message sent');
