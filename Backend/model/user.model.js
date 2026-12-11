const mongoose = require ('mongoose');

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        minlength: 2,
        maxlength: 100
    },
    email: {
        type: String,
        unique: true,
        sparse: true,
        lowercase: true,
        trim: true,
        maxlength: 254
    },
    phone: {
        type: String,
        unique: true,
        sparse: true,
        trim: true,
        maxlength: 16
    },
    password: {
        type: String,
        required: function passwordRequired() {
            return this.authProvider === 'password';
        },
        default: null,
        select: false
    },
    authProvider: { type: String, enum: ['password', 'google'], default: 'password' },
    role: {
        type: String,
        enum: ['user', 'admin'],
        default: 'user'
    },
    verified: {
        type: Boolean,
        default: false
    },
    verificationOtpHash: { type: String, default: null, select: false },
    verificationOtpExpiresAt: { type: Date, default: null, select: false },
    verificationOtpAttempts: { type: Number, default: 0, select: false },
    verificationOtpSentAt: { type: Date, default: null, select: false },
    googleId: { type: String, default: null, select: false }
});

userSchema.pre('validate', function requireContact() {
    if (!this.email && !this.phone) {
        this.invalidate('email', 'An email address or phone number is required.');
    }
});

module.exports = mongoose.models.User || mongoose.model('User', userSchema);