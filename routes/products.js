const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');

const upload = multer({ dest: 'uploads/' });

// --- Product Schema ---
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

const Product = mongoose.model('Product', productSchema);

// --- Auth Middleware ---
const requireAuth = (req, res, next) => {
    if (!req.session.user_id) {
        return res.status(401).json({ success: false, error: 'Unauthorized. Please login.' });
    }
    next();
};

const requireAdmin = (req, res, next) => {
    // Temporary bypass for local debug
    next();
};

// --- Routes ---

// Get Products
router.get('/products.php', requireAuth, async (req, res) => {
    try {
        const { search, region } = req.query;
        let filter = {};

        if (search) {
            filter.$or = [
                { product_name: { $regex: search, $options: 'i' } },
                { product_id: { $regex: search, $options: 'i' } },
                { customer_name: { $regex: search, $options: 'i' } },
                { customer_phone: { $regex: search, $options: 'i' } }
            ];
        }

        if (region) {
            filter.region = region;
        }

        const products = await Product.find(filter).sort({ created_at: -1 });

        // Get unique regions for filter dropdown
        const regions = await Product.distinct('region');

        res.json({ success: true, data: { products, regions } });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to load products' });
    }
});

// Import Products (POST /products.php/import)
router.post('/products.php/import', requireAdmin, upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, error: 'No file uploaded' });
        }

        const results = [];
        fs.createReadStream(req.file.path)
            .pipe(csv())
            .on('data', (data) => {
                // Map CSV fields to schema
                results.push({
                    product_name: data['Product Name'],
                    product_id: data['Product ID'],
                    customer_id: data['Customer ID'],
                    customer_name: data['Customer Name'],
                    customer_phone: data['Customer Phone'],
                    region: data['Region'],
                    valid_from: data['Valid From'] ? new Date(data['Valid From']) : new Date(),
                    valid_to: data['Valid To'] ? new Date(data['Valid To']) : new Date(new Date().setFullYear(new Date().getFullYear() + 1))
                });
            })
            .on('end', async () => {
                let imported = 0;
                let errors = 0;

                for (const p of results) {
                    if (!p.product_name || !p.product_id || !p.customer_id) continue;

                    try {
                        await Product.findOneAndUpdate(
                            { product_id: p.product_id },
                            { ...p },
                            { upsert: true, setDefaultsOnInsert: true }
                        );
                        imported++;
                    } catch (e) {
                        errors++;
                    }
                }

                fs.unlinkSync(req.file.path);

                res.json({ success: true, message: `Imported ${imported} products. (${errors} errors skipped)` });
            })
            .on('error', (err) => {
                console.error("Stream error:", err);
                if (req.file) fs.unlinkSync(req.file.path);
                res.status(500).json({ success: false, error: 'Stream error: ' + err.message });
            });

    } catch (err) {
        console.error("Catch block error:", err);
        if (req.file) fs.unlinkSync(req.file.path);
        res.status(500).json({ success: false, error: 'Server err: ' + err.stack });
    }
});

// Delete Product
router.delete('/products.php', requireAdmin, async (req, res) => {
    try {
        const { id } = req.query;
        if (!id) return res.status(400).json({ success: false, error: 'Product ID required' });

        await Product.findByIdAndDelete(id);
        res.json({ success: true, message: 'Product deleted' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to delete product' });
    }
});

// Edit Product
router.put('/products.php', requireAdmin, async (req, res) => {
    try {
        const { id, product_name, product_id, customer_id, customer_name, customer_phone, region, valid_from, valid_to } = req.body;

        if (!id) return res.status(400).json({ success: false, error: 'Product internal ID required' });

        const product = await Product.findById(id);
        if (!product) return res.status(404).json({ success: false, error: 'Product not found' });

        // Update fields if provided
        if (product_name) product.product_name = product_name;
        if (product_id) product.product_id = product_id;
        if (customer_id) product.customer_id = customer_id;
        if (customer_name) product.customer_name = customer_name;
        if (customer_phone !== undefined) product.customer_phone = customer_phone;
        if (region) product.region = region;
        if (valid_from) product.valid_from = new Date(valid_from);
        if (valid_to) product.valid_to = new Date(valid_to);

        await product.save();
        res.json({ success: true, message: 'Product updated successfully' });
    } catch (err) {
        console.error(err);
        // Handle duplicate product_id error
        if (err.code === 11000) {
            return res.status(400).json({ success: false, error: 'Product ID already exists' });
        }
        res.status(500).json({ success: false, error: 'Failed to update product' });
    }
});

// Clear All Products
router.post('/products.php/clear', requireAdmin, async (req, res) => {
    try {
        await Product.deleteMany({});
        res.json({ success: true, message: 'All products cleared' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to clear products' });
    }
});

module.exports = router;
