<?php
// Apply live chat tables to existing database without re-running full schema
require_once dirname(__DIR__) . '/config.php';

$db = getDB();

$db->exec("CREATE TABLE IF NOT EXISTS live_chats (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT NOT NULL,
    agent_id INT DEFAULT NULL,
    status ENUM('waiting','active','ended') DEFAULT 'waiting',
    subject VARCHAR(255) DEFAULT 'Live Chat',
    ticket_id INT DEFAULT NULL,
    customer_typing TINYINT(1) DEFAULT 0,
    agent_typing TINYINT(1) DEFAULT 0,
    customer_last_seen TIMESTAMP NULL DEFAULT NULL,
    agent_last_seen TIMESTAMP NULL DEFAULT NULL,
    ended_at TIMESTAMP NULL DEFAULT NULL,
    rating TINYINT DEFAULT NULL,
    rating_comment TEXT DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (agent_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB");

$db->exec("CREATE TABLE IF NOT EXISTS live_chat_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    chat_id INT NOT NULL,
    sender_id INT NOT NULL,
    sender_role ENUM('customer','agent','system') DEFAULT 'customer',
    message TEXT NOT NULL,
    is_read TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (chat_id) REFERENCES live_chats(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_chat (chat_id)
) ENGINE=InnoDB");

$db->exec("CREATE TABLE IF NOT EXISTS agent_status (
    user_id INT PRIMARY KEY,
    is_online TINYINT(1) DEFAULT 0,
    last_ping TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB");

jsonSuccess(null, 'Live chat tables created successfully.');
