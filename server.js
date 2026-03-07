const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const session = require('express-session');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
    origin: true,
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
    secret: process.env.SESSION_SECRET || 'secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        maxAge: 1000 * 60 * 60 * 24 // 24 hours
    }
}));

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI).then(() => {
    console.log('Connected to MongoDB Atlas');
}).catch(err => {
    console.error('MongoDB connection error:', err);
});

// Import Routes
app.use('/api', require('./routes/auth'));
app.use('/api', require('./routes/tickets'));
app.use('/api', require('./routes/chat'));
app.use('/api', require('./routes/users'));
app.use('/api', require('./routes/notifications'));
app.use('/api', require('./routes/kb'));
app.use('/api', require('./routes/analytics'));
app.use('/api', require('./routes/products'));

// Base Route
app.get('/api', (req, res) => {
    res.json({ success: true, message: 'GenDesk Node.js API Running' });
});

// Serve frontend static files AFTER API routes
app.use(express.static(__dirname));

if (process.env.NODE_ENV !== 'production') {
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}
module.exports = app;
