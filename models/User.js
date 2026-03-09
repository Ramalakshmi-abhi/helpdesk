const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['admin', 'agent', 'customer'], default: 'customer' },
    avatar: { type: String, default: null },
    phone: { type: String, default: null },
    department: { type: String, default: null },
    is_active: { type: Boolean, default: true },
    last_login: { type: Date, default: null }
}, {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes for common queries
userSchema.index({ role: 1 });
userSchema.index({ is_active: 1 });

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
