const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');

// POST /api/orders (Authenticated)
exports.createOrder = async (req, res, next) => {
  try {
    const { product_id, quantity } = req.body;

    // 1. Validate product_id
    if (!product_id || !mongoose.Types.ObjectId.isValid(product_id)) {
      const error = new Error('A valid product_id is required.');
      error.statusCode = 400;
      return next(error);
    }

    // 2. Validate quantity is an integer >= 1
    const parsedQuantity = Number(quantity);
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      const error = new Error('Order quantity must be an integer of at least 1.');
      error.statusCode = 400;
      return next(error);
    }

    // 3. Check product existence
    const product = await Product.findById(product_id);
    if (!product) {
      const error = new Error('Product not found.');
      error.statusCode = 404;
      return next(error);
    }

    // 4. Atomically verify stock and decrement quantity
    const updatedProduct = await Product.findOneAndUpdate(
      { _id: product_id, quantity: { $gte: parsedQuantity } },
      { $inc: { quantity: -parsedQuantity } },
      { new: true }
    );

    if (!updatedProduct) {
      const error = new Error(
        `Insufficient stock. Only ${product.quantity} unit(s) available.`
      );
      error.statusCode = 400;
      return next(error);
    }

    // 5. Server-side total calculation (ignore any client-supplied total_amount)
    const unitPrice = Math.max(0, product.price - (product.discount || 0));
    const total_amount = Number((unitPrice * parsedQuantity).toFixed(2));

    // 6. Save order with authenticated user's ID
    const order = await Order.create({
      user_id: req.user._id,
      product_id: product._id,
      quantity: parsedQuantity,
      total_amount,
    });

    res.status(201).json({
      success: true,
      message: 'Order placed successfully.',
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/orders (Authenticated - Current user's orders only)
exports.getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ user_id: req.user._id })
      .populate('product_id', 'name category price sku discount')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error) {
    next(error);
  }
};