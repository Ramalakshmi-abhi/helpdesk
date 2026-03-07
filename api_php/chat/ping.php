<?php
/**
 * POST /api/chat/ping.php — Agent heartbeat to show they're online
 * GET  /api/chat/ping.php — Check if any agent is online (public)
 */
require_once dirname(__DIR__) . '/config.php';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $user = requireRole('agent', 'admin');
    $db = getDB();
    $db->prepare("INSERT INTO agent_status (user_id, is_online, last_ping) VALUES (?,1,NOW())
                  ON DUPLICATE KEY UPDATE is_online=1, last_ping=NOW()")->execute([$user['id']]);
    jsonSuccess(null, 'Ping received.');
}

// GET: check if any agent online (used by customer widget before starting chat)
$db = getDB();
$stmt = $db->query("
    SELECT COUNT(*) FROM agent_status
    WHERE is_online=1 AND last_ping >= DATE_SUB(NOW(), INTERVAL 30 SECOND)
");
$count = (int)$stmt->fetchColumn();
jsonSuccess(['agents_online' => $count, 'available' => $count > 0]);
