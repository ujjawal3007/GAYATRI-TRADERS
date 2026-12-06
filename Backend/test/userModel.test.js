const test = require('node:test');
const assert = require('node:assert/strict');
const User = require('../model/user.model');

test('Google-authenticated users do not require a local password', async () => {
  const user = new User({
    name: 'Test Customer',
    email: 'customer@example.com',
    authProvider: 'google',
    googleId: 'google-subject',
    verified: true
  });
  await assert.doesNotReject(user.validate());
});

test('Password accounts require a password', async () => {
  const user = new User({
    name: 'Test Customer',
    email: 'customer@example.com',
    authProvider: 'password'
  });
  await assert.rejects(user.validate(), /password/);
});

test('Phone-only password accounts are valid', async () => {
  const user = new User({
    name: 'Test Customer',
    phone: '+919876543210',
    password: 'hashed-password',
    authProvider: 'password'
  });
  await assert.doesNotReject(user.validate());
});

test('Accounts require an email address or phone number', async () => {
  const user = new User({
    name: 'Test Customer',
    password: 'hashed-password',
    authProvider: 'password'
  });
  await assert.rejects(user.validate(), /email address or phone number/);
});
