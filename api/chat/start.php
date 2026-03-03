<?php
/**
 * POST /api/chat/start.php
 * Customer starts a new live chat session.
 */
require_once dirname(__DIR__) . '/config.php';
$user = requireAuth();

if ($_SERVER['REQUEST_METHOD'] !== 'POST')
    jsonError('Method not allowed.', 405);

$input = getInput();
$subject = sanitize($input['subject'] ?? 'Live Chat Support');
$db = getDB();

// Check if customer already has an active/waiting chat
$existing = $db->prepare("SELECT id FROM live_chats WHERE customer_id = ? AND status IN ('waiting','active') LIMIT 1");
$existing->execute([$user['id']]);
$chat = $existing->fetch();

if ($chat) {
    // Return existing chat
    jsonSuccess(['chat_id' => (int)$chat['id']], 'Chat already in progress.');
}

// Find an available agent (online + fewest active chats)
$agentStmt = $db->query("
    SELECT u.id, COUNT(lc.id) as chat_count
    FROM users u
    LEFT JOIN agent_status ast ON u.id = ast.user_id
    LEFT JOIN live_chats lc ON u.id = lc.agent_id AND lc.status = 'active'
    WHERE u.role IN ('agent','admin')
      AND ast.is_online = 1
      AND ast.last_ping >= DATE_SUB(NOW(), INTERVAL 30 SECOND)
    GROUP BY u.id
    ORDER BY chat_count ASC
    LIMIT 1
");
$agent = $agentStmt ? $agentStmt->fetch() : null;

// Create the chat session
$status = $agent ? 'active' : 'waiting';
$agentId = $agent ? $agent['id'] : null;

$stmt = $db->prepare("INSERT INTO live_chats (customer_id, agent_id, subject, status) VALUES (?, ?, ?, ?)");
$stmt->execute([$user['id'], $agentId, $subject, $status]);
$chatId = (int)$db->lastInsertId();

// Insert system welcome message
$sysStmt = $db->prepare("INSERT INTO live_chat_messages (chat_id, sender_id, sender_role, message) VALUES (?, ?, 'system', ?)");
if ($agent) {
    $agentName = $db->query("SELECT name FROM users WHERE id = {$agent['id']}")->fetchColumn();
    $sysStmt->execute([$chatId, $user['id'], "Chat started. You are connected with {$agentName}."]);
    // Notify agent
    createNotification($agent['id'], null, 'chat', 'New Live Chat', "Customer {$user['name']} started a chat with you.");
}
else {
    $sysStmt->execute([$chatId, $user['id'], "You are in the queue. An agent will join shortly…"]);
}

jsonSuccess([
    'chat_id' => $chatId,
    'status' => $status,
    'agent_id' => $agentId,
], $agent ? 'Connected to agent.' : 'Waiting for agent…');
