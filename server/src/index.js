const express = require('express');
const cors = require('cors');
const http = require('http');
const config = require('./config');
const apiRoutes = require('./api/routes');
const websocketRealtime = require('./websocket/realtime');
const dbHelper = require('./database/db');
const orchestrator = require('./engine/discovery-orchestrator');
const triggerEngine = require('./engine/trigger-engine');
const alertManager = require('./engine/alert-manager');

// Create Express app
const app = express();
app.use(cors());
app.use(express.json());

// Bind API REST endpoints
app.use('/api', apiRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ success: true, status: 'healthy', timestamp: Math.floor(Date.now() / 1000) });
});

// Serve frontend static production build if it exists (future proofing)
const path = require('path');
const distPath = path.join(__dirname, '../../client/dist');
app.use(express.static(distPath));

// Create HTTP server
const server = http.createServer(app);

// Initialize real-time WebSocket communication
websocketRealtime.initialize(server);

// Initialize scanning orchestrator and security rules evaluations
orchestrator.initialize();
triggerEngine.initialize(orchestrator);
alertManager.initialize(triggerEngine, websocketRealtime);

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
