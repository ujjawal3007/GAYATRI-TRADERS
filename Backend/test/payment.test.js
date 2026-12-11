const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const Order = require('../model/order.model');
const {
  isValidRazorpaySignature,
  isValidWebhookSignature,
  isMatchingRazorpayPayment,
  isCapturedRazorpayPayment,
  razorpayWebhook
} = require('../controller/paymentcontroller');

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test('Razorpay signatures are verified against the order and payment identifiers', () => {
  const secret = 'test-secret';
  const orderId = 'order_test';
  const paymentId = 'payment_test';
  const signature = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');

  assert.equal(isValidRazorpaySignature(orderId, paymentId, signature, secret), true);
  assert.equal(isValidRazorpaySignature(orderId, 'another_payment', signature, secret), false);
  assert.equal(isValidRazorpaySignature(orderId, paymentId, 'not-a-signature', secret), false);
});

test('Razorpay webhook signatures authenticate the exact raw request body', () => {
  const secret = 'webhook-secret';
  const rawBody = Buffer.from('{"event":"payment.captured"}');
  const signature = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

  assert.equal(isValidWebhookSignature(rawBody, signature, secret), true);
  assert.equal(isValidWebhookSignature(Buffer.from(`${rawBody.toString()} `), signature, secret), false);
  assert.equal(isValidWebhookSignature(rawBody, signature, ''), false);
});

test('Razorpay payment must be captured and match stored order amount and currency', () => {
  const order = { razorpayOrderId: 'order_123', totalAmount: 800 };
  const payment = {
    id: 'payment_123',
    order_id: 'order_123',
    amount: 80000,
    currency: 'INR',
    status: 'captured'
  };

  assert.equal(isMatchingRazorpayPayment(payment, order), true);
  assert.equal(isCapturedRazorpayPayment(payment, payment.id, order), true);
  assert.equal(isCapturedRazorpayPayment({ ...payment, status: 'authorized' }, payment.id, order), false);
  assert.equal(isMatchingRazorpayPayment({ ...payment, amount: 1 }, order), false);
  assert.equal(isMatchingRazorpayPayment({ ...payment, currency: 'USD' }, order), false);
});

test('valid captured payment webhooks update an unpaid matching order', async (t) => {
  const originalFindOne = Order.findOne;
  const originalFindOneAndUpdate = Order.findOneAndUpdate;
  const originalSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  t.after(() => {
    Order.findOne = originalFindOne;
    Order.findOneAndUpdate = originalFindOneAndUpdate;
    if (originalSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = originalSecret;
  });

  process.env.RAZORPAY_WEBHOOK_SECRET = 'test-webhook-secret';
  const order = {
    _id: '64b64c7f1a2b3c4d5e6f7890',
    razorpayOrderId: 'order_123',
    totalAmount: 800,
    paymentMethod: 'ONLINE',
    paymentStatus: 'pending'
  };
  const payment = {
    id: 'payment_123',
    order_id: order.razorpayOrderId,
    amount: 80000,
    currency: 'INR',
    status: 'captured'
  };
  const rawBody = Buffer.from(JSON.stringify({
    event: 'payment.captured',
    payload: { payment: { entity: payment } }
  }));
  const signature = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');
  Order.findOne = async () => order;
  Order.findOneAndUpdate = async (filter, update) => {
    assert.equal(filter.paymentStatus.$ne, 'paid');
    assert.equal(update.$set.paymentStatus, 'paid');
    assert.equal(update.$set.paymentId, payment.id);
    return { ...order, ...update.$set };
  };
  const req = {
    rawBody,
    body: JSON.parse(rawBody.toString()),
    get: (name) => name === 'x-razorpay-signature' ? signature : undefined
  };
  const res = createResponse();

  await razorpayWebhook(req, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { received: true });
});
