<?php
require_once 'config.php';

$user = requireRole('admin');
$input = getInput();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'POST') {
    // Create user
    $name = sanitize($input['name'] ?? '');
    $email = trim($input['email'] ?? '');
    $password = $input['password'] ?? '';
    $role = $input['role'] ?? 'agent';
    $dept = sanitize($input['department'] ?? '');
    $phone = sanitize($input['phone'] ?? '');

    if (empty($name) || empty($email) || empty($password))
        jsonError('Name, email, and password are required.');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL))
        jsonError('Invalid email.');
    if (!in_array($role, ['admin', 'agent', 'customer']))
        jsonError('Invalid role.');

    $db = getDB();
    $chk = $db->prepare("SELECT id FROM users WHERE email = ?");
    $chk->execute([$email]);
    if ($chk->fetch())
        jsonError('Email already exists.', 409);

    $hashed = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
    $stmt = $db->prepare("INSERT INTO users (name, email, password, role, department, phone) VALUES (?, ?, ?, ?, ?, ?)");
    $stmt->execute([$name, $email, $hashed, $role, $dept ?: null, $phone ?: null]);
    jsonSuccess(['id' => $db->lastInsertId()], 'User created successfully', 201);

}
elseif ($method === 'PUT' || $method === 'PATCH') {
    // Update user
    $userId = (int)($input['id'] ?? 0);
    if (!$userId)
        jsonError('User ID required.');

    $db = getDB();
    $updates = [];
    $params = [];

    if (!empty($input['name'])) {
        $updates[] = 'name = ?';
        $params[] = sanitize($input['name']);
    }
    if (!empty($input['email'])) {
        if (!filter_var($input['email'], FILTER_VALIDATE_EMAIL))
            jsonError('Invalid email.');
        // Check email uniqueness (exclude self)
        $chk = $db->prepare("SELECT id FROM users WHERE email = ? AND id != ?");
        $chk->execute([$input['email'], $userId]);
        if ($chk->fetch())
            jsonError('Email already in use by another user.', 409);
        $updates[] = 'email = ?';
        $params[] = trim($input['email']);
    }
    if (!empty($input['role'])) {
        $updates[] = 'role = ?';
        $params[] = $input['role'];
    }
    if (isset($input['department'])) {
        $updates[] = 'department = ?';
        $params[] = sanitize($input['department']) ?: null;
    }
    if (isset($input['phone'])) {
        $updates[] = 'phone = ?';
        $params[] = sanitize($input['phone']) ?: null;
    }
    if (isset($input['is_active'])) {
        $updates[] = 'is_active = ?';
        $params[] = intval($input['is_active']);
    }
    if (!empty($input['password'])) {
        $updates[] = 'password = ?';
        $params[] = password_hash($input['password'], PASSWORD_BCRYPT, ['cost' => 12]);
    }

    if (empty($updates))
        jsonError('No updates provided.');
    $params[] = $userId;
    $db->prepare("UPDATE users SET " . implode(', ', $updates) . " WHERE id = ?")->execute($params);
    jsonSuccess(null, 'User updated');

}
elseif ($method === 'DELETE') {
    $userId = (int)($_GET['id'] ?? 0);
    if (!$userId)
        jsonError('User ID required.');
    if ($userId === $user['id'])
        jsonError('Cannot delete your own account.');
    $db = getDB();
    $db->prepare("UPDATE users SET is_active = 0 WHERE id = ?")->execute([$userId]);
    jsonSuccess(null, 'User deactivated');

}
else {
    jsonError('Method not allowed.', 405);
}
