const config = require('../config');

const authMiddleware = (req, res, next) => {
  // Skip auth for health check
  if (req.path === '/health') return next();
  
  const token = req.headers['authorization']?.replace('Bearer ', '') || req.query.token;
  if (!config.API_TOKEN || token === config.API_TOKEN) {
    return next();
  }
  return res.status(401).json({ success: false, error: 'Unauthorized. Provide a valid API token.' });
};

module.exports = authMiddleware;
