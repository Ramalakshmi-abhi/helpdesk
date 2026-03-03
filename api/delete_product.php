<?php
require_once 'config.php';

requireRole('admin');

$id = $_GET['id'] ?? null;

if (!$id) {
    jsonError('Product ID is required.');
}

$db = getDB();
try {
    $stmt = $db->prepare("DELETE FROM products WHERE id = ?");
    $stmt->execute([$id]);

    if ($stmt->rowCount() > 0) {
        jsonSuccess(null, 'Product deleted successfully.');
    }
    else {
        jsonError('Product not found or already deleted.');
    }
}
catch (Exception $e) {
    jsonError($e->getMessage());
}
