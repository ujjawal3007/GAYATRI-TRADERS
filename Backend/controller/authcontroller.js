const crypto = require('node:crypto');
const User = require('../model/user.model');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const sendEmail = require('../utilis/sendEmail');
const sendSms = require('../utilis/sendSms');
const { verifyGoogleToken } = require('../utilis/googleToken');

const OTP_LIFETIME_MS = 10 * 60 * 1000;
const OTP_RESEND_DELAY_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const generateToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });

function normalizeContact(body) {
    const type = body.contactType || (typeof body.phone === 'string' ? 'phone' : 'email');
    const submittedContact = body.contact || body.identifier || body[type];
    if (typeof submittedContact !== 'string') return null;

    if (type === 'email') {
        const value = submittedContact.trim().toLowerCase();
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? { type, value } : null;
    }
    if (type === 'phone') {
        const value = submittedContact.trim().replace(/[\s().-]/g, '');
        return /^\+[1-9]\d{7,14}$/.test(value) ? { type, value } : null;
    }
    return null;
}

function hashOtp(contact, otp) {
    return crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${contact}:${otp}`).digest('hex');
}

function issueOtp(user, contact) {
    const otp = crypto.randomInt(100000, 1000000).toString();
    user.verificationOtpHash = hashOtp(contact, otp);
    user.verificationOtpExpiresAt = new Date(Date.now() + OTP_LIFETIME_MS);
    user.verificationOtpAttempts = 0;
    user.verificationOtpSentAt = new Date();
    return otp;
}

async function deliverVerificationOtp(contact, otp) {
    const message = `Your Gayatri Traders verification code is ${otp}. It expires in 10 minutes. Do not share it with anyone.`;
    if (contact.type === 'phone') {
        await sendSms(contact.value, message);
        return;
    }
    await sendEmail(contact.value, 'Verify your Gayatri Traders account', message);
}

const registerUser = async (req, res) => {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const contact = normalizeContact(req.body);
    const password = req.body.password;
    if (name.length < 2 || name.length > 100 || !contact) {
        return res.status(400).json({ message: 'Enter a valid name and email address or phone number.' });
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
        return res.status(400).json({ message: 'Password must be between 8 and 128 characters.' });
    }

    try {
        const existingUser = await User.findOne({ [contact.type]: contact.value });
        if (existingUser) {
            return res.status(409).json({
                message: existingUser.verified
                    ? 'An account already exists for this contact.'
                    : 'This account still needs verification. Request a new code instead.'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);
        const user = new User({
            name,
            [contact.type]: contact.value,
            password: hashedPassword,
            authProvider: 'password'
        });
        const otp = issueOtp(user, contact.value);
        await user.save();
        try {
            await deliverVerificationOtp(contact, otp);
        } catch (deliveryError) {
            await User.deleteOne({ _id: user._id });
            console.error('Registration verification delivery failed:', deliveryError.message);
            return res.status(503).json({ message: 'Could not deliver a verification code. Check the email or SMS configuration and try again.' });
        }

        return res.status(201).json({ message: `Verification code sent to your ${contact.type}. Verify it before signing in.` });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ message: 'An account already exists for this contact.' });
        console.error('Registration failed:', error.message);
        return res.status(500).json({ message: 'Could not register this account.' });
    }
};

const verifyEmail = async (req, res) => {
    const contact = normalizeContact(req.body);
    const otp = typeof req.body.otp === 'string' ? req.body.otp.trim() : '';
    if (!contact || !/^\d{6}$/.test(otp)) {
        return res.status(400).json({ message: 'Enter a valid email address or phone number and 6-digit verification code.' });
    }

    try {
        const user = await User.findOne({ [contact.type]: contact.value, authProvider: 'password' });
        if (!user || user.verified || !user.verificationOtpHash) {
            return res.status(400).json({ message: 'Verification code is invalid or expired.' });
        }
        if (user.verificationOtpAttempts >= MAX_OTP_ATTEMPTS) {
            return res.status(429).json({ message: 'Too many attempts. Request a new verification code.' });
        }
        if (!user.verificationOtpExpiresAt || user.verificationOtpExpiresAt.getTime() < Date.now()) {
            return res.status(400).json({ message: 'Verification code has expired. Request a new one.' });
        }

        const expected = Buffer.from(user.verificationOtpHash, 'hex');
        const received = Buffer.from(hashOtp(contact.value, otp), 'hex');
        if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
            user.verificationOtpAttempts += 1;
            await user.save();
            return res.status(400).json({ message: 'Verification code is invalid.' });
        }

        user.verified = true;
        user.verificationOtpHash = null;
        user.verificationOtpExpiresAt = null;
        user.verificationOtpAttempts = 0;
        user.verificationOtpSentAt = null;
        await user.save();
        return res.status(200).json({
            _id: user._id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            token: generateToken(user._id)
        });
    } catch (error) {
        console.error('Contact verification failed:', error.message);
        return res.status(500).json({ message: 'Could not verify this contact.' });
    }
};

const resendVerification = async (req, res) => {
    const contact = normalizeContact(req.body);
    if (!contact) {
        return res.status(400).json({ message: 'Enter a valid email address or phone number.' });
    }

    try {
        const user = await User.findOne({ [contact.type]: contact.value, authProvider: 'password', verified: false });
        if (!user) return res.status(200).json({ message: 'If verification is needed, a new code will be sent.' });
        if (user.verificationOtpSentAt && Date.now() - user.verificationOtpSentAt.getTime() < OTP_RESEND_DELAY_MS) {
            return res.status(429).json({ message: 'Wait one minute before requesting another code.' });
        }

        const otp = issueOtp(user, contact.value);
        await user.save();
        await deliverVerificationOtp(contact, otp);
        return res.status(200).json({ message: 'A new verification code has been sent.' });
    } catch (error) {
        console.error('Could not resend verification code:', error.message);
        return res.status(503).json({ message: 'Could not send a verification code. Check the email or SMS configuration.' });
    }
};

const loginUser = async (req, res) => {
    const contact = normalizeContact(req.body);
    const password = req.body.password;
    if (!contact || typeof password !== 'string') {
        return res.status(400).json({ message: 'Enter a valid email address or phone number and password.' });
    }
    try {
        const user = await User.findOne({ [contact.type]: contact.value });
        if (!user || !user.password || !(await bcrypt.compare(password || '', user.password))) {
            return res.status(401).json({ message: 'Invalid credentials.' });
        }
        if (!user.verified && user.role !== 'admin') {
            return res.status(403).json({ message: 'Verify your contact before signing in.' });
        }
        return res.json({
            _id: user._id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            token: generateToken(user._id)
        });
    } catch (error) {
        console.error('Login failed:', error.message);
        return res.status(500).json({ message: 'Could not sign in.' });
    }
};

const googleLogin = async (req, res) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) return res.status(503).json({ message: 'Google sign-in is not configured.' });

    let identity;
    try {
        identity = await verifyGoogleToken(req.body.credential, clientId);
    } catch (error) {
        console.error('Google credential verification failed:', error.message);
        const status = error.message.includes('public keys') ? 503 : 401;
        return res.status(status).json({
            message: status === 503
                ? 'Google sign-in is temporarily unavailable.'
                : 'Google sign-in could not be verified. Please try again.'
        });
    }

    try {
        let user = await User.findOne({ email: identity.email });
        if (!user) {
            user = new User({
                name: identity.name,
                email: identity.email,
                authProvider: 'google',
                googleId: identity.googleId,
                verified: true
            });
        } else {
            user.name = identity.name;
            user.googleId = identity.googleId;
            user.verified = true;
        }
        await user.save();
        return res.json({
            _id: user._id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            token: generateToken(user._id)
        });
    } catch (error) {
        console.error('Could not save Google account:', error.message);
        return res.status(500).json({ message: 'Could not sign in with Google.' });
    }
};

const getUsers = async (req, res) => {
    try {
        const users = await User.find({}).select('-password -verificationOtpHash -googleId');
        return res.json(users);
    } catch (error) {
        console.error('Could not fetch users:', error.message);
        return res.status(500).json({ message: 'Could not fetch users.' });
    }
};

module.exports = { registerUser, verifyEmail, resendVerification, loginUser, googleLogin, getUsers };
