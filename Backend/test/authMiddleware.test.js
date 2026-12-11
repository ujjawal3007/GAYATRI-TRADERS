const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const User = require('../model/user.model');
const { protect } = require('../middleware/authmiddleware');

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

test('authentication rejects tokens signed with an unsupported algorithm', async (t) => {
  const originalSecret = process.env.JWT_SECRET;
  const originalFindById = User.findById;
  t.after(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
    User.findById = originalFindById;
  });

  const secret = 'a'.repeat(32);
  process.env.JWT_SECRET = secret;
  let userLookup = false;
  User.findById = () => {
    userLookup = true;
    throw new Error('Invalid token should not query users.');
  };
  const token = jwt.sign(
    { id: '64b64c7f1a2b3c4d5e6f7890' },
    secret,
    { algorithm: 'HS384' }
  );
  const res = createResponse();

  await protect({ headers: { authorization: `Bearer ${token}` } }, res, () => {
    assert.fail('Unsupported token algorithm must not authenticate.');
  });

  assert.equal(res.statusCode, 401);
  assert.equal(userLookup, false);
});

test('authentication only attaches the public user profile', async (t) => {
  const originalSecret = process.env.JWT_SECRET;
  const originalFindById = User.findById;
  t.after(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
    User.findById = originalFindById;
  });

  const secret = 'b'.repeat(32);
  const user = { _id: '64b64c7f1a2b3c4d5e6f7890', role: 'user' };
  process.env.JWT_SECRET = secret;
  let selectedFields;
  User.findById = () => ({
    select: async (fields) => {
      selectedFields = fields;
      return user;
    }
  });
  const token = jwt.sign({ id: user._id }, secret, { algorithm: 'HS256' });
  const req = { headers: { authorization: `Bearer ${token}` } };
  const res = createResponse();
  let nextCalled = false;

  await protect(req, res, () => { nextCalled = true; });

  assert.equal(nextCalled, true);
  assert.equal(req.user, user);
  assert.equal(selectedFields, 'name email phone role verified');
});
