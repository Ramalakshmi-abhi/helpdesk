<?php
require_once 'config.php';

$input = getInput();
$name = sanitize($input['name'] ?? '');
$email = trim($input['email'] ?? '');
$password = $input['password'] ?? '';
$phone = sanitize($input['phone'] ?? '');

if (empty($name) || empty($email) || empty($password)) {
    jsonError('Name, email, and password are required.');
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    jsonError('Invalid email format.');
}

if (strlen($password) < 8) {
    jsonError('Password must be at least 8 characters.');
}

$db = getDB();

// Check if email exists
$stmt = $db->prepare("SELECT id FROM users WHERE email = ?");
$stmt->execute([$email]);
if ($stmt->fetch()) {
    jsonError('An account with this email already exists.', 409);
}

$hashed = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
$stmt = $db->prepare("INSERT INTO users (name, email, password, role, phone) VALUES (?, ?, ?, 'customer', ?)");
$stmt->execute([$name, $email, $hashed, $phone ?: null]);
$newId = $db->lastInsertId();

// Auto login
$_SESSION['user_id'] = $newId;
$_SESSION['role'] = 'customer';
$_SESSION['name'] = $name;
$_SESSION['email'] = $email;

jsonSuccess([
    'id' => $newId,
    'name' => $name,
    'email' => $email,
    'role' => 'customer',
], 'Account created successfully', 201);
