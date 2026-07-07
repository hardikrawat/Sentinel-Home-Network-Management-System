const socketIo = require('socket.io');
const os = require('os');
const orchestrator = require('../engine/discovery-orchestrator');
const triggerEngine = require('../engine/trigger-engine');

class WebsocketRealtime {
  constructor() {
    this.io = null;
  }

  initialize(server) {
    this.io = socketIo(server, {
      cors: {
        origin: '*', // Permit all origins in dev mode; update for production
        methods: ['GET', 'POST', 'PUT']
      }
    });

    this.io.on('connection', (socket) => {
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

    // Bind Alert trigger events
    triggerEngine.on('alert:triggered', (alertEvent) => {
      this.broadcast('alert:triggered', alertEvent);
    });

    triggerEngine.on('alert:resolved', (data) => {
      this.broadcast('alert:resolved', data);
    });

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

    return {
      cpu: parseFloat((cpuLoad * 10).toFixed(2)), // simple conversion to pct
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
