const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');

// Register (was register.php)
router.post('/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;

        // Check if exists
        const existing = await User.findOne({ email });
        if (existing) {
            return res.status(400).json({ success: false, error: 'Email already exists.' });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = new User({
            name,
            email,
            password: hashedPassword,
            role: 'customer'
        });

        await newUser.save();

        res.status(201).json({ success: true, message: 'Registration successful!' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

// Login (was login.php)
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ success: false, error: 'Email and password are required.' });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ success: false, error: 'Invalid email or password.' });
        }

        if (!user.is_active) {
            return res.status(403).json({ success: false, error: 'Account is disabled.' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ success: false, error: 'Invalid email or password.' });
        }

        // Update last login
        user.last_login = new Date();
        await user.save();

        // Setup session
        if (!req.session) {
            throw new Error('Session middleware not initialized');
        }
        req.session.user_id = user._id;
        req.session.role = user.role;
        req.session.name = user.name;
        req.session.email = user.email;

        res.json({
            success: true,
            data: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                avatar: user.avatar
            }
        });
    } catch (err) {
        console.error('------- LOGIN ERROR -------');
        console.error(err.message);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

// Session Info (was session.php)
router.get('/session', (req, res) => {
    if (req.session.user_id) {
        return res.json({
            success: true,
            data: {
                id: req.session.user_id,
                name: req.session.name,
                email: req.session.email,
                role: req.session.role
            }
        });
    }
    res.status(401).json({ success: false, error: 'Not logged in' });
});

// Logout (was logout.php)
router.get('/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true, message: 'Logged out successfully' });
});

module.exports = router;
