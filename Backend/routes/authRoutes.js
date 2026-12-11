const express = require("express");
const router = express.Router();
const { registerUser, verifyEmail, resendVerification, loginUser, googleLogin, getUsers } = require("../controller/authcontroller.js");
const { protect } = require("../middleware/authmiddleware.js");
const {admin} = require('../middleware/adminmiddleware.js');
const { authLimiter, otpLimiter } = require('../middleware/rateLimiters');

router.post("/register", authLimiter, registerUser);
router.post("/verify-email", otpLimiter, verifyEmail);
router.post("/resend-verification", otpLimiter, resendVerification);
router.post("/login", authLimiter, loginUser);
router.post("/google", authLimiter, googleLogin);
router.get("/Users", protect, admin, getUsers);

module.exports = router;
