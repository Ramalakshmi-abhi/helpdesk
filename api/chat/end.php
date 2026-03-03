<?php
/**
 * POST /api/chat/end.php  — End a chat session
 * POST /api/chat/end.php  with rating/rating_comment — Rate the chat
 */
require_once dirname(__DIR__) . '/config.php';
$user = requireAuth();

$input = getInput();
$chatId = (int)($input['chat_id'] ?? 0);
$rating = isset($input['rating']) ? (int)$input['rating'] : null;
$comment = sanitize($input['rating_comment'] ?? '');
if (!$chatId)
    jsonError('chat_id required.');

$db = getDB();

$stmt = $db->prepare("SELECT * FROM live_chats WHERE id=?");
$stmt->execute([$chatId]);
$chat = $stmt->fetch();
if (!$chat)
    jsonError('Chat not found.', 404);

// Access: customer can end their own, agent/admin can end their assigned chat
if ($user['role'] === 'customer' && $chat['customer_id'] != $user['id'])
    jsonError('Forbidden.', 403);
if (in_array($user['role'], ['agent', 'admin']) && $chat['agent_id'] != $user['id'] && $user['role'] !== 'admin')
    jsonError('Forbidden.', 403);

// System goodbye message
$db->prepare("INSERT INTO live_chat_messages (chat_id, sender_id, sender_role, message) VALUES (?,?,'system',?)")
    ->execute([$chatId, $user['id'], "Chat ended by {$user['name']}."]);

// Update record
$db->prepare("UPDATE live_chats SET status='ended', ended_at=NOW(), rating=?, rating_comment=? WHERE id=?")
    ->execute([$rating, $comment ?: null, $chatId]);

// Optionally convert to ticket
if (isset($input['convert_to_ticket']) && $input['convert_to_ticket']) {
    // Gather chat transcript
    $msgs = $db->prepare("SELECT m.message, m.sender_role, u.name FROM live_chat_messages m JOIN users u ON m.sender_id=u.id WHERE m.chat_id=? ORDER BY m.id ASC");
    $msgs->execute([$chatId]);
    $transcript = implode("\n", array_map(fn($m) => "[{$m['sender_role']}] {$m['name']}: {$m['message']}", $msgs->fetchAll()));

    $subject = 'Chat Transcript: ' . $chat['subject'];
    // Create ticket for customer
    $tNum = generateTicketNumber();
    $tStmt = $db->prepare("INSERT INTO tickets (ticket_number, customer_id, assigned_to, subject, description, priority, status, category) VALUES (?,?,?,'$subject',?,'medium','open','General')");
    $tStmt->execute([$tNum, $chat['customer_id'], $chat['agent_id'], $transcript]);
    $ticketId = (int)$db->lastInsertId();
    $db->prepare("UPDATE live_chats SET ticket_id=? WHERE id=?")->execute([$ticketId, $chatId]);
    jsonSuccess(['ticket_number' => $tNum, 'ticket_id' => $ticketId], 'Chat ended and converted to ticket #' . $tNum);
}

jsonSuccess(null, 'Chat ended.');
