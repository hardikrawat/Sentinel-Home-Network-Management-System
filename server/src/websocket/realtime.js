const socketIo = require('socket.io');
const os = require('os');
const config = require('../config');
const orchestrator = require('../engine/discovery-orchestrator');

class WebsocketRealtime {
  constructor() {
    this.io = null;
  }

  initialize(server) {
    // B06: Lock down WebSocket CORS to known origins
    this.io = socketIo(server, {
      cors: {
        origin: config.ALLOWED_ORIGINS || ['http://localhost:5173', 'http://localhost:3000'],
        methods: ['GET', 'POST', 'PUT'],
        credentials: true
      }
    });

    this.io.on('connection', (socket) => {
      // B22: Validate auth token if API_TOKEN is configured
      if (config.API_TOKEN) {
        const token = socket.handshake.auth?.token || socket.handshake.query?.token;
        if (token !== config.API_TOKEN) {
          console.log(`Web Client rejected (unauthorized): ID=${socket.id}`);
          socket.disconnect(true);
          return;
        }
      }

      console.log(`Web Client connected: ID=${socket.id}`);

      // Immediately send host system specs
      socket.emit('system:stats', this.getSystemStats());

      // Trigger manual discovery scan
      socket.on('scan:trigger', () => {
        if (!orchestrator.isScanning) {
          orchestrator.runDiscoveryScan();
        }
      });

      socket.on('disconnect', () => {
        console.log(`Web Client disconnected: ID=${socket.id}`);
      });
    });

    // Setup periodic system metrics broadcasts (CPU/Memory stats every 10s)
    this.statsInterval = setInterval(() => {
      this.broadcast('system:stats', this.getSystemStats());
    }, 10000);

    // Bind Orchestrator scanner events to WebSocket broadcasts
    orchestrator.on('scan:started', () => {
      this.broadcast('scan:started', { status: 'scanning' });
    });

    orchestrator.on('scan:complete', (data) => {
      this.broadcast('scan:complete', data);
    });

    orchestrator.on('device:discovered', (device) => {
      this.broadcast('device:discovered', device);
    });

    orchestrator.on('device:online', (data) => {
      this.broadcast('device:online', data);
    });

    orchestrator.on('device:offline', (data) => {
      this.broadcast('device:offline', data);
    });

    orchestrator.on('device:updated', (device) => {
      this.broadcast('device:updated', device);
    });

    orchestrator.on('metrics:latency', (metric) => {
      this.broadcast('metrics:latency', metric);
    });

    orchestrator.on('metrics:bandwidth', (bandwidth) => {
      this.broadcast('metrics:bandwidth', bandwidth);
    });

    // B13: REMOVED direct triggerEngine alert listeners here — they are already handled
    // by AlertManager.handleAlertTrigger() and AlertManager.handleAlertResolve() which
    // call this.ws.broadcast() directly. Keeping both would cause duplicate alert events.

    console.log('Socket.IO real-time event dispatcher loaded.');
  }

  broadcast(event, payload) {
    if (this.io) {
      this.io.emit(event, payload);
    }
  }

  getSystemStats() {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const cpuLoad = os.loadavg()[0]; // 1-minute load average
    const cpuCount = os.cpus().length;

    // B19: Fix CPU % calculation — load avg / cpu count * 100, capped at 100
    const cpuPercent = Math.min(100, parseFloat(((cpuLoad / cpuCount) * 100).toFixed(2)));

    return {
      cpu: cpuPercent,
      memory: parseFloat(((usedMem / totalMem) * 100).toFixed(2)),
      uptime: Math.floor(os.uptime()),
      timestamp: Math.floor(Date.now() / 1000)
    };
  }

  shutdown() {
    if (this.statsInterval) {
      clearInterval(this.statsInterval);
    }
    if (this.io) {
      this.io.close();
    }
  }
}

const realtime = new WebsocketRealtime();
module.exports = realtime;
