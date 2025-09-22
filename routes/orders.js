// routes/orders.js
const express = require('express');
const { authMiddleware, adminOnly } = require('../middleware/auth');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');

const router = express.Router();

// Create order from user's cart
router.post('/', authMiddleware, async (req, res) => {
  try {
    // Use cart by default. You can extend to accept custom product list in body.
    const user = await User.findById(req.user._id).populate('cart.product');
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!user.cart.length) return res.status(400).json({ message: 'Cart is empty' });

    // Check stock
    for (const item of user.cart) {
      if (item.product.stock < item.quantity) {
        return res.status(400).json({ message: `Not enough stock for ${item.product.name}` });
      }
    }

    // Build order products and compute total
    const orderProducts = user.cart.map(item => ({
      product: item.product._id,
      quantity: item.quantity,
      price: item.product.price
    }));
    const total = orderProducts.reduce((s, p) => s + p.price * p.quantity, 0);

    // Decrement product stock atomically-ish
    for (const item of user.cart) {
      const p = await Product.findById(item.product._id);
      p.stock = p.stock - item.quantity;
      if (p.stock < 0) return res.status(400).json({ message: `Insufficient stock for ${p.name}` });
      await p.save();
    }

    const order = await Order.create({
      user: user._id,
      products: orderProducts,
      total_price: total
    });

    // Clear user's cart
    user.cart = [];
    await user.save();

    res.status(201).json(order);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Get orders: if admin -> all, else user's orders
router.get('/', authMiddleware, async (req, res) => {
  try {
    if (req.user.role === 'admin') {
      const all = await Order.find().populate('user', 'username email').populate('products.product');
      return res.json(all);
    }
    const userOrders = await Order.find({ user: req.user._id }).populate('products.product');
    res.json(userOrders);
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// Get specific order (user can only view own order)
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate('products.product').populate('user', 'username email');
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (req.user.role !== 'admin' && order.user._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    res.json(order);
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// Admin: update order status
router.put('/:id/status', authMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    if (!status) return res.status(400).json({ message: 'status required' });
    const order = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!order) return res.status(404).json({ message: 'Order not found' });
    res.json(order);
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

module.exports = router;
