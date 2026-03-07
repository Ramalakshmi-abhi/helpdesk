const express = require('express');
const router = express.Router();
const Ticket = require('../models/Ticket');
const Message = require('../models/Message');
const User = require('../models/User');

// Middleware to check authentication
const requireAuth = (req, res, next) => {
    if (!req.session.user_id) {
        return res.status(401).json({ success: false, error: 'Unauthorized. Please login.' });
    }
    next();
};

// Create a new ticket (was create-ticket.php)
router.post('/create-ticket.php', requireAuth, async (req, res) => {
    try {
        const { subject, description, priority, category } = req.body;

        // Generate ticket number
        const count = await Ticket.countDocuments();
        const ticketNumber = 'TKT-' + String(count + 1).padStart(6, '0');

        const newTicket = new Ticket({
            ticket_number: ticketNumber,
            customer_id: req.session.user_id,
            subject,
            description,
            priority: priority || 'medium',
            category: category || 'General',
            status: 'open'
        });

        await newTicket.save();

        res.status(201).json({ success: true, message: 'Ticket created successfully', data: { ticket_id: newTicket._id } });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to create ticket' });
    }
});

// Get tickets based on user role (was get-tickets.php)
router.get('/get-tickets.php', requireAuth, async (req, res) => {
    try {
        let filter = {};
        if (req.session.role === 'customer') {
            filter.customer_id = req.session.user_id;
        }

        const status = req.query.status;
        if (status) filter.status = status;

        const priority = req.query.priority;
        if (priority) filter.priority = priority;

        const search = req.query.search;
        if (search) {
            filter.$or = [
                { subject: { $regex: search, $options: 'i' } },
                { ticket_number: { $regex: search, $options: 'i' } }
            ];
        }

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const total = await Ticket.countDocuments(filter);
        const totalPages = Math.ceil(total / limit);

        const tickets = await Ticket.find(filter)
            .populate('customer_id', 'name email avatar')
            .populate('assigned_to', 'name email')
            .sort({ created_at: -1 })
            .skip(skip)
            .limit(limit);

        const formatted = tickets.map(t => ({
            id: t._id,
            ticket_number: t.ticket_number,
            subject: t.subject,
            status: t.status,
            priority: t.priority,
            category: t.category,
            created_at: t.created_at,
            updated_at: t.updated_at || t.created_at,
            customer_name: t.customer_id ? t.customer_id.name : 'Unknown',
            customer_email: t.customer_id ? t.customer_id.email : '',
            customer_avatar: t.customer_id ? t.customer_id.avatar : null,
            agent_name: t.assigned_to ? t.assigned_to.name : null,
            message_count: 0
        }));

        res.json({ success: true, data: { tickets: formatted, total, totalPages, page } });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to fetch tickets' });
    }
});

// Get a single ticket with messages (was get-ticket.php)
router.get('/get-ticket.php', requireAuth, async (req, res) => {
    try {
        const ticketId = req.query.id; // It was a query parameter in PHP
        if (!ticketId) return res.status(400).json({ success: false, error: 'Ticket ID required' });

        const ticket = await Ticket.findById(ticketId)
            .populate('customer_id', 'name email avatar phone department')
            .populate('assigned_to', 'name email avatar');

        if (!ticket) {
            return res.status(404).json({ success: false, error: 'Ticket not found' });
        }

        // Access check
        if (req.session.role === 'customer' && ticket.customer_id._id.toString() !== req.session.user_id.toString()) {
            return res.status(403).json({ success: false, error: 'Access denied' });
        }

        const messages = await Message.find({ ticket_id: ticketId })
            .populate('sender_id', 'name role avatar')
            .sort({ created_at: 1 });

        const ticketData = {
            id: ticket._id,
            ticket_number: ticket.ticket_number,
            subject: ticket.subject,
            description: ticket.description,
            status: ticket.status,
            priority: ticket.priority,
            category: ticket.category,
            created_at: ticket.created_at,
            customer_name: ticket.customer_id.name,
            customer_email: ticket.customer_id.email,
            customer_avatar: ticket.customer_id.avatar,
            customer_phone: ticket.customer_id.phone,
            customer_department: ticket.customer_id.department,
            assigned_name: ticket.assigned_to ? ticket.assigned_to.name : null,
            assigned_avatar: ticket.assigned_to ? ticket.assigned_to.avatar : null,
            tags: ticket.tags
        };

        const formattedMessages = messages.map(m => ({
            id: m._id,
            message: m.message,
            message_type: m.message_type,
            is_internal: m.is_internal,
            created_at: m.created_at,
            sender_name: m.sender_id ? m.sender_id.name : 'Unknown',
            sender_role: m.sender_id ? m.sender_id.role : 'system',
            sender_avatar: m.sender_id ? m.sender_id.avatar : null
        }));

        res.json({ success: true, data: { ticket: ticketData, messages: formattedMessages } });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to fetch ticket details' });
    }
});

// Change status (was change-status.php)
router.post('/change-status.php', requireAuth, async (req, res) => {
    try {
        if (req.session.role === 'customer') {
            return res.status(403).json({ success: false, error: 'Forbidden' });
        }

        const { ticket_id, status, priority } = req.body;
        const ticket = await Ticket.findById(ticket_id);

        if (!ticket) {
            return res.status(404).json({ success: false, error: 'Ticket not found' });
        }

        if (status) ticket.status = status;
        if (priority) ticket.priority = priority;

        if (status === 'resolved' || status === 'closed') {
            ticket.resolved_at = new Date();
        }
        await ticket.save();

        res.json({ success: true, message: 'Updated successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to update' });
    }
});

// Assign ticket (was assign-ticket.php)
router.post('/assign-ticket.php', requireAuth, async (req, res) => {
    try {
        if (req.session.role === 'customer') {
            return res.status(403).json({ success: false, error: 'Forbidden' });
        }

        const { ticket_id, agent_id } = req.body;
        const ticket = await Ticket.findById(ticket_id);

        if (!ticket) {
            return res.status(404).json({ success: false, error: 'Ticket not found' });
        }

        ticket.assigned_to = agent_id;
        await ticket.save();

        res.json({ success: true, message: 'Ticket assigned successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to assign ticket' });
    }
});

// Send message (was send-message.php)
router.post('/send-message.php', requireAuth, async (req, res) => {
    try {
        const { ticket_id, message, is_internal } = req.body;

        const newMessage = new Message({
            ticket_id,
            sender_id: req.session.user_id,
            message,
            message_type: 'reply',
            is_internal: is_internal === true || is_internal === 'true'
        });

        await newMessage.save();

        const ticket = await Ticket.findById(ticket_id);
        if (ticket) {
            if (req.session.role === 'customer') {
                ticket.status = 'open';
            } else {
                if (ticket.status === 'open') ticket.status = 'pending';
                if (!ticket.first_response_at) ticket.first_response_at = new Date();
            }
            await ticket.save();
        }

        res.json({ success: true, message: 'Message sent successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to send message' });
    }
});

module.exports = router;
