const { rateLimit } = require('express-rate-limit');

function createLimiter(windowMs, limit) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many requests. Please try again later.' }
  });
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.originalUrl.startsWith('/api/payment/webhook'),
  message: { message: 'Too many requests. Please try again later.' }
});

module.exports = {
  apiLimiter,
  authLimiter: createLimiter(15 * 60 * 1000, 20),
  otpLimiter: createLimiter(15 * 60 * 1000, 8),
  checkoutLimiter: createLimiter(15 * 60 * 1000, 20),
  trackingLimiter: createLimiter(15 * 60 * 1000, 10)
};
