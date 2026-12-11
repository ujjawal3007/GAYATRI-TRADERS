const Razorpay = require('razorpay');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const Order = require('../model/order.model');
const { CheckoutValidationError, validateCheckout } = require('../utilis/validateCheckout');

function isValidRazorpaySignature(orderId, paymentId, signature, keySecret) {
  if (
    typeof orderId !== 'string' ||
    typeof paymentId !== 'string' ||
    typeof signature !== 'string' ||
    !/^[a-f\d]{64}$/i.test(signature)
  ) {
    return false;
  }
  const expected = crypto.createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest();
  const received = Buffer.from(signature, 'hex');
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

function isValidWebhookSignature(rawBody, signature, webhookSecret) {
  if (
    !Buffer.isBuffer(rawBody) ||
    typeof signature !== 'string' ||
    !/^[a-f\d]{64}$/i.test(signature) ||
    typeof webhookSecret !== 'string' ||
    !webhookSecret
  ) {
    return false;
  }
  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest();
  const received = Buffer.from(signature, 'hex');
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

function isMatchingRazorpayPayment(payment, order) {
  return Boolean(
    payment &&
    order &&
    payment.id &&
    payment.order_id === order.razorpayOrderId &&
    payment.currency === 'INR' &&
    Number.isSafeInteger(payment.amount) &&
    payment.amount === Math.round(order.totalAmount * 100)
  );
}

function isCapturedRazorpayPayment(payment, paymentId, order) {
  return Boolean(
    payment &&
    payment.id === paymentId &&
    payment.status === 'captured' &&
    isMatchingRazorpayPayment(payment, order)
  );
}

function getRazorpayClient() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

async function markOrderPaid(order, payment) {
  const updatedOrder = await Order.findOneAndUpdate(
    {
      _id: order._id,
      paymentMethod: 'ONLINE',
      razorpayOrderId: payment.order_id,
      paymentStatus: { $ne: 'paid' }
    },
    { $set: { paymentStatus: 'paid', paymentId: payment.id } },
    { new: true, runValidators: true }
  );
  if (updatedOrder) return { order: updatedOrder, duplicate: false };

  const currentOrder = await Order.findById(order._id).select('paymentStatus paymentId');
  if (currentOrder?.paymentStatus === 'paid' && currentOrder.paymentId === payment.id) {
    return { order: currentOrder, duplicate: true };
  }
  return null;
}

const createdOrder = async (req, res) => {
  const razorpay = getRazorpayClient();
  if (!razorpay) {
    return res.status(503).json({ success: false, message: 'Online payment is not configured.' });
  }

  try {
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    const checkout = validateCheckout({ ...body, paymentMethod: 'ONLINE' });
    const amount = Math.round(checkout.totalAmount * 100);
    if (!Number.isSafeInteger(amount) || amount < 1) {
      return res.status(400).json({ success: false, message: 'Order amount is invalid.' });
    }

    const receipt = crypto.randomBytes(12).toString('hex');
    const paymentOrder = await razorpay.orders.create({
      amount,
      currency: 'INR',
      receipt
    });

    const order = await Order.create({
      user: req.user?._id || null,
      customerEmail: checkout.customerEmail,
      items: checkout.items,
      totalAmount: checkout.totalAmount,
      address: checkout.address,
      paymentMethod: 'ONLINE',
      paymentStatus: 'pending',
      status: 'pending',
      razorpayOrderId: paymentOrder.id
    });

    return res.status(201).json({
      success: true,
      orderId: order._id,
      razorpayOrderId: paymentOrder.id,
      keyId: process.env.RAZORPAY_KEY_ID,
      amount: paymentOrder.amount,
      currency: paymentOrder.currency
    });
  } catch (error) {
    if (error instanceof CheckoutValidationError) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    console.error('Could not create online payment order:', error);
    return res.status(502).json({ success: false, message: 'Could not start online payment.' });
  }
};

const verifyPayment = async (req, res) => {
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  const {
    orderId,
    razorpay_order_id: razorpayOrderId,
    razorpay_payment_id: razorpayPaymentId,
    razorpay_signature: razorpaySignature
  } = body;
  const razorpay = getRazorpayClient();
  if (!razorpay) {
    return res.status(503).json({ success: false, message: 'Online payment verification is not configured.' });
  }
  if (
    typeof orderId !== 'string' ||
    typeof razorpayOrderId !== 'string' ||
    typeof razorpayPaymentId !== 'string' ||
    typeof razorpaySignature !== 'string'
  ) {
    return res.status(400).json({ success: false, message: 'Payment verification details are invalid.' });
  }
  if (!isValidRazorpaySignature(
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    process.env.RAZORPAY_KEY_SECRET
  )) {
    return res.status(400).json({ success: false, message: 'Payment signature verification failed.' });
  }
  if (!mongoose.isValidObjectId(orderId)) {
    return res.status(400).json({ success: false, message: 'Order reference is invalid.' });
  }

  try {
    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
    if (
      order.paymentMethod !== 'ONLINE' ||
      order.razorpayOrderId !== razorpayOrderId
    ) {
      return res.status(400).json({ success: false, message: 'Payment does not match this order.' });
    }
    if (order.paymentStatus === 'paid') {
      if (order.paymentId === razorpayPaymentId) {
        return res.status(200).json({ success: true, orderId: order._id });
      }
      return res.status(409).json({ success: false, message: 'This order has already been paid.' });
    }

    const payment = await razorpay.payments.fetch(razorpayPaymentId);
    if (!isCapturedRazorpayPayment(payment, razorpayPaymentId, order)) {
      return res.status(400).json({
        success: false,
        message: 'Payment is not captured or does not match the order.'
      });
    }

    const result = await markOrderPaid(order, payment);
    if (!result) {
      return res.status(409).json({ success: false, message: 'This order has already been paid.' });
    }
    return res.status(200).json({ success: true, orderId: result.order._id });
  } catch (error) {
    console.error('Could not verify online payment:', error);
    return res.status(502).json({ success: false, message: 'Could not confirm payment.' });
  }
};

const razorpayWebhook = async (req, res) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return res.status(503).json({ message: 'Payment webhook is not configured.' });
  }

  const signature = req.get('x-razorpay-signature');
  if (!isValidWebhookSignature(req.rawBody, signature, webhookSecret)) {
    return res.status(400).json({ message: 'Payment webhook signature is invalid.' });
  }

  const event = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  if (!['payment.captured', 'payment.failed'].includes(event.event)) {
    return res.status(200).json({ received: true, ignored: true });
  }

  const payment = event.payload?.payment?.entity;
  if (
    !payment ||
    typeof payment.id !== 'string' ||
    typeof payment.order_id !== 'string' ||
    !['payment.captured', 'payment.failed'].includes(event.event) ||
    (event.event === 'payment.captured' && payment.status !== 'captured') ||
    (event.event === 'payment.failed' && payment.status !== 'failed')
  ) {
    return res.status(400).json({ message: 'Payment webhook payload is invalid.' });
  }

  try {
    const order = await Order.findOne({
      razorpayOrderId: payment.order_id,
      paymentMethod: 'ONLINE'
    });
    if (!order) {
      console.error('Razorpay webhook references an unknown order:', payment.order_id);
      return res.status(500).json({ message: 'Payment order is not available yet.' });
    }
    if (!isMatchingRazorpayPayment(payment, order)) {
      console.error('Razorpay webhook does not match stored order:', payment.order_id);
      return res.status(400).json({ message: 'Payment webhook does not match the order.' });
    }

    if (event.event === 'payment.captured') {
      const result = await markOrderPaid(order, payment);
      if (!result) {
        console.error('Razorpay reported a second payment for a paid order:', payment.order_id);
      }
    } else {
      await Order.updateOne(
        { _id: order._id, paymentStatus: { $ne: 'paid' } },
        { $set: { paymentStatus: 'failed', paymentId: payment.id } }
      );
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    console.error('Could not process Razorpay webhook:', error);
    return res.status(500).json({ message: 'Could not process payment webhook.' });
  }
};

module.exports = {
  createdOrder,
  verifyPayment,
  razorpayWebhook,
  isValidRazorpaySignature,
  isValidWebhookSignature,
  isMatchingRazorpayPayment,
  isCapturedRazorpayPayment
};
