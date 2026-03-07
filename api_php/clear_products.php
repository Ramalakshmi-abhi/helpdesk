<?php
require_once 'config.php';

requireRole('admin');

$db = getDB();
try {
    $db->exec("DELETE FROM products");
    // Optionally reset AUTO_INCREMENT
    $db->exec("ALTER TABLE products AUTO_INCREMENT = 1");

    jsonSuccess(null, 'All products removed successfully.');
}
catch (Exception $e) {
    jsonError($e->getMessage());
}
