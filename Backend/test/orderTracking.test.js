const test = require('node:test');
const assert = require('node:assert/strict');
const Order = require('../model/order.model');
const { trackOrder } = require('../controller/ordercontroller');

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

test('order tracking validates the order reference and checkout email', async (t) => {
  const originalFindOne = Order.findOne;
  t.after(() => { Order.findOne = originalFindOne; });
  let queried = false;
  Order.findOne = () => { queried = true; };
  const res = createResponse();

  await trackOrder({ body: { orderId: 'not-an-order', email: 'not-an-email' } }, res);

  assert.equal(res.statusCode, 400);
  assert.equal(queried, false);
  assert.match(res.body.message, /valid order reference and checkout email/);
});

test('order tracking returns only status and item summary for the matching email', async (t) => {
  const originalFindOne = Order.findOne;
  t.after(() => { Order.findOne = originalFindOne; });
  const id = '64b64c7f1a2b3c4d5e6f7890';
  const order = {
    _id: id,
    status: 'shipped',
    paymentStatus: 'paid',
    paymentMethod: 'ONLINE',
    totalAmount: 800,
    createdAt: new Date('2026-12-01T12:00:00Z'),
    items: [{ name: '1121 Basmati Rice', weight: 5, quantity: 1 }],
    address: { street: 'Private address' }
  };
  Order.findOne = (query) => {
    assert.deepEqual(query, { _id: id, customerEmail: 'customer@example.com' });
    return {
      select: (fields) => {
        assert.match(fields, /status/);
        assert.doesNotMatch(fields, /address/);
        return Promise.resolve(order);
      }
    };
  };
  const res = createResponse();

  await trackOrder({ body: { orderId: id, email: ' Customer@Example.com ' } }, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.order, {
    orderId: id,
    status: 'shipped',
    paymentStatus: 'paid',
    paymentMethod: 'ONLINE',
    totalAmount: 800,
    createdAt: order.createdAt,
    items: [{ name: '1121 Basmati Rice', weight: 5, quantity: 1 }]
  });
  assert.equal(JSON.stringify(res.body).includes('Private address'), false);
});
