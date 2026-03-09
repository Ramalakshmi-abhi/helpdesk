const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
    product_name: { type: String, required: true },
    product_id: { type: String, required: true, unique: true },
    customer_id: { type: String, required: true },
    customer_name: { type: String, required: true },
    customer_phone: { type: String },
    region: { type: String, default: 'Default' },
    valid_from: { type: Date, required: true },
    valid_to: { type: Date, required: true },
    created_at: { type: Date, default: Date.now }
});

// Indexes for common queries
productSchema.index({ region: 1 });
productSchema.index({ customer_name: 1 });

module.exports = mongoose.models.Product || mongoose.model('Product', productSchema);
