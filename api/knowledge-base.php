<?php
require_once 'config.php';

$method = $_SERVER['REQUEST_METHOD'];
$db = getDB();

if ($method === 'GET') {
    $search = $_GET['search'] ?? '';
    $category = $_GET['category'] ?? '';
    $page = max(1, (int)($_GET['page'] ?? 1));
    $limit = min(50, (int)($_GET['limit'] ?? 12));
    $offset = ($page - 1) * $limit;
    $id = (int)($_GET['id'] ?? 0);

    if ($id) {
        $stmt = $db->prepare("SELECT * FROM knowledge_base WHERE id = ? AND is_published = 1");
        $stmt->execute([$id]);
        $article = $stmt->fetch();
        if (!$article)
            jsonError('Article not found.', 404);
        $db->prepare("UPDATE knowledge_base SET views = views + 1 WHERE id = ?")->execute([$id]);
        jsonSuccess(['article' => $article]);
    }

    $where = ['is_published = 1'];
    $params = [];

    if ($search) {
        $where[] = '(title LIKE ? OR content LIKE ?)';
        $params[] = "%{$search}%";
        $params[] = "%{$search}%";
    }
    if ($category) {
        $where[] = 'category = ?';
        $params[] = $category;
    }

    $whereClause = implode(' AND ', $where);
    $countStmt = $db->prepare("SELECT COUNT(*) as total FROM knowledge_base WHERE {$whereClause}");
    $countStmt->execute($params);
    $total = $countStmt->fetch()['total'];

    $params[] = $limit;
    $params[] = $offset;
    $stmt = $db->prepare("SELECT id, title, category, views, created_at, LEFT(content,200) as excerpt FROM knowledge_base WHERE {$whereClause} ORDER BY views DESC LIMIT ? OFFSET ?");
    $stmt->execute($params);

    // Get categories
    $cats = $db->query("SELECT DISTINCT category FROM knowledge_base WHERE is_published = 1")->fetchAll(PDO::FETCH_COLUMN);

    jsonSuccess(['articles' => $stmt->fetchAll(), 'categories' => $cats, 'total' => (int)$total]);

}
elseif ($method === 'POST') {
    $user = requireRole('admin', 'agent');
    $input = getInput();
    $title = sanitize($input['title'] ?? '');
    $content = $input['content'] ?? '';
    $category = sanitize($input['category'] ?? 'General');

    if (empty($title) || empty($content))
        jsonError('Title and content required.');

    $stmt = $db->prepare("INSERT INTO knowledge_base (title, content, category, author_id) VALUES (?, ?, ?, ?)");
    $stmt->execute([$title, $content, $category, $user['id']]);
    jsonSuccess(['id' => $db->lastInsertId()], 'Article created', 201);

}
elseif ($method === 'PUT') {
    $user = requireRole('admin', 'agent');
    $input = getInput();
    $id = (int)($input['id'] ?? 0);
    if (!$id)
        jsonError('Article ID required.');

    $updates = [];
    $params = [];
    if (!empty($input['title'])) {
        $updates[] = 'title = ?';
        $params[] = sanitize($input['title']);
    }
    if (!empty($input['content'])) {
        $updates[] = 'content = ?';
        $params[] = $input['content'];
    }
    if (!empty($input['category'])) {
        $updates[] = 'category = ?';
        $params[] = sanitize($input['category']);
    }
    if (isset($input['is_published'])) {
        $updates[] = 'is_published = ?';
        $params[] = $input['is_published'] ? 1 : 0;
    }

    if (empty($updates))
        jsonError('No updates provided.');
    $params[] = $id;
    $db->prepare("UPDATE knowledge_base SET " . implode(', ', $updates) . " WHERE id = ?")->execute($params);
    jsonSuccess(null, 'Article updated');

}
elseif ($method === 'DELETE') {
    requireRole('admin');
    $id = (int)($_GET['id'] ?? 0);
    if (!$id)
        jsonError('Article ID required.');
    $db->prepare("DELETE FROM knowledge_base WHERE id = ?")->execute([$id]);
    jsonSuccess(null, 'Article deleted');
}
else {
    jsonError('Method not allowed.', 405);
}
