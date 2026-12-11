const mongoose = require('mongoose');
const Order = require('../model/order.model');
const sendEmail = require('../utilis/sendEmail');
const { CheckoutValidationError, validateCheckout } = require('../utilis/validateCheckout');
const { parsePagination, setPaginationHeaders } = require('../utilis/pagination');

const ORDER_STATUSES = new Set(['pending', 'shipped', 'delivered', 'cancelled']);

const createOrder = async (req, res) => {
  let checkout;
  try {
    checkout = validateCheckout({ ...req.body, paymentMethod: 'COD' });
    const order = await Order.create({
      user: req.user?._id || null,
      customerEmail: checkout.customerEmail,
      items: checkout.items,
      totalAmount: checkout.totalAmount,
      address: checkout.address,
      paymentMethod: 'COD',
      paymentStatus: 'pending',
      status: 'pending'
    });

    try {
      await sendEmail(
        checkout.customerEmail,
        'Order Confirmed - Gayatri Traders',
        `Your order ${order._id} is confirmed. Total: ₹${order.totalAmount}. We will contact you about delivery.`
      );
    } catch (emailError) {
      console.error('Order confirmation email failed:', emailError.message);
    }

    return res.status(201).json({
      success: true,
      message: 'Order received. The team will confirm delivery details.',
      orderId: order._id,
      totalAmount: order.totalAmount
    });
  } catch (error) {
    if (error instanceof CheckoutValidationError) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    console.error('Could not create COD order:', error);
    return res.status(500).json({ success: false, message: 'Could not save your order.' });
  }
};

const trackOrder = async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!mongoose.Types.ObjectId.isValid(orderId) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return res.status(400).json({ message: 'Enter a valid order reference and checkout email.' });
  }

  try {
    const order = await Order.findOne({ _id: orderId, customerEmail: email })
      .select('_id status paymentStatus paymentMethod totalAmount createdAt items.name items.weight items.quantity');
    if (!order) return res.status(404).json({ message: 'No order matched that reference and email.' });

    return res.json({
      order: {
        orderId: String(order._id),
        status: order.status,
        paymentStatus: order.paymentStatus,
        paymentMethod: order.paymentMethod,
        totalAmount: order.totalAmount,
        createdAt: order.createdAt,
        items: order.items.map(({ name, weight, quantity }) => ({ name, weight, quantity }))
      }
    });
  } catch (error) {
    console.error('Could not track order:', error.message);
    return res.status(500).json({ message: 'Could not look up this order.' });
  }
};

const myOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .populate('items.productId', 'name price')
      .sort({ createdAt: -1 })
      .limit(100);
    return res.json(orders);
  } catch (error) {
    console.error('Could not fetch user orders:', error);
    return res.status(500).json({ message: 'Could not fetch orders.' });
  }
};

const getOrders = async (req, res) => {
  const pagination = parsePagination(req.query, { defaultLimit: 500, maxLimit: 500 });
  if (!pagination) {
    return res.status(400).json({ message: 'Page and limit must be positive integers.' });
  }

  try {
    const [orders, total] = await Promise.all([
      Order.find({})
        .populate('user', 'name email')
        .populate('items.productId', 'name price')
        .sort({ createdAt: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit),
      Order.countDocuments({})
    ]);
    setPaginationHeaders(res, pagination, total);
    return res.json(orders);
  } catch (error) {
    console.error('Could not fetch orders:', error);
    return res.status(500).json({ message: 'Could not fetch orders.' });
  }
};

const updateOrderStatus = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Order reference is invalid.' });
  }
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  const { status } = body;
  if (!ORDER_STATUSES.has(status)) {
    return res.status(400).json({ success: false, message: 'Choose a valid order status.' });
  }

  try {
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
    return res.status(200).json({ success: true, order });
  } catch (error) {
    console.error('Could not update order status:', error);
    return res.status(500).json({ success: false, message: 'Could not update order status.' });
  }
};

module.exports = { createOrder, trackOrder, myOrders, getOrders, updateOrderStatus };
