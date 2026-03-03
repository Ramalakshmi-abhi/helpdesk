<?php
require_once 'config.php';

$user = requireAuth();
$db = getDB();
$limit = min(50, (int)($_GET['limit'] ?? 20));
$markRead = !empty($_GET['mark_read']);

if ($markRead) {
    $db->prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?")->execute([$user['id']]);
}

$stmt = $db->prepare("
    SELECT n.*, t.ticket_number
    FROM notifications n
    LEFT JOIN tickets t ON n.ticket_id = t.id
    WHERE n.user_id = ?
    ORDER BY n.created_at DESC
    LIMIT ?
");
$stmt->execute([$user['id'], $limit]);
$notifications = $stmt->fetchAll();

$countStmt = $db->prepare("SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0");
$countStmt->execute([$user['id']]);
$unread = $countStmt->fetch()['cnt'];

jsonSuccess(['notifications' => $notifications, 'unread' => (int)$unread]);
