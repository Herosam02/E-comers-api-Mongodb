// routes/cart.js
const express = require('express');
const User = require('../models/User');
const Product = require('../models/Product');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get current user's cart (populated)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate('cart.product');
    res.json(user.cart);
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// Add item to cart or increase quantity
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body;
    if (!productId) return res.status(400).json({ message: 'productId is required' });

    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (product.stock < quantity) return res.status(400).json({ message: 'Not enough stock' });

    const user = await User.findById(req.user._id);
    const existing = user.cart.find(i => i.product.toString() === productId);
    if (existing) {
      existing.quantity = Math.min(product.stock, existing.quantity + quantity);
    } else {
      user.cart.push({ product: productId, quantity });
    }
    await user.save();
    await user.populate('cart.product');
    res.json(user.cart);
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// Update quantity for item
router.put('/', authMiddleware, async (req, res) => {
  try {
    const { productId, quantity } = req.body;
    if (!productId || typeof quantity !== 'number') return res.status(400).json({ message: 'productId and quantity required' });

    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (product.stock < quantity) return res.status(400).json({ message: 'Not enough stock' });

    const user = await User.findById(req.user._id);
    const item = user.cart.find(i => i.product.toString() === productId);
    if (!item) return res.status(404).json({ message: 'Item not in cart' });

    item.quantity = quantity;
    await user.save();
    await user.populate('cart.product');
    res.json(user.cart);
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// Remove item from cart
router.delete('/:productId', authMiddleware, async (req, res) => {
  try {
    const { productId } = req.params;
    const user = await User.findById(req.user._id);
    user.cart = user.cart.filter(i => i.product.toString() !== productId);
    await user.save();
    await user.populate('cart.product');
    res.json(user.cart);
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

module.exports = router;
