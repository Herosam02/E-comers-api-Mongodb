// routes/products.js
const express = require('express');
const Product = require('../models/Product');
const { authMiddleware, adminOnly } = require('../middleware/auth');

const router = express.Router();

// Public: list products with basic query options
router.get('/', async (req, res) => {
  try {
    const { q, category, limit = 50 } = req.query;
    const filter = {};
    if (q) filter.name = { $regex: q, $options: 'i' };
    if (category) filter.category = category;
    const products = await Product.find(filter).limit(parseInt(limit));
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Public: get product by id
router.get('/:id', async (req, res) => {
  try {
    const p = await Product.findById(req.params.id);
    if (!p) return res.status(404).json({ message: 'Product not found' });
    res.json(p);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: create product
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { name, description, price = 0, stock = 0, category, image_url } = req.body;
    const product = await Product.create({ name, description, price, stock, category, image_url });
    res.status(201).json(product);
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// Admin: update product
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const updated = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!updated) return res.status(404).json({ message: 'Product not found' });
    res.json(updated);
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// Admin: delete product
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const removed = await Product.findByIdAndDelete(req.params.id);
    if (!removed) return res.status(404).json({ message: 'Product not found' });
    res.json({ message: 'Product deleted' });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

module.exports = router;
