<?php
require_once 'config.php';

$user = requireAuth();
$input = getInput();

$subject = sanitize($input['subject'] ?? '');
$description = sanitize($input['description'] ?? '');
$priority = $input['priority'] ?? 'medium';
$category = sanitize($input['category'] ?? 'General');

if (empty($subject) || empty($description)) {
    jsonError('Subject and description are required.');
}

if (!in_array($priority, ['low', 'medium', 'high', 'urgent'])) {
    $priority = 'medium';
}

$customerId = $user['role'] === 'customer' ? $user['id'] : (int)($input['customer_id'] ?? $user['id']);

$db = getDB();
$ticketNumber = generateTicketNumber();

$stmt = $db->prepare("
    INSERT INTO tickets (ticket_number, customer_id, subject, description, priority, status, category)
    VALUES (?, ?, ?, ?, ?, 'open', ?)
");
$stmt->execute([$ticketNumber, $customerId, $subject, $description, $priority, $category]);
$ticketId = $db->lastInsertId();

// Create first message
$stmt = $db->prepare("INSERT INTO messages (ticket_id, sender_id, message, message_type) VALUES (?, ?, ?, 'reply')");
$stmt->execute([$ticketId, $user['id'], $description]);

logActivity($ticketId, $user['id'], 'Ticket created', null, 'open');

// Auto-assign to least loaded agent
$stmt = $db->query("
    SELECT u.id, COUNT(t.id) as ticket_count
    FROM users u
    LEFT JOIN tickets t ON u.id = t.assigned_to AND t.status NOT IN ('resolved','closed')
    WHERE u.role = 'agent' AND u.is_active = 1
    GROUP BY u.id
    ORDER BY ticket_count ASC
    LIMIT 1
");
$agent = $stmt->fetch();
if ($agent) {
    $db->prepare("UPDATE tickets SET assigned_to = ? WHERE id = ?")->execute([$agent['id'], $ticketId]);
    logActivity($ticketId, null, 'Auto-assigned to agent', null, (string)$agent['id']);
    createNotification($agent['id'], $ticketId, 'new_ticket', 'New ticket assigned', "Ticket {$ticketNumber}: {$subject}");
}

// Notify customer
createNotification($customerId, $ticketId, 'ticket_created', 'Ticket created', "Ticket {$ticketNumber} has been created and is being reviewed.");

jsonSuccess([
    'ticket_id' => $ticketId,
    'ticket_number' => $ticketNumber,
], 'Ticket created successfully', 201);
