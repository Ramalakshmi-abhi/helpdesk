<?php
require_once 'config.php';

$user = requireAuth();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonError('POST method required.');
}

$ticketId = (int)($_POST['ticket_id'] ?? 0);
if (!$ticketId)
    jsonError('Ticket ID is required.');

if (!isset($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
    jsonError('No valid file uploaded.');
}

$file = $_FILES['file'];
$fileSize = $file['size'];
$origName = basename($file['name']);
$ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));

if ($fileSize > MAX_FILE_SIZE)
    jsonError('File size exceeds 10MB limit.');
if (!in_array($ext, ALLOWED_EXTENSIONS))
    jsonError('File type not allowed.');

// Sanitize filename
$safeName = preg_replace('/[^a-zA-Z0-9\-_\.]/', '_', $origName);
$uniqueName = time() . '_' . uniqid() . '.' . $ext;
$uploadPath = UPLOAD_DIR . $uniqueName;

if (!is_dir(UPLOAD_DIR)) {
    mkdir(UPLOAD_DIR, 0755, true);
}

if (!move_uploaded_file($file['tmp_name'], $uploadPath)) {
    jsonError('Failed to save uploaded file.', 500);
}

$db = getDB();
$stmt = $db->prepare("INSERT INTO attachments (ticket_id, uploaded_by, file_name, file_path, file_size, file_type) VALUES (?, ?, ?, ?, ?, ?)");
$stmt->execute([$ticketId, $user['id'], $safeName, $uniqueName, $fileSize, $file['type']]);
$attId = $db->lastInsertId();

logActivity($ticketId, $user['id'], 'File attached', null, $safeName);

jsonSuccess([
    'id' => $attId,
    'file_name' => $safeName,
    'file_path' => UPLOAD_URL . $uniqueName,
    'file_size' => $fileSize,
    'file_type' => $file['type'],
], 'File uploaded successfully');
