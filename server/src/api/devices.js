const express = require('express');
const router = express.Router();
const dbHelper = require('../database/db');
const portScanner = require('../scanners/port-scanner');
const orchestrator = require('../engine/discovery-orchestrator');
const blockExecutor = require('../scanners/block-executor');

// GET /api/devices - List all devices
router.get('/', (req, res) => {
  try {
    const devices = dbHelper.statements.getDevices.all();
    
    // Parse JSON metadata back
    const parsedDevices = devices.map(d => ({
      ...d,
      is_online: Boolean(d.is_online),
      is_blocked: Boolean(d.is_blocked),
      is_favorite: Boolean(d.is_favorite),
      metadata: JSON.parse(d.metadata || '{}')
    }));

    res.json({ success: true, data: parsedDevices });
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
      metadata: JSON.parse(device.metadata || '{}')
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

    const updates = {
      id: req.params.id,
      custom_name: custom_name !== undefined ? custom_name : device.custom_name,
      device_type: device_type !== undefined ? device_type : device.device_type,
      is_favorite: is_favorite !== undefined ? (is_favorite ? 1 : 0) : device.is_favorite,
      group_id: group_id !== undefined ? group_id : device.group_id,
      notes: notes !== undefined ? notes : device.notes,
      is_blocked: is_blocked !== undefined ? (is_blocked ? 1 : 0) : device.is_blocked
    };

    dbHelper.statements.updateDevice.run(updates);

    // Notify other components
    const updatedDevice = dbHelper.statements.getDeviceById.get(req.params.id);
    const parsedDevice = {
      ...updatedDevice,
      is_online: Boolean(updatedDevice.is_online),
      is_blocked: Boolean(updatedDevice.is_blocked),
      is_favorite: Boolean(updatedDevice.is_favorite),
      metadata: JSON.parse(updatedDevice.metadata || '{}')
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

    // Trigger TCP scan asynchronously
    res.json({ success: true, message: 'Port scan initiated' });

    console.log(`Port scan initiated for IP ${device.ip_address}...`);
    const openPorts = await portScanner.scanDevicePorts(device.ip_address);
    console.log(`Port scan completed for IP ${device.ip_address}. Found ${openPorts.length} open ports.`);

    // Save scan results in metadata
    const metadata = JSON.parse(device.metadata || '{}');
    metadata.open_ports = openPorts;
    metadata.last_port_scan = Math.floor(Date.now() / 1000);

    dbHelper.statements.updateDevice.run({
      id: device.id,
      metadata: JSON.stringify(metadata)
    });

    // Notify clients of updated port metrics
    orchestrator.emit('device:updated', {
      ...device,
      is_online: Boolean(device.is_online),
      is_blocked: Boolean(device.is_blocked),
      is_favorite: Boolean(device.is_favorite),
      metadata
    });

  } catch (err) {
    console.error('Error executing port scan:', err.message);
  }
});

// GET /api/devices/:id/metrics - Get historical latency/packet_loss metrics
router.get('/:id/metrics', (req, res) => {
  try {
    const { type = 'latency', limit = 100, range = '1h' } = req.query;
    
    // Range parsing: '1h', '6h', '24h', '7d'
    let timeDeltaSec = 3600;
    if (range === '6h') timeDeltaSec = 6 * 3600;
    if (range === '24h') timeDeltaSec = 24 * 3600;
    if (range === '7d') timeDeltaSec = 7 * 24 * 3600;

    const startTimestamp = Math.floor(Date.now() / 1000) - timeDeltaSec;
    const endTimestamp = Math.floor(Date.now() / 1000);

    const history = dbHelper.statements.getMetricsHistory.all(
      req.params.id,
      type,
      startTimestamp,
      endTimestamp
    );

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

    // Notify other components via WebSocket
    orchestrator.emit('device:updated', {
      ...device,
      is_blocked: Boolean(nextBlockStatus),
      is_online: Boolean(device.is_online),
      is_favorite: Boolean(device.is_favorite),
      metadata: JSON.parse(device.metadata || '{}')
    });

    res.json({ success: true, is_blocked: Boolean(nextBlockStatus) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/devices/:id/events - Get event log history for a device
router.get('/:id/events', (req, res) => {
  try {
    const events = dbHelper.db.prepare(`
      SELECT * FROM events 
      WHERE device_id = ? 
      ORDER BY timestamp DESC 
      LIMIT 100
    `).all(req.params.id);

    const parsedEvents = events.map(e => ({
      ...e,
      data: JSON.parse(e.data || '{}')
    }));

    res.json({ success: true, data: parsedEvents });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
