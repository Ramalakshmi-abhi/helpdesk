<?php
require_once 'config.php';

$user = requireAuth();
$input = getInput();
$ticketId = (int)($input['ticket_id'] ?? 0);
$status = $input['status'] ?? '';
$priority = $input['priority'] ?? '';

if (!$ticketId)
    jsonError('Ticket ID is required.');

$allowed_statuses = ['open', 'pending', 'resolved', 'closed'];
$allowed_priorities = ['low', 'medium', 'high', 'urgent'];

$db = getDB();
$stmt = $db->prepare("SELECT * FROM tickets WHERE id = ?");
$stmt->execute([$ticketId]);
$ticket = $stmt->fetch();
if (!$ticket)
    jsonError('Ticket not found.', 404);

// Access control
if ($user['role'] === 'customer' && $ticket['customer_id'] != $user['id'])
    jsonError('Access denied.', 403);
if ($user['role'] === 'agent' && $ticket['assigned_to'] != $user['id'])
    jsonError('Access denied.', 403);

// Customers can only close their own tickets
if ($user['role'] === 'customer' && $status && $status !== 'closed')
    jsonError('Customers can only close tickets.', 403);

$updates = [];
$params = [];

if ($status && in_array($status, $allowed_statuses)) {
    $updates[] = 'status = ?';
    $params[] = $status;

    if ($status === 'resolved' && !$ticket['resolved_at']) {
        $updates[] = 'resolved_at = NOW()';
    }

    logActivity($ticketId, $user['id'], 'Status changed', $ticket['status'], $status);

    // Notify customer on status change
    if (in_array($user['role'], ['admin', 'agent'])) {
        $statusMsg = ['resolved' => 'Your ticket has been resolved!', 'closed' => 'Your ticket has been closed.', 'pending' => 'An agent is now working on your ticket.'];
        $notifMsg = $statusMsg[$status] ?? "Ticket status updated to {$status}.";
        createNotification($ticket['customer_id'], $ticketId, 'status_change', 'Ticket status updated', $notifMsg . " (Ticket: {$ticket['ticket_number']})");
    }
}

if ($priority && in_array($priority, $allowed_priorities) && in_array($user['role'], ['admin', 'agent'])) {
    $updates[] = 'priority = ?';
    $params[] = $priority;
    logActivity($ticketId, $user['id'], 'Priority changed', $ticket['priority'], $priority);
}

if (empty($updates))
    jsonError('No valid updates provided.');

$updates[] = 'updated_at = NOW()';
$params[] = $ticketId;

$db->prepare("UPDATE tickets SET " . implode(', ', $updates) . " WHERE id = ?")->execute($params);

jsonSuccess(['ticket_id' => $ticketId, 'status' => $status, 'priority' => $priority], 'Ticket updated successfully');
