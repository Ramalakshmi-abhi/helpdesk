const express = require('express');
const router = express.Router();
const Ticket = require('../models/Ticket');
const User = require('../models/User');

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

// Analytics Data (was analytics.php)
router.get('/analytics.php', requireAuth, async (req, res) => {
    try {
        const totalTickets = await Ticket.countDocuments();
        const openTickets = await Ticket.countDocuments({ status: 'open' });
        const pendingTickets = await Ticket.countDocuments({ status: 'pending' });
        const resolvedTickets = await Ticket.countDocuments({ status: { $in: ['resolved', 'closed'] } });

        const activeAgentsCount = await User.countDocuments({ role: 'agent', is_active: true });

        // Calculate average resolution time just based on resolved minus created.
        const resolvedTicketsList = await Ticket.find({ status: { $in: ['resolved', 'closed'] }, resolved_at: { $ne: null } });
        let totalHours = 0;
        resolvedTicketsList.forEach(t => {
            const diffMs = new Date(t.resolved_at) - new Date(t.created_at);
            totalHours += diffMs / (1000 * 60 * 60);
        });
        const avg_resolution_hours = resolvedTicketsList.length ? Math.round(totalHours / resolvedTicketsList.length) : 0;

        // Dummy last 7 days chart (could aggregate via MongoDB but keeping it simple for now)
        const last_7_days = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const dStr = d.toISOString().slice(0, 10);
            const count = await Ticket.countDocuments({
                created_at: {
                    $gte: new Date(d.setHours(0, 0, 0, 0)),
                    $lt: new Date(d.setHours(23, 59, 59, 999))
                }
            });
            last_7_days.push({ d: dStr, cnt: count });
        }

        const recent_tickets = await Ticket.find()
            .populate('customer_id', 'name email')
            .sort({ created_at: -1 })
            .limit(5);

        const recentFormatted = recent_tickets.map(t => ({
            id: t._id,
            ticket_number: t.ticket_number,
            subject: t.subject,
            status: t.status,
            priority: t.priority,
            customer_name: t.customer_id ? t.customer_id.name : 'Unknown'
        }));

        res.json({
            success: true,
            data: {
                tickets: {
                    total: totalTickets,
                    open: openTickets,
                    pending: pendingTickets,
                    resolved: resolvedTickets,
                    closed: await Ticket.countDocuments({ status: 'closed' })
                },
                active_agents: activeAgentsCount,
                avg_resolution_hours: avg_resolution_hours,
                last_7_days: last_7_days,
                top_agents: [], // To be implemented with aggregation if needed
                recent_tickets: recentFormatted
            }
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to fetch analytics' });
    }
});

module.exports = router;
