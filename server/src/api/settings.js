const express = require('express');
const router = express.Router();
const os = require('os');
const dbHelper = require('../database/db');
const orchestrator = require('../engine/discovery-orchestrator');

// GET /api/settings - List all settings key/value pairs
router.get('/', (req, res) => {
  try {
    const list = dbHelper.statements.getSettings.all();
    const settingsObj = {};
    for (const item of list) {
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
    const now = Date.now();
    dbHelper.db.transaction(() => {
      for (const [key, val] of Object.entries(req.body)) {
        dbHelper.statements.setSetting.run(key, String(val), now);
      }
    })();
    res.json({ success: true, message: 'Settings updated successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/system/info - Server diagnostics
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

// POST /api/system/scan - Manually trigger an immediate ARP scan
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
router.post('/reset', (req, res) => {
  try {
    dbHelper.resetDatabase();
    res.json({ success: true, message: 'Application database successfully reset to factory defaults' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
