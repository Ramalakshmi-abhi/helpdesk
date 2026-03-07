const express = require('express');
const router = express.Router();
// For simplicity, we can mock the KB or implement a schema. Let's return mocked data for now to get it running quickly.

router.get('/knowledge-base.php', (req, res) => {
    try {
        const { search, category, id } = req.query;
        let articles = [
            {
                id: 1,
                title: 'Getting Started with GenDesk Support',
                content: '<h2>Welcome to GenDesk Support</h2><p>GenDesk is a powerful customer support platform.</p><h3>How to Create a Ticket</h3><ol><li>Log in to your customer account</li><li>Click on "New Ticket" button</li><li>Fill in the subject and description</li><li>Select priority level</li><li>Submit your ticket</li></ol><p>Our support team will respond within 24 hours.</p>',
                category: 'Getting Started',
                views: 120,
                created_at: new Date().toISOString()
            },
            {
                id: 2,
                title: 'How to Track Your Ticket Status',
                content: '<h2>Ticket Status Guide</h2><p>Understanding ticket statuses helps you track...</p>',
                category: 'Ticket Management',
                views: 85,
                created_at: new Date().toISOString()
            }
        ];

        if (id) {
            const article = articles.find(a => a.id == id);
            if (!article) return res.status(404).json({ success: false, error: 'Article not found' });
            return res.json({ success: true, data: { article } });
        }

        if (category) {
            articles = articles.filter(a => a.category === category);
        }

        if (search) {
            const q = search.toLowerCase();
            articles = articles.filter(a => a.title.toLowerCase().includes(q) || a.content.toLowerCase().includes(q));
        }

        res.json({
            success: true,
            data: {
                articles,
                categories: ['Getting Started', 'Ticket Management', 'File Management', 'Security']
            }
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to fetch KB' });
    }
});

module.exports = router;
