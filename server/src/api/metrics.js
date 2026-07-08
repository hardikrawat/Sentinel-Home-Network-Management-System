const express = require('express');
const router = express.Router();
const dbHelper = require('../database/db');

// GET /api/metrics/overview - Dashboard stats aggregator
router.get('/overview', (req, res) => {
  try {
    const devices = dbHelper.statements.getDevices.all();
    const activeAlerts = dbHelper.statements.getActiveAlerts.all();

    const stats = {
      total_devices: devices.length,
      online_devices: devices.filter(d => d.is_online === 1).length,
      offline_devices: devices.filter(d => d.is_online === 0).length,
      blocked_devices: devices.filter(d => d.is_blocked === 1).length,
      active_threats: activeAlerts.length,
      risk_score: 0
    };

    // Calculate aggregate risk score from per-device scores (set by updateRiskScores)
    const deviceRiskSum = devices.reduce((sum, d) => sum + (d.risk_score || 0), 0);
    stats.risk_score = devices.length > 0
      ? Math.min(100, Math.round(deviceRiskSum / devices.length))
      : 0;

    res.json({ success: true, data: stats });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/metrics/bandwidth - Gateway/WAN bandwidth stats
router.get('/bandwidth', (req, res) => {
  try {
    const { range = '1h' } = req.query;

    let timeDeltaSec = 3600;
    if (range === '6h') timeDeltaSec = 6 * 3600;
    if (range === '24h') timeDeltaSec = 24 * 3600;
    if (range === '7d') timeDeltaSec = 7 * 24 * 3600;

    const startTimestamp = Math.floor(Date.now() / 1000) - timeDeltaSec;
    const endTimestamp = Math.floor(Date.now() / 1000);

    const rxHistory = dbHelper.statements.getMetricsHistory.all(
      'system_gateway',
      'bandwidth_rx',
      startTimestamp,
      endTimestamp
    );

    const txHistory = dbHelper.statements.getMetricsHistory.all(
      'system_gateway',
      'bandwidth_tx',
      startTimestamp,
      endTimestamp
    );

    res.json({
      success: true,
      data: {
        rx: rxHistory,
        tx: txHistory
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/metrics/history - Query general metrics history
router.get('/history', (req, res) => {
  try {
    const { device, type = 'latency', range = '1h', interval } = req.query;

    if (!device) {
      return res.status(400).json({ success: false, error: 'device query parameter is required' });
    }

    let timeDeltaSec = 3600;
    if (range === '6h') timeDeltaSec = 6 * 3600;
    if (range === '24h') timeDeltaSec = 24 * 3600;
    if (range === '7d') timeDeltaSec = 7 * 24 * 3600;

    const startTimestamp = Math.floor(Date.now() / 1000) - timeDeltaSec;
    const endTimestamp = Math.floor(Date.now() / 1000);

    let data;
    if (interval) {
      // B31: Validate interval before use
      const intervalSec = parseInt(interval, 10);
      if (isNaN(intervalSec) || intervalSec <= 0) {
        return res.status(400).json({ success: false, error: 'Invalid interval parameter. Must be a positive integer (seconds).' });
      }
      // B32: Pass endTimestamp as 4th param to match updated getMetricsAggregated query
      data = dbHelper.statements.getMetricsAggregated.all(
        device, type, startTimestamp, endTimestamp, intervalSec
      );
    } else {
      data = dbHelper.statements.getMetricsHistory.all(
        device, type, startTimestamp, endTimestamp
      );
    }

    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
