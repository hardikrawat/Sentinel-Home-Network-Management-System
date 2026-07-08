const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const dbHelper = require('../database/db');
const alertManager = require('../engine/alert-manager');

// B10: Valid values for alert rule fields
const VALID_METRIC_TYPES = ['latency', 'packet_loss', 'bandwidth_rx', 'bandwidth_tx', 'availability', 'discovery'];
const VALID_CONDITIONS = ['gt', 'lt', 'gte', 'lte', 'eq', 'neq', 'new', 'offline'];
const VALID_SEVERITIES = ['info', 'warning', 'critical'];

// B10: Sanitize text to prevent XSS
const sanitize = (str) => str ? String(str).replace(/[<>]/g, '').trim() : '';

// GET /api/alerts - List all alert events
router.get('/', (req, res) => {
  try {
    // B21: Pagination
    const { page = 1, limit = 100 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const maxLimit = Math.min(parseInt(limit, 10) || 100, 500);
    const offset = (pageNum - 1) * maxLimit;

    const alerts = dbHelper.db.prepare(`
      SELECT ae.*, d.custom_name, d.hostname, d.ip_address, r.name as rule_name 
      FROM alert_events ae
      LEFT JOIN devices d ON ae.device_id = d.id
      LEFT JOIN alert_rules r ON ae.rule_id = r.id
      ORDER BY ae.created_at DESC
      LIMIT ? OFFSET ?
    `).all(maxLimit, offset);

    const total = dbHelper.db.prepare(`SELECT COUNT(*) as count FROM alert_events`).get().count;
    res.json({ success: true, data: alerts, meta: { page: pageNum, limit: maxLimit, total } });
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

    // B10: Input validation
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return res.status(400).json({ success: false, error: 'Name is required and must be a non-empty string' });
    }
    if (name.length > 200) {
      return res.status(400).json({ success: false, error: 'Name must be under 200 characters' });
    }
    if (!metric_type || !VALID_METRIC_TYPES.includes(metric_type)) {
      return res.status(400).json({ success: false, error: `Invalid metric_type. Must be one of: ${VALID_METRIC_TYPES.join(', ')}` });
    }
    if (!condition || !VALID_CONDITIONS.includes(condition)) {
      return res.status(400).json({ success: false, error: `Invalid condition. Must be one of: ${VALID_CONDITIONS.join(', ')}` });
    }
    if (!severity || !VALID_SEVERITIES.includes(severity)) {
      return res.status(400).json({ success: false, error: `Invalid severity. Must be one of: ${VALID_SEVERITIES.join(', ')}` });
    }
    if (threshold === undefined || threshold === null || isNaN(parseFloat(threshold))) {
      return res.status(400).json({ success: false, error: 'threshold must be a valid number' });
    }

    const rule = {
      id: `rule_${uuidv4()}`, // B16: Full UUID instead of truncated 8-char
      name: sanitize(name),
      description: sanitize(description || ''),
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

    // B10: Validate provided fields on update too
    if (metric_type && !VALID_METRIC_TYPES.includes(metric_type)) {
      return res.status(400).json({ success: false, error: `Invalid metric_type. Must be one of: ${VALID_METRIC_TYPES.join(', ')}` });
    }
    if (condition && !VALID_CONDITIONS.includes(condition)) {
      return res.status(400).json({ success: false, error: `Invalid condition. Must be one of: ${VALID_CONDITIONS.join(', ')}` });
    }
    if (severity && !VALID_SEVERITIES.includes(severity)) {
      return res.status(400).json({ success: false, error: `Invalid severity. Must be one of: ${VALID_SEVERITIES.join(', ')}` });
    }

    const updates = {
      id: req.params.id,
      name: name !== undefined ? sanitize(name) : rule.name,
      description: description !== undefined ? sanitize(description) : rule.description,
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
