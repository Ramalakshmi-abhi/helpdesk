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

// Sanitize inputs for Vercel newline issues
const mongoUri = (process.env.MONGO_URI || '').trim().replace(/[\r\n]/g, '');
const sessionSecret = (process.env.SESSION_SECRET || 'secret').trim().replace(/[\r\n]/g, '');

const MongoStore = require('connect-mongo');

app.use(session({
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.MongoStore.create({
        mongoUrl: mongoUri,
        ttl: 24 * 60 * 60 // 1 day
    }),
    cookie: {
        httpOnly: true,
        maxAge: 1000 * 60 * 60 * 24 // 24 hours
    }
}));

// Connect to MongoDB
mongoose.connect(mongoUri).then(() => {
    console.log('Successfully connected to MongoDB Atlas');
}).catch(err => {
    console.error('------- MONGODB CONNECTION ERROR -------');
    console.error(err);
    console.error('MONGO_URI exists:', !!process.env.MONGO_URI);
});

const apiRouter = express.Router();
apiRouter.use(require('./routes/auth'));
apiRouter.use(require('./routes/tickets'));
apiRouter.use(require('./routes/chat'));
apiRouter.use(require('./routes/users'));
apiRouter.use(require('./routes/notifications'));
apiRouter.use(require('./routes/kb'));
apiRouter.use(require('./routes/analytics'));
apiRouter.use(require('./routes/products'));

// Force all API traffic through this router
app.use('/api', apiRouter);

// Base Route
app.get('/api', (req, res) => {
    res.json({ success: true, message: 'GenDesk Node.js API Running' });
});

// Diagnostic Ping
app.get('/api/ping', (req, res) => {
    res.json({ success: true, message: 'pong', time: new Date() });
});

// Fallback for API routes
app.use((req, res) => {
    console.log('[API FALLBACK] URL:', req.url);
    res.status(404).json({ error: 'API route not found: ' + req.url });
});

if (process.env.NODE_ENV !== 'production') {
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}
module.exports = app;
