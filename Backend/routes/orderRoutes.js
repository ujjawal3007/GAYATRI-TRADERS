const express = require('express');
const router = express.Router();
const { protect, optionalProtect } = require('../middleware/authmiddleware');
const { admin } = require('../middleware/adminmiddleware');
const { checkoutLimiter, trackingLimiter } = require('../middleware/rateLimiters');
const { createOrder, trackOrder, myOrders, getOrders, updateOrderStatus } = require('../controller/ordercontroller');

router.post('/', checkoutLimiter, optionalProtect, createOrder);
router.post('/track', trackingLimiter, trackOrder);
router.get('/myorders', protect, myOrders);
router.get('/', protect, admin, getOrders);
router.put('/:id/status', protect, admin, updateOrderStatus);

module.exports = router;
