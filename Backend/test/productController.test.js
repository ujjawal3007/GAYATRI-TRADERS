const test = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('../server');
const {
  parsePagination,
  parseProductInput,
  isValidProductImage
} = require('../controller/productcontroller');

test('server composition loads the product routes', () => {
  assert.equal(typeof app, 'function');
});

test('product pagination defaults and caps page size', () => {
  assert.deepEqual(parsePagination({}), { page: 1, limit: 24, skip: 0 });
  assert.deepEqual(parsePagination({ page: '2', limit: '500' }), {
    page: 2,
    limit: 100,
    skip: 100
  });
});

test('product pagination rejects invalid page values', () => {
  assert.equal(parsePagination({ page: '0' }), null);
  assert.equal(parsePagination({ limit: '1.5' }), null);
  assert.equal(parsePagination({ page: '1000001' }), null);
});

test('product input accepts zero price and stock during partial updates', () => {
  assert.deepEqual(parseProductInput({ price: '0', stock: '0' }, true), {
    data: { price: 0, stock: 0 },
    errors: []
  });
});

test('product input rejects invalid prices and non-integer stock', () => {
  const { errors } = parseProductInput({
    name: 'Rice',
    description: 'Good rice',
    category: 'Rice',
    price: '-1',
    stock: '1.5'
  });
  assert.deepEqual(errors, [
    'price must be a non-negative number.',
    'stock must be a whole number.'
  ]);
});

test('product image upload validates file bytes against the declared MIME type', () => {
  const png = Buffer.from('89504e470d0a1a0a', 'hex');
  assert.equal(isValidProductImage({ mimetype: 'image/png', buffer: png }), true);
  assert.equal(isValidProductImage({ mimetype: 'image/jpeg', buffer: png }), false);
  assert.equal(isValidProductImage({ mimetype: 'image/png', buffer: Buffer.from('not an image') }), false);
});
