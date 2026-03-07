const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const User = require('../models/User');
const Ticket = require('../models/Ticket');

// --- Schemas ---

const chatSessionSchema = new mongoose.Schema({
    customer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    customer_name: { type: String, default: 'Guest' },
    customer_email: { type: String },
    agent_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    agent_name: { type: String },
    subject: { type: String, default: 'Live Chat Support' },
    status: { type: String, default: 'waiting' }, // waiting, active, ended
    rating: { type: Number, default: 0 },
    rating_comment: { type: String },
    customer_typing: { type: Boolean, default: false },
    agent_typing: { type: Boolean, default: false },
    created_at: { type: Date, default: Date.now },
    updated_at: { type: Date, default: Date.now }
});
const ChatSession = mongoose.model('ChatSession', chatSessionSchema);

// Need AutoIncrement-like behavior for messages (since_id relies on integers usually in PHP version)
// For simplicity we will use timestamp ms as ID or generate a numeric ID.
const chatMessageSchema = new mongoose.Schema({
    id: { type: Number, unique: true }, // Simple numeric ID for since_id
    chat_id: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatSession', required: true },
    sender_type: { type: String }, // 'customer', 'agent', 'system'
    sender_id: { type: String },
    sender_name: { type: String },
    message: { type: String, required: true },
    created_at: { type: Date, default: Date.now }
});
// Pre-save to auto-increment ID
chatMessageSchema.pre('save', async function () {
    if (this.isNew && !this.id) {
        const lastMsg = await mongoose.model('ChatMessage').findOne().sort({ id: -1 });
        this.id = lastMsg && lastMsg.id ? lastMsg.id + 1 : 1;
    }
});
const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema);


// --- Middleware ---
const requireAuth = (req, res, next) => {
    if (!req.session.user_id) {
        return res.status(401).json({ success: false, error: 'Unauthorized. Please login.' });
    }
    next();
};

const requireAgent = (req, res, next) => {
    if (req.session.role !== 'admin' && req.session.role !== 'agent') {
        return res.status(403).json({ success: false, error: 'Forbidden. Agent only.' });
    }
    next();
};

// --- Endpoints ---

// Ping (GET = Check if agents online, POST = Agent heartbeat)
router.get('/chat/ping.php', async (req, res) => {
    try {
        // Find agents active in the last 2 minutes
        const activeThreshold = new Date(Date.now() - 2 * 60 * 1000);
        const agentsOnline = await User.countDocuments({
            role: { $in: ['agent', 'admin'] },
            last_login: { $gte: activeThreshold }
        });

        res.json({
            success: true,
            data: {
                available: agentsOnline > 0,
                agents_online: agentsOnline
            }
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Ping failed' });
    }
});

router.post('/chat/ping.php', requireAuth, async (req, res) => {
    try {
        if (req.session.role === 'agent' || req.session.role === 'admin') {
            await User.findByIdAndUpdate(req.session.user_id, { last_login: new Date() });
        }
        res.json({ success: true, message: 'Pong' });
    } catch (err) {
        res.status(500).json({ success: false, error: 'Ping failed' });
    }
});

// Start Chat
router.post('/chat/start.php', async (req, res) => {
    try {
        const { subject, name, email } = req.body;

        let customer_id = req.session.user_id || null;
        let customer_name = name || req.session.name || 'Guest';
        let customer_email = email || req.session.email || '';

        const newSession = new ChatSession({
            customer_id,
            customer_name,
            customer_email,
            subject: subject || 'Live Chat Support',
            status: 'waiting'
        });

        await newSession.save();

        // System greeting
        await new ChatMessage({
            chat_id: newSession._id,
            sender_type: 'system',
            sender_name: 'System',
            message: 'Waiting for an available agent...'
        }).save();

        res.json({
            success: true,
            data: { chat_id: newSession._id.toString() }
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to start chat' });
    }
});

// Get Sessions (Agents only)
router.get('/chat/sessions.php', requireAgent, async (req, res) => {
    try {
        const { queue } = req.query;
        let filter = {};

        if (queue == '1') {
            filter.status = 'waiting';
        } else {
            filter.status = 'active';
            filter.agent_id = req.session.user_id;
        }

        const sessions = await ChatSession.find(filter).sort({ created_at: -1 });

        // Map format
        const formatted = sessions.map(s => ({
            id: s._id.toString(),
            subject: s.subject,
            customer_name: s.customer_name,
            customer_email: s.customer_email,
            status: s.status,
            agent_typing: s.agent_typing ? '1' : '0',
            customer_typing: s.customer_typing ? '1' : '0',
            created_at: s.created_at,
            updated_at: s.updated_at
        }));

        res.json({ success: true, data: { chats: formatted, count: formatted.length } });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to fetch sessions' });
    }
});

// Accept Chat
router.post('/chat/accept.php', requireAgent, async (req, res) => {
    try {
        const { chat_id } = req.body;
        const session = await ChatSession.findById(chat_id);

        if (!session) return res.status(404).json({ success: false, error: 'Chat not found' });
        if (session.status !== 'waiting') return res.status(400).json({ success: false, error: 'Chat is not waiting' });

        session.status = 'active';
        session.agent_id = req.session.user_id;
        session.agent_name = req.session.name;
        session.updated_at = new Date();
        await session.save();

        await new ChatMessage({
            chat_id: session._id,
            sender_type: 'system',
            sender_name: 'System',
            message: `${req.session.name} has joined the chat.`
        }).save();

        res.json({ success: true, message: 'Chat accepted' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Accept failed' });
    }
});

// Get Messages
router.get('/chat/messages.php', async (req, res) => {
    try {
        const { chat_id, since_id } = req.query;
        const session = await ChatSession.findById(chat_id);

        if (!session) return res.status(404).json({ success: false, error: 'Chat not found' });

        let filter = { chat_id: session._id };
        if (since_id && !isNaN(parseInt(since_id))) {
            filter.id = { $gt: parseInt(since_id) };
        }

        const messages = await ChatMessage.find(filter).sort({ id: 1 }).limit(100);

        const mappedMessages = messages.map(m => ({
            id: m.id,
            sender_role: m.sender_type,
            sender_name: m.sender_name,
            message: m.message,
            is_read: m.is_read || false,
            created_at: m.created_at
        }));

        res.json({
            success: true,
            data: {
                chat: {
                    id: session._id.toString(),
                    status: session.status,
                    customer_name: session.customer_name,
                    agent_name: session.agent_name || null,
                    agent_typing: session.agent_typing ? '1' : '0',
                    customer_typing: session.customer_typing ? '1' : '0',
                    created_at: session.created_at
                },
                messages: mappedMessages
            }
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to fetch messages' });
    }
});

// Send Message
router.post('/chat/send.php', async (req, res) => {
    try {
        const { chat_id, message } = req.body;
        const session = await ChatSession.findById(chat_id);

        if (!session) return res.status(404).json({ success: false, error: 'Chat not found' });
        if (session.status === 'ended') return res.status(400).json({ success: false, error: 'Chat has ended' });

        // Determine sender type
        let sender_type = 'customer';
        let sender_name = req.session.name || session.customer_name || 'Guest';

        if (req.session.user_id && (req.session.role === 'agent' || req.session.role === 'admin')) {
            sender_type = 'agent';
        }

        const newMsg = new ChatMessage({
            chat_id: session._id,
            sender_type,
            sender_id: req.session.user_id ? req.session.user_id.toString() : null,
            sender_name,
            message
        });

        await newMsg.save();

        // Turn off typing indicator
        if (sender_type === 'customer') session.customer_typing = false;
        if (sender_type === 'agent') session.agent_typing = false;

        session.updated_at = new Date();
        await session.save();

        res.json({ success: true, message: 'Message sent' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to send message' });
    }
});

// Typing Indicator
router.post('/chat/typing.php', async (req, res) => {
    try {
        const { chat_id, typing } = req.body;
        const session = await ChatSession.findById(chat_id);

        if (!session) return res.status(404).json({ success: false, error: 'Chat not found' });

        if (req.session.role === 'agent' || req.session.role === 'admin') {
            session.agent_typing = !!typing;
        } else {
            session.customer_typing = !!typing;
        }

        await session.save();
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, error: 'Typing failed' });
    }
});

// End Chat
router.post('/chat/end.php', async (req, res) => {
    try {
        const { chat_id, rating, rating_comment, convert_to_ticket } = req.body;
        const session = await ChatSession.findById(chat_id);

        if (!session) return res.status(404).json({ success: false, error: 'Chat not found' });

        session.status = 'ended';
        session.updated_at = new Date();

        if (rating) session.rating = parseInt(rating);
        if (rating_comment) session.rating_comment = rating_comment;

        await session.save();

        await new ChatMessage({
            chat_id: session._id,
            sender_type: 'system',
            sender_name: 'System',
            message: `Chat ended.`
        }).save();

        // Optional: Convert to ticket
        if (convert_to_ticket && session.customer_id) {
            // Get all messages
            const messages = await ChatMessage.find({ chat_id: session._id }).sort({ id: 1 });
            let chatLog = messages.map(m => `[${m.sender_name}]: ${m.message}`).join('\n');

            const newTicket = new Ticket({
                ticket_number: 'TK-' + Date.now().toString().slice(-6),
                customer_id: session.customer_id,
                agent_id: session.agent_id,
                subject: `Chat Transcript: ${session.subject}`,
                description: `Live chat converted to ticket.\n\n-- Transcript --\n${chatLog}`,
                status: 'open',
                priority: 'medium',
                category: 'General'
            });
            await newTicket.save();
        }

        res.json({ success: true, message: 'Chat ended' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'End chat failed' });
    }
});

module.exports = router;
