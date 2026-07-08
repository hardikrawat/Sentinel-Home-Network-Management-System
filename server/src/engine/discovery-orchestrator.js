const EventEmitter = require('events');
const net = require('net');
const cron = require('node-cron');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');
const dbHelper = require('../database/db');
const arpScanner = require('../scanners/arp-scanner');
const pingScanner = require('../scanners/ping-scanner');
const portScanner = require('../scanners/port-scanner');
const bandwidthMonitor = require('../scanners/bandwidth-monitor');
const mdnsDiscovery = require('../scanners/mdns-discovery');
const hostnameResolver = require('../scanners/hostname-resolver');
const snmpPoller = require('../scanners/snmp-poller');

class DiscoveryOrchestrator extends EventEmitter {
  constructor() {
    super();
    this.isScanning = false;
    this.lastScanTime = 0;
    this.cronTasks = [];
    this.offlineTally = new Map(); // tracks consecutive missed cycles before setting offline
    this.pingSuccessCount = new Map(); // tracks consecutive successful pings
    this.pingFailCount = new Map(); // tracks consecutive failed pings
  }

  initialize() {
    // Schedule ARP Discovery Scan
    const arpTask = cron.schedule(`*/${config.SCAN_INTERVAL_ARP} * * * * *`, () => {
      this.runDiscoveryScan();
    });
    this.cronTasks.push(arpTask);

    // Schedule Ping Latency Scan
    const pingTask = cron.schedule(`*/${config.SCAN_INTERVAL_PING} * * * * *`, () => {
      this.runPingScan();
    });
    this.cronTasks.push(pingTask);

    // Schedule Bandwidth Monitoring stats
    this.bandwidthInterval = setInterval(() => {
      this.runBandwidthCheck();
    }, config.SCAN_INTERVAL_BANDWIDTH * 1000);

    // Schedule mDNS discovery scan
    const mdnsTask = cron.schedule(`*/5 * * * *`, () => {
      this.runMdnsScan();
    });
    this.cronTasks.push(mdnsTask);

    // Schedule SNMP polling for enhanced device identification (B24)
    const snmpTask = cron.schedule(`*/${config.SCAN_INTERVAL_SNMP} * * * *`, () => {
      this.runSnmpPoll();
    });
    this.cronTasks.push(snmpTask);

    console.log('Discovery Orchestrator schedules initialized.');
    
    // Run an initial scan on boot
    this.runDiscoveryScan().then(() => {
      this.runMdnsScan();
    });
  }

  // Determine device category type based on vendor, hostname, and services
  classifyDevice(vendor, hostname, services = []) {
    const ven = (vendor || '').toLowerCase();
    const host = (hostname || '').toLowerCase();
    
    const isTV = host.includes('tv') || host.includes('cast') || host.includes('roku') || services.some(s => s.includes('googlecast') || s.includes('airplay'));
    const isCamera = host.includes('cam') || host.includes('ipc') || host.includes('cctv');
    const isNAS = host.includes('nas') || host.includes('synology') || host.includes('qnap') || host.includes('storage') || services.some(s => s.includes('smb') || s.includes('afp'));
    // B15: Removed host.includes('switch') from IoT — it conflicts with Nintendo Switch
    const isIoT = host.includes('smart') || host.includes('iot') || host.includes('plug') || host.includes('smart-switch') || host.includes('bulb') || host.includes('hue') || ven.includes('espressif') || ven.includes('nest') || ven.includes('philips');
    const isSpeaker = host.includes('speaker') || host.includes('echo') || host.includes('alexa') || host.includes('sonos') || host.includes('homepod') || host.includes('mini') || ven.includes('sonos') || ven.includes('bose');
    const isPrinter = host.includes('print') || host.includes('hp') || host.includes('canon') || host.includes('epson') || services.some(s => s.includes('printer') || s.includes('ipp'));
    const isPhone = host.includes('phone') || host.includes('iphone') || host.includes('android') || host.includes('galaxy') || host.includes('pixel') || host.includes('mobile');
    const isTablet = host.includes('ipad') || host.includes('tab') || host.includes('tablet');
    const isLaptop = host.includes('laptop') || host.includes('macbook') || host.includes('notebook') || host.includes('thinkpad');
    // B14: Fix operator precedence — add explicit parentheses for compound conditions
    const isRouter = host.includes('router') || host.includes('gateway') || /\bap\b/.test(host) || host.includes('airtel') || (host.includes('huawei') && host.includes('ont'));
    // B15: Use word-boundary regex for 'switch' to avoid matching smart-switch IoT devices
    const isConsole = host.includes('xbox') || host.includes('playstation') || host.includes('nintendo') || host.includes('ps4') || host.includes('ps5') || /\bswitch\b/.test(host);
    
    if (isRouter) return 'router';
    if (isTV) return 'smart_tv';
    if (isCamera) return 'camera';
    if (isNAS) return 'nas';
    if (isIoT) return 'iot_sensor';
    if (isSpeaker) return 'smart_speaker';
    if (isPrinter) return 'printer';
    if (isPhone) return 'phone';
    if (isTablet) return 'tablet';
    if (isLaptop) return 'laptop';
    if (isConsole) return 'gaming_console';
    
    // Check OUI Vendor mapping fallback
    if (ven.includes('apple')) return 'phone'; // defaults Apple to phone unless laptop/speaker specific
    if (ven.includes('samsung') || ven.includes('huawei') || ven.includes('xiaomi')) return 'phone';
    if (ven.includes('intel') || ven.includes('dell') || ven.includes('lenovo')) return 'laptop';
    if (ven.includes('synology') || ven.includes('qnap')) return 'nas';
    if (ven.includes('tp-link') || ven.includes('netgear') || ven.includes('linksys') || ven.includes('asus') || ven.includes('cisco')) return 'router';
    if (ven.includes('raspberry pi')) return 'server';
    
    return 'unknown';
  }

  async runDiscoveryScan() {
    if (this.isScanning) return;
    this.isScanning = true;
    this.emit('scan:started');
    console.log('Starting full network ARP discovery scan...');

    const startTime = Date.now();
    try {
      const activeDevices = await arpScanner.scan();

      // Resolve hostnames in parallel to get friendly identities
      await Promise.all(activeDevices.map(async (d) => {
        if (d.hostname.startsWith('device-')) {
          const resolved = await hostnameResolver.resolveName(d.ip_address, d.mac_address);
          if (resolved) d.hostname = resolved;
        }
      }));

      // Track MACs and IPs seen this scan (for offline detection)
      const currentMacs = new Set();
      const currentIps = new Set();

      for (const d of activeDevices) {
        // Skip any device with an invalid/unresolved MAC — prevents 'N/A (ip)' garbage rows
        if (!d.mac_address || d.mac_address.length < 17 || d.mac_address.startsWith('N/A')) {
          console.log(`[SCAN] Skipping invalid MAC entry: IP=${d.ip_address}, MAC=${d.mac_address}`);
          continue;
        }

        currentMacs.add(d.mac_address);
        currentIps.add(d.ip_address);
        this.offlineTally.set(d.mac_address, 0); // Reset missed-scan counter

        // Look up existing device — primary: by MAC; fallback: by IP (handles ARP timing)
        let dbDevice = dbHelper.statements.getDeviceByMac.get(d.mac_address);
        if (!dbDevice) {
          dbDevice = dbHelper.db.prepare(`SELECT * FROM devices WHERE ip_address = ? AND mac_address NOT LIKE 'N/A%' LIMIT 1`).get(d.ip_address);
        }
        
        if (!dbDevice) {
          // New device discovered!
          const newId = uuidv4();
          const deviceType = this.classifyDevice(d.vendor, d.hostname);
          
          dbDevice = {
            id: newId,
            mac_address: d.mac_address,
            ip_address: d.ip_address,
            hostname: d.hostname,
            vendor: d.vendor,
            device_type: deviceType,
            custom_name: null,
            first_seen: Math.floor(Date.now() / 1000),
            last_seen: Math.floor(Date.now() / 1000),
            is_online: 1,
            metadata: JSON.stringify({ services: [] })
          };

          dbHelper.statements.insertDevice.run(dbDevice);

          dbHelper.statements.insertEvent.run(
            'device_connected',
            newId,
            JSON.stringify({ ip: d.ip_address, hostname: d.hostname }),
            Math.floor(Date.now() / 1000)
          );

          this.emit('device:discovered', { ...dbDevice, is_online: true, is_blocked: false, is_favorite: false, metadata: { services: [] } });
          console.log(`NEW Device Discovered: IP=${d.ip_address}, MAC=${d.mac_address}, Vendor=${d.vendor}`);
        } else {
          // Device exists — update and broadcast
          const wasOffline = dbDevice.is_online === 0;
          
          const updates = {
            id: dbDevice.id,
            mac_address: d.mac_address,
            ip_address: d.ip_address,
            hostname: (dbDevice.hostname && !dbDevice.hostname.startsWith('device-') && dbDevice.hostname !== dbDevice.ip_address)
              ? dbDevice.hostname
              : (d.hostname || dbDevice.hostname),
            vendor: d.vendor || dbDevice.vendor,
            device_type: dbDevice.device_type === 'unknown'
              ? (this.classifyDevice(d.vendor, d.hostname) || 'unknown')
              : dbDevice.device_type,
            last_seen: Math.floor(Date.now() / 1000),
            is_online: 1
          };

          dbHelper.statements.updateDevice.run(updates);

          // Fetch updated record to broadcast complete real-time state to frontend
          const freshDevice = dbHelper.statements.getDeviceById.get(dbDevice.id);
          const safeMetadata = (() => { try { return JSON.parse(freshDevice.metadata || '{}'); } catch (_) { return {}; } })();
          const broadcastDevice = { ...freshDevice, is_online: true, is_blocked: Boolean(freshDevice.is_blocked), is_favorite: Boolean(freshDevice.is_favorite), metadata: safeMetadata };

          if (wasOffline) {
            dbHelper.statements.insertEvent.run(
              'device_connected',
              dbDevice.id,
              JSON.stringify({ ip: d.ip_address, hostname: d.hostname }),
              Math.floor(Date.now() / 1000)
            );
            this.emit('device:online', { id: dbDevice.id, ip: d.ip_address, mac: d.mac_address });
            this.emit('device:updated', broadcastDevice);
            console.log(`Device ONLINE: IP=${d.ip_address}, MAC=${d.mac_address}`);
          } else {
            // Still online — broadcast update so IP/hostname changes reflect in real-time
            this.emit('device:updated', broadcastDevice);
          }
        }
      }

      // Offline detection: devices online in DB but absent from this scan
      const allDevices = dbHelper.statements.getDevices.all();
      for (const dev of allDevices) {
        // Skip system gateway and devices with invalid MACs
        if (dev.id === 'system_gateway' || !dev.mac_address || dev.mac_address.startsWith('N/A')) continue;

        if (dev.is_online === 1 && !currentMacs.has(dev.mac_address)) {
          const missedCycles = (this.offlineTally.get(dev.mac_address) || 0) + 1;
          this.offlineTally.set(dev.mac_address, missedCycles);

          if (missedCycles >= config.OFFLINE_THRESHOLD) {
            dbHelper.statements.updateDevice.run({ id: dev.id, is_online: 0 });

            dbHelper.statements.insertEvent.run(
              'device_disconnected',
              dev.id,
              JSON.stringify({ ip: dev.ip_address }),
              Math.floor(Date.now() / 1000)
            );

            // Broadcast offline + full device update for real-time frontend sync
            this.emit('device:offline', { id: dev.id, ip: dev.ip_address, mac: dev.mac_address, last_seen: dev.last_seen });
            this.emit('device:updated', { ...dev, is_online: false, is_blocked: Boolean(dev.is_blocked), is_favorite: Boolean(dev.is_favorite) });
            console.log(`Device OFFLINE: IP=${dev.ip_address}, MAC=${dev.mac_address}, Hostname=${dev.hostname}`);
          }
        }
      }

      const duration = Date.now() - startTime;
      this.emit('scan:complete', {
        devices_found: activeDevices.length,
        scan_duration_ms: duration
      });
      this.lastScanTime = Math.floor(Date.now() / 1000);

      // B25: Update risk scores for all devices after each scan
      this.updateRiskScores();
    } catch (err) {
      console.error('Error running discovery scan:', err.message);
      this.emit('scan:error', err);
    } finally {
      this.isScanning = false;
    }
  }

  verifyDeviceLiveness(ip) {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      socket.setTimeout(1200); // 1.2s timeout
      
      socket.on('connect', () => {
        socket.destroy();
        resolve(true); // Connected = online
      });
      
      socket.on('error', (err) => {
        socket.destroy();
        resolve(err.code === 'ECONNREFUSED'); // Refused = online, other = offline
      });
      
      socket.on('timeout', () => {
        socket.destroy();
        resolve(false); // Timeout = offline
      });
      
      socket.connect(80, ip);
    });
  }

  async runPingScan() {
    const onlineDevices = dbHelper.statements.getDevices.all().filter((d) => d.is_online === 1);
    if (onlineDevices.length === 0) return;

    const ips = onlineDevices.map((d) => d.ip_address);
    try {
      const results = await pingScanner.scanAll(ips, config.PING_CONCURRENCY);
      
      const now = Math.floor(Date.now() / 1000);
      const metricsBatch = [];

      for (const res of results) {
        const dev = onlineDevices.find((d) => d.ip_address === res.ip_address);
        if (dev) {
          // Store latency and packet loss as metrics
          metricsBatch.push({
            device_id: dev.id,
            metric_type: 'latency',
            value: res.latency_ms,
            timestamp: now
          });
          metricsBatch.push({
            device_id: dev.id,
            metric_type: 'packet_loss',
            value: res.packet_loss_pct,
            timestamp: now
          });

          this.emit('metrics:latency', {
            device_id: dev.id,
            latency_ms: res.latency_ms,
            packet_loss_pct: res.packet_loss_pct,
            alive: res.alive
          });

          // Signal metric updates for evaluation
          this.emit('metric:update', {
            device_id: dev.id,
            metric_type: 'latency',
            value: res.latency_ms,
            timestamp: now
          });
          this.emit('metric:update', {
            device_id: dev.id,
            metric_type: 'packet_loss',
            value: res.packet_loss_pct,
            timestamp: now
          });

          // Active Real-Time Offline Transition Evaluator
          const mac = dev.mac_address;
          if (res.alive === 1) {
            // Target is online and responding. Record ping successes.
            this.pingSuccessCount.set(mac, (this.pingSuccessCount.get(mac) || 0) + 1);
            this.pingFailCount.set(mac, 0);
          } else {
            // Target did not reply to ping. Check if it was previously pingable.
            const hasPingHistory = dbHelper.db.prepare(`
              SELECT 1 FROM metrics 
              WHERE device_id = ? AND metric_type = 'latency' AND value > 0 
              LIMIT 1
            `).get(dev.id);
            const wasPingable = (this.pingSuccessCount.get(mac) || 0) > 0 || !!hasPingHistory;
            let shouldTriggerOffline = false;

            if (wasPingable) {
              const fails = (this.pingFailCount.get(mac) || 0) + 1;
              this.pingFailCount.set(mac, fails);
              if (fails >= 2) { // 2 consecutive failed pings = offline
                shouldTriggerOffline = true;
              }
            } else {
              // Run fast TCP liveness check to see if it is responsive to network connections
              const isAlive = await this.verifyDeviceLiveness(dev.ip_address);
              if (!isAlive) {
                const fails = (this.pingFailCount.get(mac) || 0) + 1;
                this.pingFailCount.set(mac, fails);
                if (fails >= 2) {
                  shouldTriggerOffline = true;
                }
              } else {
                this.pingFailCount.set(mac, 0); // Active TCP stack responses reset fails
              }
            }

            if (shouldTriggerOffline) {
              // Update database status immediately
              dbHelper.statements.updateDevice.run({
                id: dev.id,
                is_online: 0
              });

              // Log Event
              dbHelper.statements.insertEvent.run(
                'device_disconnected',
                dev.id,
                JSON.stringify({ ip: dev.ip_address }),
                Math.floor(Date.now() / 1000)
              );

              // Clear local state variables
              this.pingSuccessCount.set(mac, 0);
              this.pingFailCount.set(mac, 0);

              // Broadcast offline socket alert
              this.emit('device:offline', { id: dev.id, ip: dev.ip_address, mac: dev.mac_address, last_seen: dev.last_seen });
              console.log(`[Active Ping Trigger] Device OFFLINE: IP=${dev.ip_address}, MAC=${dev.mac_address}, Hostname=${dev.hostname}`);
            }
          }
        }
      }

      if (metricsBatch.length > 0) {
        dbHelper.insertMetricBatch(metricsBatch);
      }
    } catch (err) {
      console.error('Error running ping scan:', err.message);
    }
  }

  async runBandwidthCheck() {
    try {
      const bandwidth = await bandwidthMonitor.getNetworkBandwidth();
      this.emit('metrics:bandwidth', bandwidth);

      // Save global bandwidth utilization
      const now = Math.floor(Date.now() / 1000);
      dbHelper.statements.insertMetric.run('system_gateway', 'bandwidth_rx', bandwidth.total.rx_sec, now);
      dbHelper.statements.insertMetric.run('system_gateway', 'bandwidth_tx', bandwidth.total.tx_sec, now);
    } catch (err) {
      console.error('Error running bandwidth check:', err.message);
    }
  }

  // B08: Fixed mDNS cross-reference logic — removed broken chained lookup, use direct IP query
  async runMdnsScan() {
    console.log('Running background mDNS service discovery sweep...');
    try {
      const discovered = await mdnsDiscovery.discover(6);

      for (const d of discovered) {
        // Direct IP-based lookup (B08: removed broken getDeviceByMac(getDeviceById(...)) chain)
        const row = dbHelper.db.prepare(`SELECT id, metadata, device_type FROM devices WHERE ip_address = ?`).get(d.ip_address);
        if (!row) continue;

        const device = dbHelper.statements.getDeviceById.get(row.id);
        const currentMetadata = JSON.parse(device.metadata || '{}');
        const mergedServices = Array.from(new Set([...(currentMetadata.services || []), ...d.services]));

        // Update type if unknown or auto-classified fallback
        let deviceType = device.device_type;
        if (device.device_type === 'unknown') {
          deviceType = this.classifyDevice(device.vendor, d.hostname, mergedServices);
        }

        dbHelper.statements.updateDevice.run({
          id: row.id,
          hostname: d.hostname || device.hostname,
          device_type: deviceType,
          metadata: JSON.stringify({
            ...currentMetadata,
            services: mergedServices,
            last_mdns_seen: Math.floor(Date.now() / 1000)
          })
        });
      }
      console.log('mDNS service discovery scan finished.');
    } catch (err) {
      console.error('Error in mDNS scan:', err.message);
    }
  }

  // B24: SNMP polling for network device enrichment
  async runSnmpPoll() {
    try {
      const onlineDevices = dbHelper.statements.getDevices.all().filter(d => d.is_online === 1);
      for (const dev of onlineDevices) {
        try {
          if (typeof snmpPoller.pollDevice === 'function') {
            const info = await snmpPoller.pollDevice(dev.ip_address);
            if (info && info.sysName) {
              const metadata = JSON.parse(dev.metadata || '{}');
              metadata.snmp_info = info;
              dbHelper.statements.updateDevice.run({
                id: dev.id,
                hostname: dev.hostname.startsWith('device-') ? info.sysName : dev.hostname,
                metadata: JSON.stringify(metadata)
              });
            }
          }
        } catch (_) {
          // SNMP not available on this device, skip silently
        }
      }
    } catch (err) {
      console.error('Error in SNMP poll:', err.message);
    }
  }

  // B25: Calculate risk scores based on open ports, active alerts, device type
  updateRiskScores() {
    try {
      const devices = dbHelper.statements.getDevices.all();
      const activeAlerts = dbHelper.statements.getActiveAlerts.all();

      for (const dev of devices) {
        let score = 0;
        const metadata = JSON.parse(dev.metadata || '{}');

        // Open ports are a risk indicator
        if (Array.isArray(metadata.open_ports)) {
          score += metadata.open_ports.length * 3;
        }

        // Active alerts per device by severity
        const deviceAlerts = activeAlerts.filter(a => a.device_id === dev.id);
        score += deviceAlerts.filter(a => a.severity === 'critical').length * 25;
        score += deviceAlerts.filter(a => a.severity === 'warning').length * 10;
        score += deviceAlerts.filter(a => a.severity === 'info').length * 3;

        // Unknown type adds uncertainty risk
        if (dev.device_type === 'unknown') score += 10;

        // Blocked devices are flagged as high-risk targets
        if (dev.is_blocked === 1) score += 15;

        const finalScore = Math.min(100, Math.max(0, score));
        dbHelper.statements.updateDevice.run({ id: dev.id, risk_score: finalScore });
      }
    } catch (err) {
      console.error('Error updating risk scores:', err.message);
    }
  }

  shutdown() {
    for (const task of this.cronTasks) {
      task.stop();
    }
    if (this.bandwidthInterval) {
      clearInterval(this.bandwidthInterval);
    }
  }
}

// Singleton instantiation
const orchestrator = new DiscoveryOrchestrator();
module.exports = orchestrator;
