<?php
require_once 'config.php';

$user = requireRole('admin', 'agent');
$input = getInput();
$ticketId = (int)($input['ticket_id'] ?? 0);
$agentId = (int)($input['agent_id'] ?? 0);

if (!$ticketId || !$agentId)
    jsonError('Ticket ID and Agent ID are required.');

$db = getDB();

// Verify agent exists
$stmt = $db->prepare("SELECT id, name FROM users WHERE id = ? AND role IN ('agent','admin') AND is_active = 1");
$stmt->execute([$agentId]);
$agent = $stmt->fetch();
if (!$agent)
    jsonError('Agent not found.');

// Get current ticket
$stmt = $db->prepare("SELECT * FROM tickets WHERE id = ?");
$stmt->execute([$ticketId]);
$ticket = $stmt->fetch();
if (!$ticket)
    jsonError('Ticket not found.', 404);

$oldAgent = $ticket['assigned_to'];
$db->prepare("UPDATE tickets SET assigned_to = ?, updated_at = NOW() WHERE id = ?")->execute([$agentId, $ticketId]);

logActivity($ticketId, $user['id'], 'Ticket assigned', (string)$oldAgent, (string)$agentId);
createNotification($agentId, $ticketId, 'assigned', 'Ticket assigned to you', "Ticket {$ticket['ticket_number']}: {$ticket['subject']} has been assigned to you.");

jsonSuccess(['agent_id' => $agentId, 'agent_name' => $agent['name']], 'Ticket assigned successfully');
