const jwt = require('jsonwebtoken');
const User = require('../models/User');

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Authentication required. No token provided.' });
    }

    const token = authHeader.split(' ')[1];
    const secret = process.env.JWT_SECRET || 'super_secret_jwt_key_default';
    
    let decoded;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err) {
      return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
    }

    // Tenant isolation: req.user is set from decoded token
    let userQuery = User.findById(decoded.userId);
    let user = (typeof userQuery?.select === 'function') ? await userQuery.select('-password') : await userQuery;
    if (user && user.password) {
      delete user.password;
    }
    if (!user) {
      return res.status(401).json({ success: false, message: 'User account not found.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Account is deactivated. Contact support.' });
    }

    req.user = user;
    req.userId = user._id; // enforce strict tenant query parameter
    next();
  } catch (error) {
    next(error);
  }
};

const superAdminMiddleware = (req, res, next) => {
  if (req.user && req.user.role === 'super_admin') {
    return next();
  }
  return res.status(403).json({ success: false, message: 'Access denied. Super Admin role required.' });
};

module.exports = { authMiddleware, superAdminMiddleware };
