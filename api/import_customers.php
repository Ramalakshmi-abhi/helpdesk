<?php
require_once 'config.php';

requireRole('admin');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonError('Only POST method is allowed.');
}

if (!isset($_FILES['file'])) {
    jsonError('No file uploaded.');
}

$file = $_FILES['file'];
$ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
if ($ext !== 'csv') {
    jsonError('Only CSV files are allowed.');
}

$handle = fopen($file['tmp_name'], 'r');
if (!$handle) {
    jsonError('Failed to open uploaded file.');
}

// Get headers (optional)
$headers = fgetcsv($handle);
$firstRowIsHeader = true;
// Check if col 2 is a valid email, if so, it might not be a header
if (isset($headers[1]) && filter_var($headers[1], FILTER_VALIDATE_EMAIL)) {
    $firstRowIsHeader = false;
    rewind($handle);
}

$db = getDB();
$db->beginTransaction();

try {
    $count = 0;
    while (($row = fgetcsv($handle)) !== false) {
        if (empty($row) || count($row) < 2)
            continue;

        // Expected format: Name, Email, Phone, Password
        $name = sanitize($row[0] ?? '');
        $email = trim($row[1] ?? '');
        $phone = sanitize($row[2] ?? '');
        $password = $row[3] ?? 'Customer@123'; // Default password if not provided

        if (empty($name) || empty($email))
            continue;
        if (!filter_var($email, FILTER_VALIDATE_EMAIL))
            continue;

        // Check if user exists
        $chk = $db->prepare("SELECT id FROM users WHERE email = ?");
        $chk->execute([$email]);
        $existing = $chk->fetch();

        if ($existing) {
            // Update existing customer
            $stmt = $db->prepare("UPDATE users SET name = ?, phone = ? WHERE id = ?");
            $stmt->execute([$name, $phone ?: null, $existing['id']]);
        }
        else {
            // Create new customer
            $hashed = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
            $stmt = $db->prepare("INSERT INTO users (name, email, password, role, phone) VALUES (?, ?, ?, 'customer', ?)");
            $stmt->execute([$name, $email, $hashed, $phone ?: null]);
        }
        $count++;
    }

    $db->commit();
    fclose($handle);
    jsonSuccess(['count' => $count], "Imported $count customers successfully.");
}
catch (Exception $e) {
    if ($db->inTransaction())
        $db->rollBack();
    if ($handle)
        fclose($handle);
    jsonError('Import failed: ' . $e->getMessage());
}
