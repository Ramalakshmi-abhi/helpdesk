<?php
/**
 * POST /api/chat/typing.php
 * Set typing indicator. Body: { chat_id, typing: true|false }
 */
require_once dirname(__DIR__) . '/config.php';
$user = requireAuth();

$input = getInput();
$chatId = (int)($input['chat_id'] ?? 0);
$typing = (bool)($input['typing'] ?? false);
if (!$chatId)
    jsonError('chat_id required.');

$db = getDB();
$col = in_array($user['role'], ['agent', 'admin']) ? 'agent_typing' : 'customer_typing';

// Only update if user has access
$check = $db->prepare("SELECT id FROM live_chats WHERE id=? AND status='active' AND (customer_id=? OR agent_id=?)");
$check->execute([$chatId, $user['id'], $user['id']]);
if (!$check->fetch())
    jsonError('Forbidden or chat inactive.', 403);

$db->prepare("UPDATE live_chats SET {$col}=? WHERE id=?")->execute([$typing ? 1 : 0, $chatId]);

// Also update last_ping for agents
if (in_array($user['role'], ['agent', 'admin'])) {
    $db->prepare("INSERT INTO agent_status (user_id, is_online, last_ping) VALUES (?,1,NOW())
                  ON DUPLICATE KEY UPDATE is_online=1, last_ping=NOW()")->execute([$user['id']]);
}

jsonSuccess(null, 'Typing status updated.');
