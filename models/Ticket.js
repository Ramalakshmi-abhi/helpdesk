const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema({
    ticket_number: { type: String, required: true, unique: true },
    customer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assigned_to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    subject: { type: String, required: true },
    description: { type: String, required: true },
    priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
    status: { type: String, enum: ['open', 'pending', 'resolved', 'closed'], default: 'open' },
    category: { type: String, default: 'General' },
    tags: { type: String, default: null },
    first_response_at: { type: Date, default: null },
    resolved_at: { type: Date, default: null }
}, {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes for common queries and sorting
ticketSchema.index({ status: 1 });
ticketSchema.index({ customer_id: 1, created_at: -1 });
ticketSchema.index({ assigned_to: 1, status: 1 });
ticketSchema.index({ priority: 1 });

module.exports = mongoose.models.Ticket || mongoose.model('Ticket', ticketSchema);
