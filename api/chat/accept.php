<?php
/**
 * POST /api/chat/accept.php
 * Agent accepts a waiting chat from the queue.
 */
require_once dirname(__DIR__) . '/config.php';
$user = requireRole('agent', 'admin');

if ($_SERVER['REQUEST_METHOD'] !== 'POST')
    jsonError('Method not allowed.', 405);

$input = getInput();
$chatId = (int)($input['chat_id'] ?? 0);
if (!$chatId)
    jsonError('chat_id required.');

$db = getDB();

$stmt = $db->prepare("SELECT * FROM live_chats WHERE id = ? AND status = 'waiting'");
$stmt->execute([$chatId]);
$chat = $stmt->fetch();

if (!$chat)
    jsonError('Chat not found or already accepted.', 404);

// Claim the chat
$db->prepare("UPDATE live_chats SET agent_id=?, status='active' WHERE id=? AND status='waiting'")
    ->execute([$user['id'], $chatId]);

if ($db->query("SELECT ROW_COUNT()")->fetchColumn() == 0) {
    jsonError('Chat was just accepted by another agent.');
}

// System message
$db->prepare("INSERT INTO live_chat_messages (chat_id, sender_id, sender_role, message) VALUES (?,?,'system',?)")
    ->execute([$chatId, $user['id'], "{$user['name']} joined the chat. How can I help you today?"]);

// Notify customer
createNotification($chat['customer_id'], null, 'chat', 'Agent Joined', "{$user['name']} has joined your chat.");

jsonSuccess(['chat_id' => $chatId, 'agent_name' => $user['name']], 'Chat accepted.');
