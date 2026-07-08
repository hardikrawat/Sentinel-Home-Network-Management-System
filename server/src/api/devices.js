const express = require('express');
const router = express.Router();
const dbHelper = require('../database/db');
const portScanner = require('../scanners/port-scanner');
const orchestrator = require('../engine/discovery-orchestrator');
const blockExecutor = require('../scanners/block-executor');

// B17: Safe JSON parser to avoid crashes on malformed metadata
const safeJsonParse = (str, fallback = {}) => {
  try { return JSON.parse(str || JSON.stringify(fallback)); }
  catch (_) { return fallback; }
};

// B27: Cache the events prepared statement outside the handler
const getDeviceEventsStmt = dbHelper.db.prepare(`
  SELECT * FROM events WHERE device_id = ? ORDER BY timestamp DESC LIMIT 100
`);

// GET /api/devices - List all devices
router.get('/', (req, res) => {
  try {
    // B21: Pagination support
    const { page = 1, limit = 200 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const maxLimit = Math.min(parseInt(limit, 10) || 200, 500);
    const offset = (pageNum - 1) * maxLimit;

    const devices = dbHelper.db.prepare(`SELECT * FROM devices LIMIT ? OFFSET ?`).all(maxLimit, offset);
    const total = dbHelper.db.prepare(`SELECT COUNT(*) as count FROM devices`).get().count;

    const parsedDevices = devices.map(d => ({
      ...d,
      is_online: Boolean(d.is_online),
      is_blocked: Boolean(d.is_blocked),
      is_favorite: Boolean(d.is_favorite),
      metadata: safeJsonParse(d.metadata) // B17
    }));

    res.json({ success: true, data: parsedDevices, meta: { page: pageNum, limit: maxLimit, total } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/devices/:id - Get device by ID
router.get('/:id', (req, res) => {
  try {
    const device = dbHelper.statements.getDeviceById.get(req.params.id);
    if (!device) {
      return res.status(404).json({ success: false, error: 'Device not found' });
    }

    const parsedDevice = {
      ...device,
      is_online: Boolean(device.is_online),
      is_blocked: Boolean(device.is_blocked),
      is_favorite: Boolean(device.is_favorite),
      metadata: safeJsonParse(device.metadata) // B17
    };

    res.json({ success: true, data: parsedDevice });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/devices/:id - Update device properties
router.put('/:id', (req, res) => {
  try {
    const { custom_name, device_type, is_favorite, group_id, notes, is_blocked } = req.body;

    const device = dbHelper.statements.getDeviceById.get(req.params.id);
    if (!device) {
      return res.status(404).json({ success: false, error: 'Device not found' });
    }

    // B40: Validate group_id exists before updating
    if (group_id !== undefined && group_id !== null && group_id !== '') {
      const groupExists = dbHelper.statements.getGroupById.get(group_id);
      if (!groupExists) {
        return res.status(400).json({ success: false, error: `Group '${group_id}' does not exist` });
      }
    }

    const updates = {
      id: req.params.id,
      custom_name: custom_name !== undefined ? custom_name : device.custom_name,
      device_type: device_type !== undefined ? device_type : device.device_type,
      is_favorite: is_favorite !== undefined ? (is_favorite ? 1 : 0) : device.is_favorite,
      group_id: group_id !== undefined ? (group_id || null) : device.group_id,
      notes: notes !== undefined ? notes : device.notes,
      is_blocked: is_blocked !== undefined ? (is_blocked ? 1 : 0) : device.is_blocked
    };

    dbHelper.statements.updateDevice.run(updates);

    const updatedDevice = dbHelper.statements.getDeviceById.get(req.params.id);
    const parsedDevice = {
      ...updatedDevice,
      is_online: Boolean(updatedDevice.is_online),
      is_blocked: Boolean(updatedDevice.is_blocked),
      is_favorite: Boolean(updatedDevice.is_favorite),
      metadata: safeJsonParse(updatedDevice.metadata) // B17
    };

    orchestrator.emit('device:updated', parsedDevice);
    res.json({ success: true, data: parsedDevice });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/devices/:id/scan - Trigger port scan
router.post('/:id/scan', async (req, res) => {
  try {
    const device = dbHelper.statements.getDeviceById.get(req.params.id);
    if (!device) {
      return res.status(404).json({ success: false, error: 'Device not found' });
    }

    if (!device.is_online) {
      return res.status(400).json({ success: false, error: 'Cannot scan offline device' });
    }

    // Respond immediately — scan runs in background (B07: avoids response-after-send)
    res.json({ success: true, message: 'Port scan initiated' });

    console.log(`Port scan initiated for IP ${device.ip_address}...`);
    const openPorts = await portScanner.scanDevicePorts(device.ip_address);
    console.log(`Port scan completed for IP ${device.ip_address}. Found ${openPorts.length} open ports.`);

    // B07: Re-fetch fresh device to avoid overwriting concurrent updates
    const freshDevice = dbHelper.statements.getDeviceById.get(req.params.id);
    if (!freshDevice) return; // device was deleted during scan

    const metadata = safeJsonParse(freshDevice.metadata);
    metadata.open_ports = openPorts;
    metadata.last_port_scan = Math.floor(Date.now() / 1000);

    dbHelper.statements.updateDevice.run({
      id: freshDevice.id,
      metadata: JSON.stringify(metadata)
    });

    orchestrator.emit('device:updated', {
      ...freshDevice,
      is_online: Boolean(freshDevice.is_online),
      is_blocked: Boolean(freshDevice.is_blocked),
      is_favorite: Boolean(freshDevice.is_favorite),
      metadata
    });
  } catch (err) {
    console.error('Error executing port scan:', err.message);
  }
});

// GET /api/devices/:id/metrics - Get historical latency/packet_loss metrics
router.get('/:id/metrics', (req, res) => {
  try {
    const { type = 'latency', range = '1h' } = req.query;
    // B30: Use limit param properly
    const maxLimit = Math.min(parseInt(req.query.limit, 10) || 100, 1000);

    let timeDeltaSec = 3600;
    if (range === '6h') timeDeltaSec = 6 * 3600;
    if (range === '24h') timeDeltaSec = 24 * 3600;
    if (range === '7d') timeDeltaSec = 7 * 24 * 3600;

    const startTimestamp = Math.floor(Date.now() / 1000) - timeDeltaSec;
    const endTimestamp = Math.floor(Date.now() / 1000);

    // B30: Apply limit
    const history = dbHelper.db.prepare(`
      SELECT value, timestamp FROM metrics
      WHERE device_id = ? AND metric_type = ? AND timestamp >= ? AND timestamp <= ?
      ORDER BY timestamp ASC
      LIMIT ?
    `).all(req.params.id, type, startTimestamp, endTimestamp, maxLimit);

    res.json({ success: true, data: history });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/devices/:id/block - Toggle block status (ARP spoofing or system firewall block simulation)
router.post('/:id/block', async (req, res) => {
  try {
    const device = dbHelper.statements.getDeviceById.get(req.params.id);
    if (!device) {
      return res.status(404).json({ success: false, error: 'Device not found' });
    }

    const nextBlockStatus = device.is_blocked === 1 ? 0 : 1;

    // Call ARP isolation engine
    await blockExecutor.enforceBlockDevice(device.ip_address, device.mac_address, nextBlockStatus === 1, device.id);

    dbHelper.statements.updateDevice.run({
      id: device.id,
      is_blocked: nextBlockStatus
    });

    // Log the firewall rule change event
    dbHelper.statements.insertEvent.run(
      nextBlockStatus === 1 ? 'device_blocked' : 'device_unblocked',
      device.id,
      JSON.stringify({ ip: device.ip_address, mac: device.mac_address }),
      Math.floor(Date.now() / 1000)
    );

    orchestrator.emit('device:updated', {
      ...device,
      is_blocked: Boolean(nextBlockStatus),
      is_online: Boolean(device.is_online),
      is_favorite: Boolean(device.is_favorite),
      metadata: safeJsonParse(device.metadata) // B17
    });

    res.json({ success: true, is_blocked: Boolean(nextBlockStatus) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/devices/:id/events - Get event log history for a device
router.get('/:id/events', (req, res) => {
  try {
    // B27: Use pre-cached prepared statement
    const events = getDeviceEventsStmt.all(req.params.id);

    const parsedEvents = events.map(e => ({
      ...e,
      data: safeJsonParse(e.data) // B17
    }));

    res.json({ success: true, data: parsedEvents });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
