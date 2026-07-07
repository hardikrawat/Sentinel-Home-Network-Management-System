const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const dbHelper = require('../database/db');
const alertManager = require('../engine/alert-manager');

// GET /api/alerts - List all alert events
router.get('/', (req, res) => {
  try {
    const alerts = dbHelper.statements.getAlertEvents.all();
    res.json({ success: true, data: alerts });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/alerts/:id/acknowledge - Acknowledge alert
router.put('/:id/acknowledge', (req, res) => {
  try {
    alertManager.acknowledgeAlert(req.params.id);
    res.json({ success: true, message: 'Alert acknowledged' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/alerts/:id/resolve - Manually resolve active alert
router.put('/:id/resolve', (req, res) => {
  try {
    alertManager.resolveAlert(req.params.id);
    res.json({ success: true, message: 'Alert resolved' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/alerts/rules - Get all trigger rules
router.get('/rules', (req, res) => {
  try {
    const rules = dbHelper.statements.getAlertRules.all();
    res.json({ success: true, data: rules });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/alerts/rules - Create trigger rule
router.post('/rules', (req, res) => {
  try {
    const { name, description, metric_type, condition, threshold, severity, device_filter, enabled, cooldown_seconds } = req.body;
    
    const rule = {
      id: `rule_${uuidv4().substring(0, 8)}`,
      name,
      description,
      metric_type,
      condition,
      threshold: parseFloat(threshold),
      severity,
      device_filter: device_filter || 'all',
      enabled: enabled !== undefined ? (enabled ? 1 : 0) : 1,
      cooldown_seconds: parseInt(cooldown_seconds, 10) || 300,
      created_at: Math.floor(Date.now() / 1000)
    };

    dbHelper.statements.insertAlertRule.run(rule);
    res.json({ success: true, data: rule });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/alerts/rules/:id - Update alert rule
router.put('/rules/:id', (req, res) => {
  try {
    const { name, description, metric_type, condition, threshold, severity, device_filter, enabled, cooldown_seconds } = req.body;
    
    const rule = dbHelper.statements.getAlertRuleById.get(req.params.id);
    if (!rule) {
      return res.status(404).json({ success: false, error: 'Alert rule not found' });
    }

    const updates = {
      id: req.params.id,
      name: name !== undefined ? name : rule.name,
      description: description !== undefined ? description : rule.description,
      metric_type: metric_type !== undefined ? metric_type : rule.metric_type,
      condition: condition !== undefined ? condition : rule.condition,
      threshold: threshold !== undefined ? parseFloat(threshold) : rule.threshold,
      severity: severity !== undefined ? severity : rule.severity,
      device_filter: device_filter !== undefined ? device_filter : rule.device_filter,
      enabled: enabled !== undefined ? (enabled ? 1 : 0) : rule.enabled,
      cooldown_seconds: cooldown_seconds !== undefined ? parseInt(cooldown_seconds, 10) : rule.cooldown_seconds
    };

    dbHelper.statements.updateAlertRule.run(updates);
    res.json({ success: true, data: updates });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/alerts/rules/:id - Delete alert rule
router.delete('/rules/:id', (req, res) => {
  try {
    const rule = dbHelper.statements.getAlertRuleById.get(req.params.id);
    if (!rule) {
      return res.status(404).json({ success: false, error: 'Alert rule not found' });
    }

    dbHelper.statements.deleteAlertRule.run(req.params.id);
    res.json({ success: true, message: 'Alert rule deleted' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
