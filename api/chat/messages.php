<?php
/**
 * GET /api/chat/messages.php?chat_id=X&since_id=Y
 * Poll for new messages. Also returns typing/status info.
 */
require_once dirname(__DIR__) . '/config.php';
$user = requireAuth();

$chatId = (int)($_GET['chat_id'] ?? 0);
$sinceId = (int)($_GET['since_id'] ?? 0);

if (!$chatId)
    jsonError('chat_id is required.');

$db = getDB();

// Verify access
$chatStmt = $db->prepare("
    SELECT lc.*, 
           cu.name as customer_name,
           au.name as agent_name
    FROM live_chats lc
    JOIN users cu ON lc.customer_id = cu.id
    LEFT JOIN users au ON lc.agent_id = au.id
    WHERE lc.id = ?
");
$chatStmt->execute([$chatId]);
$chat = $chatStmt->fetch();

if (!$chat)
    jsonError('Chat not found.', 404);

// Access control
if ($user['role'] === 'customer' && $chat['customer_id'] != $user['id'])
    jsonError('Forbidden.', 403);
if (in_array($user['role'], ['agent', 'admin']) && $chat['agent_id'] && $chat['agent_id'] != $user['id']
&& $user['role'] !== 'admin')
    jsonError('Forbidden.', 403);

// Update last seen + ping agent status
if (in_array($user['role'], ['agent', 'admin'])) {
    $db->prepare("UPDATE live_chats SET agent_last_seen=NOW() WHERE id=?")->execute([$chatId]);
    $db->prepare("INSERT INTO agent_status (user_id, is_online, last_ping) VALUES (?,1,NOW())
                  ON DUPLICATE KEY UPDATE is_online=1, last_ping=NOW()")->execute([$user['id']]);
}
else {
    $db->prepare("UPDATE live_chats SET customer_last_seen=NOW() WHERE id=?")->execute([$chatId]);
}

// Fetch new messages
$msgStmt = $db->prepare("
    SELECT m.*, u.name as sender_name, u.avatar as sender_avatar
    FROM live_chat_messages m
    JOIN users u ON m.sender_id = u.id
    WHERE m.chat_id = ? AND m.id > ?
    ORDER BY m.id ASC
    LIMIT 50
");
$msgStmt->execute([$chatId, $sinceId]);
$messages = $msgStmt->fetchAll();

// Mark messages from other side as read
$senderRole = in_array($user['role'], ['agent', 'admin']) ? 'agent' : 'customer';
$otherRole = $senderRole === 'agent' ? 'customer' : 'agent';
$db->prepare("UPDATE live_chat_messages SET is_read=1 WHERE chat_id=? AND sender_role=? AND is_read=0")
    ->execute([$chatId, $otherRole]);

// Count unread from other side
$unreadStmt = $db->prepare("SELECT COUNT(*) FROM live_chat_messages WHERE chat_id=? AND sender_role=? AND is_read=0");
$unreadStmt->execute([$chatId, $otherRole]);
$unread = (int)$unreadStmt->fetchColumn();

// Reload fresh typing / status
$freshChat = $db->prepare("SELECT status, customer_typing, agent_typing, agent_id FROM live_chats WHERE id=?");
$freshChat->execute([$chatId]);
$freshChat = $freshChat->fetch();

jsonSuccess([
    'chat' => [
        'id' => $chatId,
        'status' => $freshChat['status'],
        'customer_name' => $chat['customer_name'],
        'agent_name' => $chat['agent_name'] ?? null,
        'agent_id' => $freshChat['agent_id'],
        'customer_typing' => (bool)$freshChat['customer_typing'],
        'agent_typing' => (bool)$freshChat['agent_typing'],
    ],
    'messages' => $messages,
    'unread' => $unread,
]);
