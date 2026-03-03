<?php
require_once 'config.php';

// Session-check endpoint
if (!isset($_SESSION['user_id'])) {
    jsonError('Not authenticated.', 401);
}

jsonSuccess([
    'id' => $_SESSION['user_id'],
    'name' => $_SESSION['name'],
    'email' => $_SESSION['email'],
    'role' => $_SESSION['role'],
]);
