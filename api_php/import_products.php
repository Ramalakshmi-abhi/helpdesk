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

// Get headers
$headers = fgetcsv($handle);

$db = getDB();
$db->beginTransaction();

// Normalize dates to YYYY-MM-DD for MySQL
function normalizeDate($d)
{
    if (empty($d))
        return null;
    $time = strtotime(str_replace('/', '-', $d)); // Handle DD/MM/YYYY formats
    return $time ? date('Y-m-d', $time) : null;
}

try {
    $count = 0;
    while (($row = fgetcsv($handle)) !== false) {
        if (empty($row) || count($row) < 1)
            continue;

        // Expected format: Product Name, Product ID, Customer ID, Customer Name, Customer Phone, Region, Valid From, Valid To
        $product_name = sanitize($row[0] ?? '');
        $product_id_code = sanitize($row[1] ?? '');
        $cust_id = sanitize($row[2] ?? '');
        $customer_name = sanitize($row[3] ?? '');
        $customer_phone = sanitize($row[4] ?? '');
        $region = sanitize($row[5] ?? '');
        $valid_from = sanitize($row[6] ?? '');
        $valid_to = sanitize($row[7] ?? '');

        $vFrom = normalizeDate($valid_from);
        $vTo = normalizeDate($valid_to);

        if (empty($product_name))
            continue;

        $stmt = $db->prepare("INSERT INTO products (product_name, product_id_code, customer_id, customer_name, customer_phone, region, valid_from, valid_to) 
                             VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([
            $product_name,
            $product_id_code ?: null,
            $cust_id ?: null,
            $customer_name ?: null,
            $customer_phone ?: null,
            $region ?: null,
            $vFrom,
            $vTo
        ]);
        $count++;
    }

    $db->commit();
    fclose($handle);
    jsonSuccess(['count' => $count], "Imported $count manual product entries successfully.");
}
catch (Exception $e) {
    if ($db->inTransaction())
        $db->rollBack();
    if ($handle)
        fclose($handle);
    jsonError('Import failed: ' . $e->getMessage());
}
