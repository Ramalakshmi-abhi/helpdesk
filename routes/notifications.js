 const express = require('express');
const router = express.Router();

const requireAuth = (req, res, next) => {
    if (!req.session.user_id) {
        return res.status(401).json({ success: false, error: 'Unauthorized. Please login.' });
    }
    next();
};

// Get notifications (was get-notifications.php)
router.get('/get-notifications.php', requireAuth, async (req, res) => {
    try {
        // Just return empty array for now or we can implement the Notification schema
        res.json({
            success: true,
            data: {
                notifications: [],
                unread: 0
            }
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to fetch notifications' });
    }
});

module.exports = router;
