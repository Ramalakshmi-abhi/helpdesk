<?php
require_once 'config.php';

$db = getDB();
try {
    $db->exec("DROP TABLE IF EXISTS products");
    $db->exec("CREATE TABLE products (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_name VARCHAR(255) NOT NULL,
        product_id_code VARCHAR(100),
        customer_name VARCHAR(255),
        customer_phone VARCHAR(50),
        region VARCHAR(100),
        valid_from DATE,
        valid_to DATE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_prod_code (product_id_code),
        INDEX idx_customer_name (customer_name)
    ) ENGINE=InnoDB");
    echo "Product table schema updated to manual entry successfully.";
}
catch (Exception $e) {
    echo "Error: " . $e->getMessage();
}
