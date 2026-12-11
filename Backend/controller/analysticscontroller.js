const crypto = require('node:crypto');
const mongoose = require('mongoose');
const Order = require('../model/order.model');
const Product = require('../model/product.model');
const { parsePagination, setPaginationHeaders } = require('../utilis/pagination');

function logRequestError(operation, error) {
  console.error(`${operation}:`, error);
}

function isValidDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// 1. Complete Dashboard Overview + Low Stock Alert
exports.getDashboardOverview = async (req, res) => {
  try {
    const overallStats = await Order.aggregate([
      { $match: { status: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: null,
          totalCollectedRevenue: {
            $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$totalAmount', 0] }
          },
          pendingRevenue: {
            $sum: { $cond: [{ $eq: ['$paymentStatus', 'pending'] }, '$totalAmount', 0] }
          },
          totalOrders: { $sum: 1 },
          deliveredOrders: {
            $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] }
          }
        }
      }
    ]);

    const monthlyTrend = await Order.aggregate([
      { $match: { paymentStatus: 'paid', status: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
          revenue: { $sum: '$totalAmount' }
        }
      },
      { $sort: { '_id.year': -1, '_id.month': -1 } },
      { $limit: 6 },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    const lowStockProducts = await Product.find({ stock: { $lt: 20 } }).select('name stock price');

    const recentOrders = await Order.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .select('address customerEmail items totalAmount paymentMethod paymentStatus status createdAt');

    const stats = overallStats[0] || {
      totalCollectedRevenue: 0,
      pendingRevenue: 0,
      totalOrders: 0,
      deliveredOrders: 0
    };

    res.status(200).json({
      success: true,
      stats,
      monthlyTrend,
      lowStockProducts,
      recentOrders
    });
  } catch (error) {
    logRequestError('Could not load analytics dashboard', error);
    res.status(500).json({ success: false, message: 'Could not load the dashboard.' });
  }
};

// 2. Revenue Collection Report
exports.getRevenueCollection = async (req, res) => {
  try {
    const { paymentStatus, startDate, endDate } = req.query;
    const query = { status: { $ne: 'cancelled' } };

    if (paymentStatus && !['paid', 'pending', 'failed'].includes(paymentStatus)) {
      return res.status(400).json({ success: false, message: 'Choose a valid payment status.' });
    }
    if (paymentStatus) query.paymentStatus = paymentStatus;
    if (Boolean(startDate) !== Boolean(endDate)) {
      return res.status(400).json({ success: false, message: 'Provide both start and end dates.' });
    }
    if (startDate && endDate) {
      if (!isValidDateOnly(startDate) || !isValidDateOnly(endDate) || startDate > endDate) {
        return res.status(400).json({ success: false, message: 'Choose a valid date range.' });
      }
      query.createdAt = {
        $gte: new Date(`${startDate}T00:00:00.000Z`),
        $lte: new Date(`${endDate}T23:59:59.999Z`)
      };
    }

    const pagination = parsePagination(req.query, { defaultLimit: 500, maxLimit: 500 });
    if (!pagination) {
      return res.status(400).json({ success: false, message: 'Page and limit must be positive integers.' });
    }
    const [transactions, total] = await Promise.all([
      Order.find(query)
        .sort({ createdAt: -1 })
        .select('address customerEmail items totalAmount paymentMethod paymentStatus status createdAt')
        .skip(pagination.skip)
        .limit(pagination.limit),
      Order.countDocuments(query)
    ]);

    setPaginationHeaders(res, pagination, total);
    res.status(200).json({ success: true, transactions });
  } catch (error) {
    logRequestError('Could not load revenue report', error);
    res.status(500).json({ success: false, message: 'Could not load the revenue report.' });
  }
};

// 3. Collect COD Payment (Mark Paid)
exports.markPaymentCollected = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Order reference is invalid.' });
  }

  try {
    const order = await Order.findOneAndUpdate(
      {
        _id: req.params.id,
        paymentMethod: 'COD',
        status: { $ne: 'cancelled' },
        paymentStatus: { $ne: 'paid' }
      },
      {
        $set: {
          paymentStatus: 'paid',
          paymentId: `COD_PAID_${crypto.randomBytes(12).toString('hex')}`
        }
      },
      { new: true, runValidators: true }
    );
    if (order) {
      return res.status(200).json({ success: true, message: 'COD payment collected.', order });
    }

    const currentOrder = await Order.findById(req.params.id).select('paymentMethod status paymentStatus');
    if (!currentOrder) return res.status(404).json({ success: false, message: 'Order not found.' });
    if (currentOrder.paymentMethod !== 'COD') {
      return res.status(400).json({ success: false, message: 'Only COD orders can be collected here.' });
    }
    if (currentOrder.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Cancelled orders cannot be collected.' });
    }
    if (currentOrder.paymentStatus === 'paid') {
      return res.status(409).json({ success: false, message: 'This order is already paid.' });
    }
  } catch (error) {
    logRequestError('Could not record COD payment collection', error);
    res.status(500).json({ success: false, message: 'Could not record payment collection.' });
  }
};

// 4. Update Order Delivery Status
exports.updateOrderStatus = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Order reference is invalid.' });
  }
  try {
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    const { status } = body;
    if (!['pending', 'shipped', 'delivered', 'cancelled'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Choose a valid order status.' });
    }
    const order = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true, runValidators: true });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
    res.status(200).json({ success: true, message: `Order status updated to ${status}`, order });
  } catch (error) {
    logRequestError('Could not update order delivery status', error);
    res.status(500).json({ success: false, message: 'Could not update order status.' });
  }
};
