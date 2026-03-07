<?php
require_once 'config.php';

session_destroy();
jsonSuccess(null, 'Logged out successfully');
