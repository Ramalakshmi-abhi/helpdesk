<?php
/**
 * POST /api/chat/send.php
 * Send a message in a chat session.
 */
require_once dirname(__DIR__) . '/config.php';
$user = requireAuth();

if ($_SERVER['REQUEST_METHOD'] !== 'POST')
    jsonError('Method not allowed.', 405);

$input = getInput();
$chatId = (int)($input['chat_id'] ?? 0);
$message = trim($input['message'] ?? '');

if (!$chatId || empty($message))
    jsonError('chat_id and message are required.');
if (strlen($message) > 5000)
    jsonError('Message too long (max 5000 chars).');

$db = getDB();

// Verify user has access to this chat
$chat = $db->prepare("SELECT * FROM live_chats WHERE id = ?");
$chat->execute([$chatId]);
$chat = $chat->fetch();

if (!$chat)
    jsonError('Chat not found.', 404);
if ($chat['status'] === 'ended')
    jsonError('This chat has ended.');

// Check access
if ($user['role'] === 'customer' && $chat['customer_id'] != $user['id']) {
    jsonError('Forbidden.', 403);
}
if (in_array($user['role'], ['agent', 'admin']) && $chat['agent_id'] && $chat['agent_id'] != $user['id']) {
    jsonError('This chat is assigned to another agent.', 403);
}

// If agent is sending in a waiting chat, auto-accept
if (in_array($user['role'], ['agent', 'admin']) && $chat['status'] === 'waiting') {
    $db->prepare("UPDATE live_chats SET status='active', agent_id=? WHERE id=?")
        ->execute([$user['id'], $chatId]);
    // System message
    $db->prepare("INSERT INTO live_chat_messages (chat_id, sender_id, sender_role, message) VALUES (?,?,'system',?)")
        ->execute([$chatId, $user['id'], "{$user['name']} joined the chat."]);
}

// Determine sender role for storage
$senderRole = in_array($user['role'], ['agent', 'admin']) ? 'agent' : 'customer';

// Insert message
$stmt = $db->prepare("INSERT INTO live_chat_messages (chat_id, sender_id, sender_role, message) VALUES (?, ?, ?, ?)");
$stmt->execute([$chatId, $user['id'], $senderRole, $message]);
$msgId = (int)$db->lastInsertId();

// Update chat updated_at + clear typing flag
$db->prepare("UPDATE live_chats SET updated_at=NOW(), {$senderRole}_typing=0 WHERE id=?")
    ->execute([$chatId]);

// Mark other side's messages as read
$otherRole = $senderRole === 'agent' ? 'customer' : 'agent';
$db->prepare("UPDATE live_chat_messages SET is_read=1 WHERE chat_id=? AND sender_role=? AND is_read=0")
    ->execute([$chatId, $otherRole]);

jsonSuccess([
    'id' => $msgId,
    'chat_id' => $chatId,
    'sender_id' => $user['id'],
    'sender_name' => $user['name'],
    'sender_role' => $senderRole,
    'message' => $message,
    'created_at' => date('Y-m-d H:i:s'),
], 'Message sent.');
