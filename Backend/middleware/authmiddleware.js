const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../model/user.model');

const protect = async (req, res, next) => {
    const authorization = req.headers.authorization;
    if (!authorization || !authorization.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Authentication is required.' });
    }

    let decoded;
    try {
        decoded = jwt.verify(authorization.slice(7), process.env.JWT_SECRET, {
            algorithms: ['HS256']
        });
    } catch (error) {
        return res.status(401).json({ message: 'Authentication token is invalid or expired.' });
    }

    if (!decoded || typeof decoded !== 'object' || !mongoose.isValidObjectId(decoded.id)) {
        return res.status(401).json({ message: 'Authentication token is invalid.' });
    }

    try {
        req.user = await User.findById(decoded.id)
            .select('name email phone role verified');
        if (!req.user) {
            return res.status(401).json({ message: 'Authentication account no longer exists.' });
        }
        return next();
    } catch (error) {
        return next(error);
    }
};

const optionalProtect = (req, res, next) => {
    if (!req.headers.authorization) return next();
    return protect(req, res, next);
};

module.exports = { protect, optionalProtect };