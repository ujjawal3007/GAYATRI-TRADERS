const express = require("express");
const { createdOrder, verifyPayment, razorpayWebhook } = require("../controller/paymentcontroller");
const { optionalProtect } = require("../middleware/authmiddleware");
const { checkoutLimiter } = require("../middleware/rateLimiters");
const router = express.Router();

router.post("/order", checkoutLimiter, optionalProtect, createdOrder);
router.post("/verify", checkoutLimiter, verifyPayment);
router.post("/webhook", razorpayWebhook);

module.exports = router;