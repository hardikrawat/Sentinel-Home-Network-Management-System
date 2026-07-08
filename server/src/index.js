const express = require('express');
const cors = require('cors');
const http = require('http');
const config = require('./config');
const apiRoutes = require('./api/routes');
const authMiddleware = require('./api/auth');
const websocketRealtime = require('./websocket/realtime');
const dbHelper = require('./database/db');
const orchestrator = require('./engine/discovery-orchestrator');
const triggerEngine = require('./engine/trigger-engine');
const alertManager = require('./engine/alert-manager');
const systemState = require('./systemState');

// Create Express app
const app = express();

// B06: Lock down CORS to known origins only
app.use(cors({
  origin: config.ALLOWED_ORIGINS,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
}));

// B35: Add explicit body size limit (1 MB)
app.use(express.json({ limit: '1mb' }));

// B33: Simple in-memory rate limiter (120 req/min per IP)
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW = 60000;
const RATE_LIMIT_MAX = 120;

const rateLimiter = (req, res, next) => {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const now = Date.now();
  const record = rateLimitMap.get(ip) || { count: 0, start: now };

  if (now - record.start > RATE_LIMIT_WINDOW) {
    record.count = 1;
    record.start = now;
  } else {
    record.count++;
  }

  rateLimitMap.set(ip, record);

  if (record.count > RATE_LIMIT_MAX) {
    return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
  }
  next();
};

// Periodic cleanup of rate limit map to prevent memory leak
setInterval(() => {
  const now = Date.now();
  for (const [ip, r] of rateLimitMap) {
    if (now - r.start > RATE_LIMIT_WINDOW * 2) rateLimitMap.delete(ip);
  }
}, 60000);

app.use(rateLimiter);

// B05: Apply authentication middleware to all /api routes
app.use('/api', authMiddleware);

// Middleware to block API requests when backend is offline
app.use('/api', (req, res, next) => {
  if (req.path.startsWith('/system')) {
    return next();
  }
  if (!systemState.isOnline) {
    return res.status(503).json({ success: false, error: 'Backend is offline' });
  }
  next();
});

// Bind API REST endpoints
app.use('/api', apiRoutes);

// Health check endpoint (no auth required)
app.get('/health', (req, res) => {
  res.json({ success: true, status: 'healthy', timestamp: Math.floor(Date.now() / 1000) });
});

// Serve frontend static production build if it exists (future proofing)
const path = require('path');
const distPath = path.join(__dirname, '../../client/dist');
app.use(express.static(distPath));

// Create HTTP server
const server = http.createServer(app);

systemState.startBackend = () => {
  console.log('Starting backend services...');
  websocketRealtime.initialize(server);
  orchestrator.initialize();
  triggerEngine.initialize(orchestrator);
  alertManager.initialize(triggerEngine, websocketRealtime);
};

systemState.stopBackend = () => {
  console.log('Stopping backend services...');
  orchestrator.shutdown();
  websocketRealtime.shutdown();
};

// Initialize backend services for the first time
systemState.startBackend();

// Schedule daily database housekeeping
const cron = require('node-cron');
cron.schedule('0 3 * * *', () => {
  console.log('Running scheduled database maintenance...');
  dbHelper.housekeep();
});

// Run immediate database housekeep on startup to clean old data
dbHelper.housekeep();

// Start HTTP listener
server.listen(config.PORT, () => {
  console.log(`===========================================================`);
  console.log(` 🛡️  SENTINEL ADVANCED NETWORK COMMAND CENTER IS ONLINE`);
  console.log(`    PORT: http://localhost:${config.PORT}`);
  console.log(`    DB:   ${config.DB_PATH}`);
  console.log(`    AUTH: ${config.API_TOKEN ? 'ENABLED (token required)' : 'DISABLED (open access)'}`);
  console.log(`===========================================================`);
});

// Graceful shutdown handling
const shutdown = () => {
  console.log('\nShutting down SENTINEL Command Center...');
  orchestrator.shutdown();
  websocketRealtime.shutdown();
  dbHelper.db.close();
  console.log('SENTINEL server offline.');
  process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
