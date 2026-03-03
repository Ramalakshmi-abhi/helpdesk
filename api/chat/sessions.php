<?php
/**
 * GET  /api/chat/sessions.php         — Agent gets their active chats
 * GET  /api/chat/sessions.php?queue=1 — Get waiting chats (unassigned)
 */
require_once dirname(__DIR__) . '/config.php';
$user = requireRole('agent', 'admin');

$db = getDB();
$queue = isset($_GET['queue']);

if ($queue) {
    // Waiting chats nobody has picked up
    $stmt = $db->prepare("
        SELECT lc.*, u.name as customer_name, u.email as customer_email, u.avatar as customer_avatar,
               (SELECT COUNT(*) FROM live_chat_messages WHERE chat_id=lc.id) as msg_count
        FROM live_chats lc
        JOIN users u ON lc.customer_id = u.id
        WHERE lc.status = 'waiting'
        ORDER BY lc.created_at ASC
    ");
    $stmt->execute();
}
else {
    // My active chats
    $stmt = $db->prepare("
        SELECT lc.*, u.name as customer_name, u.email as customer_email, u.avatar as customer_avatar,
               (SELECT COUNT(*) FROM live_chat_messages WHERE chat_id=lc.id AND is_read=0 AND sender_role='customer') as unread,
               (SELECT message FROM live_chat_messages WHERE chat_id=lc.id ORDER BY id DESC LIMIT 1) as last_message
        FROM live_chats lc
        JOIN users u ON lc.customer_id = u.id
        WHERE lc.agent_id = ? AND lc.status IN ('active','waiting')
        ORDER BY lc.updated_at DESC
    ");
    $stmt->execute([$user['id']]);
}

$chats = $stmt->fetchAll();

jsonSuccess(['chats' => $chats, 'count' => count($chats)]);
