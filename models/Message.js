const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
    ticket_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true },
    sender_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    message: { type: String, required: true },
    message_type: { type: String, enum: ['reply', 'note', 'system'], default: 'reply' },
    is_internal: { type: Boolean, default: false }
}, {
    timestamps: { createdAt: 'created_at', updatedAt: false }
});

module.exports = mongoose.models.Message || mongoose.model('Message', messageSchema);
