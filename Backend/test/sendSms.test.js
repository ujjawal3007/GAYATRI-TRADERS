const test = require('node:test');
const assert = require('node:assert/strict');
const sendSms = require('../utilis/sendSms');

test('SMS sender requires Twilio configuration and sends an authenticated message', async () => {
  const env = {
    sid: process.env.TWILIO_ACCOUNT_SID,
    token: process.env.TWILIO_AUTH_TOKEN,
    phone: process.env.TWILIO_PHONE_NUMBER
  };
  const originalFetch = global.fetch;

  try {
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_PHONE_NUMBER;
    await assert.rejects(sendSms('+919876543210', 'code'), /must be configured/);

    process.env.TWILIO_ACCOUNT_SID = 'ACtest';
    process.env.TWILIO_AUTH_TOKEN = 'test-token';
    process.env.TWILIO_PHONE_NUMBER = '+15551234567';
    let request;
    global.fetch = async (url, options) => {
      request = { url, options };
      return { ok: true, status: 201 };
    };

    await sendSms('+919876543210', 'verification code');
    assert.equal(request.url, 'https://api.twilio.com/2010-04-01/Accounts/ACtest/Messages.json');
    assert.equal(request.options.method, 'POST');
    assert.equal(
      request.options.headers.Authorization,
      `Basic ${Buffer.from('ACtest:test-token').toString('base64')}`
    );
    assert.deepEqual(Object.fromEntries(request.options.body), {
      To: '+919876543210',
      From: '+15551234567',
      Body: 'verification code'
    });
  } finally {
    if (env.sid === undefined) delete process.env.TWILIO_ACCOUNT_SID;
    else process.env.TWILIO_ACCOUNT_SID = env.sid;
    if (env.token === undefined) delete process.env.TWILIO_AUTH_TOKEN;
    else process.env.TWILIO_AUTH_TOKEN = env.token;
    if (env.phone === undefined) delete process.env.TWILIO_PHONE_NUMBER;
    else process.env.TWILIO_PHONE_NUMBER = env.phone;
    global.fetch = originalFetch;
  }
});
