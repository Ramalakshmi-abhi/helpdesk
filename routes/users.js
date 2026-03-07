const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Ticket = require('../models/Ticket');
const bcrypt = require('bcryptjs');

const requireAuth = (req, res, next) => {
    if (!req.session.user_id) {
        return res.status(401).json({ success: false, error: 'Unauthorized. Please login.' });
    }
    next();
};

const requireAdmin = (req, res, next) => {
    if (req.session.role !== 'admin') {
        return res.status(403).json({ success: false, error: 'Forbidden. Admin only.' });
    }
    next();
};

// Get users (was get-users.php)
router.get('/get-users.php', requireAuth, async (req, res) => {
    try {
        const { role, limit } = req.query;
        let filter = {};
        if (role) {
            filter.role = role;
        }

        const query = User.find(filter).select('-password').sort({ name: 1 });
        if (limit) {
            query.limit(parseInt(limit));
        }

        const users = await query.exec();

        const formatted = [];
        for (const u of users) {
            let activeCount = 0;
            try {
                activeCount = await Ticket.countDocuments({ customer_id: u._id, status: { $in: ['open', 'pending'] } });
            } catch (e) {
                // If Ticket model has issues, default to 0
                activeCount = 0;
            }

            formatted.push({
                id: u._id.toString(),
                name: u.name,
                email: u.email,
                role: u.role,
                department: u.department,
                phone: u.phone,
                avatar: u.avatar,
                is_active: u.is_active ? 1 : 0,
                active_tickets: activeCount,
                created_at: u.created_at || u._id.getTimestamp(),
                last_login: u.last_login
            });
        }

        res.json({ success: true, data: { users: formatted } });
    } catch (err) {
        console.error('Error in get-users:', err);
        res.status(500).json({ success: false, error: 'Failed to fetch users' });
    }
});

// Create user (was create-user.php POST)
router.post('/create-user.php', requireAdmin, async (req, res) => {
    try {
        const { name, email, password, role, department, phone } = req.body;

        const existing = await User.findOne({ email });
        if (existing) {
            return res.status(400).json({ success: false, error: 'Email already exists.' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = new User({
            name, email, password: hashedPassword, role, department, phone
        });

        await newUser.save();
        res.json({ success: true, message: 'User created successfully' });
    } catch (err) {
        console.error('Error creating user:', err);
        res.status(500).json({ success: false, error: 'Server error creating user' });
    }
});

// Update user (was create-user.php PUT)
router.put('/create-user.php', requireAdmin, async (req, res) => {
    try {
        const { id, name, email, password, role, department, phone, is_active } = req.body;

        const user = await User.findById(id);
        if (!user) return res.status(404).json({ success: false, error: 'User not found' });

        user.name = name || user.name;
        user.email = email || user.email;
        user.role = role || user.role;
        user.department = department || user.department;
        user.phone = phone || user.phone;

        if (is_active !== undefined) {
            user.is_active = is_active == '1' || is_active === true;
        }

        if (password) {
            user.password = await bcrypt.hash(password, 10);
        }

        await user.save();
        res.json({ success: true, message: 'User updated successfully' });
    } catch (err) {
        console.error('Error updating user:', err);
        res.status(500).json({ success: false, error: 'Server error updating user' });
    }
});

// Delete/Deactivate user (was create-user.php DELETE)
router.delete('/create-user.php', requireAdmin, async (req, res) => {
    try {
        const { id } = req.query;
        if (!id) return res.status(400).json({ success: false, error: 'User ID required' });

        const user = await User.findById(id);
        if (!user) return res.status(404).json({ success: false, error: 'User not found' });

        user.is_active = false; // Soft delete
        await user.save();

        res.json({ success: true, message: 'User deactivated successfully' });
    } catch (err) {
        console.error('Error deactivating user:', err);
        res.status(500).json({ success: false, error: 'Server error deactivating user' });
    }
});

module.exports = router;
