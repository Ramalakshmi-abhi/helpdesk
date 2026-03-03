-- ============================================================
-- GenDesk Enterprise Support System - Database Schema
-- ============================================================

CREATE DATABASE IF NOT EXISTS helpdesk_system CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE helpdesk_system;

-- ============================================================
-- USERS TABLE (admins, agents, customers)
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin', 'agent', 'customer') NOT NULL DEFAULT 'customer',
    avatar VARCHAR(255) DEFAULT NULL,
    phone VARCHAR(50) DEFAULT NULL,
    department VARCHAR(100) DEFAULT NULL,
    is_active TINYINT(1) DEFAULT 1,
    last_login TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB; 

-- ============================================================
-- TICKETS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS tickets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_number VARCHAR(20) UNIQUE NOT NULL,
    customer_id INT NOT NULL,
    assigned_to INT DEFAULT NULL,
    subject VARCHAR(500) NOT NULL,
    description TEXT NOT NULL,
    priority ENUM('low', 'medium', 'high', 'urgent') DEFAULT 'medium',
    status ENUM('open', 'pending', 'resolved', 'closed') DEFAULT 'open',
    category VARCHAR(100) DEFAULT 'General',
    tags VARCHAR(500) DEFAULT NULL,
    first_response_at TIMESTAMP NULL DEFAULT NULL,
    resolved_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_status (status),
    INDEX idx_priority (priority),
    INDEX idx_customer (customer_id),
    INDEX idx_agent (assigned_to)
) ENGINE=InnoDB;

-- ============================================================
-- MESSAGES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,
    sender_id INT NOT NULL,
    message TEXT NOT NULL,
    message_type ENUM('reply', 'note', 'system') DEFAULT 'reply',
    is_internal TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_ticket (ticket_id)
) ENGINE=InnoDB;

-- ============================================================
-- ATTACHMENTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS attachments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT DEFAULT NULL,
    message_id INT DEFAULT NULL,
    uploaded_by INT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_size INT DEFAULT 0,
    file_type VARCHAR(100) DEFAULT NULL,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
    FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
    FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- KNOWLEDGE BASE TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS knowledge_base (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(500) NOT NULL,
    content LONGTEXT NOT NULL,
    category VARCHAR(100) DEFAULT 'General',
    author_id INT DEFAULT NULL,
    is_published TINYINT(1) DEFAULT 1,
    views INT DEFAULT 0,
    helpful_yes INT DEFAULT 0,
    helpful_no INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL,
    FULLTEXT INDEX ft_search (title, content)
) ENGINE=InnoDB;

-- ============================================================
-- NOTIFICATIONS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    ticket_id INT DEFAULT NULL,
    type VARCHAR(50) DEFAULT 'info',
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    is_read TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
    INDEX idx_user_read (user_id, is_read)
) ENGINE=InnoDB;

-- ============================================================
-- AUTOMATION RULES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS automation_rules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    trigger_event VARCHAR(100) NOT NULL,
    conditions JSON DEFAULT NULL,
    actions JSON DEFAULT NULL,
    is_active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- TICKET ACTIVITY LOG
-- ============================================================
CREATE TABLE IF NOT EXISTS ticket_activity (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,
    user_id INT DEFAULT NULL,
    action VARCHAR(255) NOT NULL,
    old_value VARCHAR(255) DEFAULT NULL,
    new_value VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
-- LIVE CHAT SESSIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS live_chats (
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
    FOREIGN KEY (agent_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE SET NULL,
    INDEX idx_status (status),
    INDEX idx_customer (customer_id),
    INDEX idx_agent (agent_id)
) ENGINE=InnoDB;

-- ============================================================
-- LIVE CHAT MESSAGES
-- ============================================================
CREATE TABLE IF NOT EXISTS live_chat_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    chat_id INT NOT NULL,
    sender_id INT NOT NULL,
    sender_role ENUM('customer','agent','system') DEFAULT 'customer',
    message TEXT NOT NULL,
    is_read TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (chat_id) REFERENCES live_chats(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_chat (chat_id),
    INDEX idx_created (created_at)
) ENGINE=InnoDB;

-- ============================================================
-- AGENT ONLINE STATUS
-- ============================================================
CREATE TABLE IF NOT EXISTS agent_status (
    user_id INT PRIMARY KEY,
    is_online TINYINT(1) DEFAULT 0,
    last_ping TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- PRODUCTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_name VARCHAR(255) NOT NULL,
    product_id_code VARCHAR(100),
    customer_id VARCHAR(100), -- Manual Customer ID
    customer_name VARCHAR(255),
    customer_phone VARCHAR(50),
    region VARCHAR(100),
    valid_from DATE,
    valid_to DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_prod_code (product_id_code),
    INDEX idx_customer_id (customer_id),
    INDEX idx_customer_name (customer_name)
) ENGINE=InnoDB;

-- ============================================================
-- SEED DATA
-- ============================================================

-- Default admin user (password: Admin@1234)
INSERT INTO users (name, email, password, role, department) VALUES
('Super Admin', 'admin@helpdesk.com', '$2y$10$kz0XkKQUipRVvRTzAiVdK.Yn8R5V3WNg8/KABDKJQ/zunqjsdxHey', 'admin', 'Management'),
('John Agent', 'agent@helpdesk.com', '$2y$10$kz0XkKQUipRVvRTzAiVdK.Yn8R5V3WNg8/KABDKJQ/zunqjsdxHey', 'agent', 'Support'),
('Jane Agent', 'jane@helpdesk.com', '$2y$10$kz0XkKQUipRVvRTzAiVdK.Yn8R5V3WNg8/KABDKJQ/zunqjsdxHey', 'agent', 'Technical'),
('Alice Customer', 'customer@helpdesk.com', '$2y$10$kz0XkKQUipRVvRTzAiVdK.Yn8R5V3WNg8/KABDKJQ/zunqjsdxHey', 'customer', NULL);
-- Default password for all seed users: Admin@1234

-- Knowledge base articles
INSERT INTO knowledge_base (title, content, category, author_id) VALUES
('Getting Started with GenDesk Support', '<h2>Welcome to GenDesk Support</h2><p>GenDesk is a powerful customer support platform that helps you manage customer queries efficiently.</p><h3>How to Create a Ticket</h3><ol><li>Log in to your customer account</li><li>Click on "New Ticket" button</li><li>Fill in the subject and description</li><li>Select priority level</li><li>Submit your ticket</li></ol><p>Our support team will respond within 24 hours.</p>', 'Getting Started', 1),
('How to Track Your Ticket Status', '<h2>Ticket Status Guide</h2><p>Understanding ticket statuses helps you track the progress of your support request.</p><ul><li><strong>Open</strong> - Your ticket has been received and is awaiting assignment</li><li><strong>Pending</strong> - An agent is actively working on your issue</li><li><strong>Resolved</strong> - The issue has been resolved</li><li><strong>Closed</strong> - The ticket has been closed</li></ul>', 'Ticket Management', 1),
('File Attachment Guidelines', '<h2>Supported File Types</h2><p>You can attach the following file types to your tickets:</p><ul><li>Images: PNG, JPG, GIF</li><li>Documents: PDF, DOC, DOCX</li><li>Text files: TXT, CSV</li></ul><p><strong>Maximum file size:</strong> 10MB per file</p>', 'File Management', 1),
('Password and Security Best Practices', '<h2>Keeping Your Account Secure</h2><p>Follow these best practices to keep your GenDesk account secure:</p><ol><li>Use a strong, unique password</li><li>Never share your login credentials</li><li>Log out after each session on shared computers</li><li>Report suspicious activity immediately</li></ol>', 'Security', 1),
('Understanding Priority Levels', '<h2>Ticket Priority Guide</h2><p>Priority levels help our team triage and address issues appropriately.</p><ul><li><strong>Urgent</strong> - Critical system outage or severe business impact (Response: 1 hour)</li><li><strong>High</strong> - Major feature broken, significant business impact (Response: 4 hours)</li><li><strong>Medium</strong> - Normal issues with workaround available (Response: 24 hours)</li><li><strong>Low</strong> - Minor issues, enhancement requests (Response: 72 hours)</li></ul>', 'Ticket Management', 1);

-- Sample tickets
INSERT INTO tickets (ticket_number, customer_id, assigned_to, subject, description, priority, status, category) VALUES
('TKT-000001', 4, 2, 'Cannot login to my account', 'I have been trying to login to my account for the past 2 hours but keep getting an error message. Please help urgently.', 'high', 'open', 'Account'),
('TKT-000002', 4, 3, 'Feature request: Dark mode', 'It would be great to have a dark mode option in the customer portal. This would reduce eye strain during late-night usage.', 'low', 'pending', 'Feature Request'),
('TKT-000003', 4, 2, 'Billing discrepancy on invoice #1234', 'My latest invoice shows a charge for a service I did not use. Please review and issue a refund if applicable.', 'urgent', 'resolved', 'Billing');

-- Sample messages
INSERT INTO messages (ticket_id, sender_id, message, message_type) VALUES
(1, 4, 'I have been trying to login to my account for the past 2 hours but keep getting an error message. Please help urgently.', 'reply'),
(1, 2, 'Hi Alice, thank you for reaching out. I can see the issue. Please try clearing your browser cache and cookies, then attempt to login again. Let me know if that resolves the issue.', 'reply'),
(2, 4, 'It would be great to have a dark mode option in the customer portal.', 'reply'),
(2, 3, 'Thank you for the suggestion! We have logged this as a feature request and our product team will review it in the next sprint.', 'reply'),
(3, 4, 'My latest invoice shows a charge for a service I did not use.', 'reply'),
(3, 2, 'I have reviewed your account and can confirm there was an error in billing. A refund of $49.99 has been processed and should appear in 3-5 business days.', 'reply');

-- Notifications
INSERT INTO notifications (user_id, ticket_id, type, title, message) VALUES
(4, 1, 'reply', 'Agent replied to your ticket', 'John Agent replied to ticket TKT-000001: Cannot login to my account'),
(2, 1, 'new_ticket', 'New ticket assigned', 'Ticket TKT-000001 has been assigned to you'),
(4, 3, 'resolved', 'Ticket resolved', 'Your ticket TKT-000003 has been marked as resolved');
