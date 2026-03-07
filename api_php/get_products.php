<?php
require_once 'config.php';

requireAuth();


$search = $_GET['search'] ?? '';
$region = $_GET['region'] ?? '';

$db = getDB();
$sql = "SELECT * FROM products WHERE 1=1";
$params = [];

if (!empty($search)) {
    $sql .= " AND (product_name LIKE ? OR product_id_code LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ?)";
    $searchParam = "%$search%";
    $params[] = $searchParam;
    $params[] = $searchParam;
    $params[] = $searchParam;
    $params[] = $searchParam;
}

if (!empty($region)) {
    $sql .= " AND region = ?";
    $params[] = $region;
}

$sql .= " ORDER BY created_at DESC";

try {
    $stmt = $db->prepare($sql);
    $stmt->execute($params);
    $products = $stmt->fetchAll();

    // Get unique regions for filters
    $regStmt = $db->query("SELECT DISTINCT region FROM products WHERE region IS NOT NULL AND region != ''");
    $regions = $regStmt->fetchAll(PDO::FETCH_COLUMN);

    jsonSuccess(['products' => $products, 'regions' => $regions]);
}
catch (Exception $e) {
    jsonError($e->getMessage());
}
