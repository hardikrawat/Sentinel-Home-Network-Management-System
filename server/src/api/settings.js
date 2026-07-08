const express = require('express');
const router = express.Router();
const os = require('os');
const dbHelper = require('../database/db');
const orchestrator = require('../engine/discovery-orchestrator');

// B11: Whitelist of permitted setting keys to prevent mass-assignment injection
const ALLOWED_SETTINGS_KEYS = new Set([
  'router_ip', 'network_subnet', 'isp_bandwidth_limit_rx', 'isp_bandwidth_limit_tx',
  'sudo_password', 'scan_interval', 'alert_email', 'dark_mode',
  'snmp_community', 'auto_scan_enabled', 'mute_toasts', 'enable_sound_alerts',
  'subnet_range', 'isp_rx_limit', 'isp_tx_limit', 'alert_cooldown'
]);

// Regex for basic IP address validation
const IP_REGEX = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;

// GET /api/settings - List all settings key/value pairs
router.get('/', (req, res) => {
  try {
    const list = dbHelper.statements.getSettings.all();
    const settingsObj = {};
    for (const item of list) {
      // Never expose encrypted sudo_password to clients
      if (item.key === 'sudo_password') continue;
      settingsObj[item.key] = item.value;
    }
    res.json({ success: true, data: settingsObj });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/settings - Update settings keys
router.put('/', (req, res) => {
  try {
    // B11: Validate body is an object
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ success: false, error: 'Request body must be a JSON object of key-value settings.' });
    }

    const now = Math.floor(Date.now() / 1000);

    dbHelper.db.transaction(() => {
      for (const [key, val] of Object.entries(req.body)) {
        // B11: Reject unknown keys
        if (!ALLOWED_SETTINGS_KEYS.has(key)) {
          throw new Error(`Invalid setting key: '${key}'`);
        }

        // B11: Validate router_ip format
        if (key === 'router_ip' && !IP_REGEX.test(String(val))) {
          throw new Error(`Invalid IP address format for router_ip: '${val}'`);
        }

        // B04: Encrypt sudo_password before storing
        const storeVal = key === 'sudo_password' ? dbHelper.encrypt(String(val)) : String(val);
        dbHelper.statements.setSetting.run(key, storeVal, now);
      }
    })();

    res.json({ success: true, message: 'Settings updated successfully' });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// GET /api/settings/info - Server diagnostics
router.get('/info', (req, res) => {
  try {
    const systemInfo = {
      platform: process.platform,
      arch: process.arch,
      node_version: process.version,
      hostname: os.hostname(),
      uptime: os.uptime(),
      cpusCount: os.cpus().length,
      freeMemory: os.freemem(),
      totalMemory: os.totalmem()
    };
    res.json({ success: true, data: systemInfo });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/settings/scan - Manually trigger an immediate ARP scan
router.post('/scan', (req, res) => {
  try {
    if (orchestrator.isScanning) {
      return res.status(400).json({ success: false, error: 'A network scan is already in progress' });
    }

    // Run scan asynchronously
    orchestrator.runDiscoveryScan();

    res.json({ success: true, message: 'Network discovery scan triggered' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/settings/reset - Factory reset application database
// B12: Requires explicit confirmation payload to prevent accidental resets
router.post('/reset', (req, res) => {
  try {
    const { confirm } = req.body || {};
    if (confirm !== 'RESET_CONFIRMED') {
      return res.status(400).json({
        success: false,
        error: 'Factory reset requires explicit confirmation. Send { "confirm": "RESET_CONFIRMED" } in the request body.'
      });
    }

    dbHelper.resetDatabase();
    res.json({ success: true, message: 'Application database successfully reset to factory defaults' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
