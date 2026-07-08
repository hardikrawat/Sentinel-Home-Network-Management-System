const EventEmitter = require('events');
const { v4: uuidv4 } = require('uuid');
const dbHelper = require('../database/db');

class TriggerEngine extends EventEmitter {
  constructor() {
    super();
    this.cooldowns = new Map(); // stores rule_id + device_id -> last fired timestamp
  }

  initialize(discoveryOrchestrator) {
    // Listen for new metric updates
    discoveryOrchestrator.on('metric:update', (metric) => {
      this.evaluateMetric(metric);
    });

    // Listen for device offline transitions
    discoveryOrchestrator.on('device:offline', (data) => {
      this.createEventAlert('device_offline', data.id, 0, `Device offline: ${data.ip}`);
    });

    // Listen for new device discovery
    discoveryOrchestrator.on('device:discovered', (device) => {
      this.createEventAlert('new_device_detected', device.id, 1, `New device discovered: ${device.ip_address} (${device.vendor})`);
    });

    console.log('Trigger Engine initialized and hooked to metrics stream.');
  }

  evaluateMetric(metric) {
    const { device_id, metric_type, value, timestamp } = metric;

    // Load active alert rules matching this metric type
    const rules = dbHelper.statements.getAlertRules.all().filter(
      (r) => r.enabled === 1 && r.metric_type === metric_type
    );

    for (const rule of rules) {
      // Evaluate device filter (if 'all' or device matches specific ID)
      if (rule.device_filter !== 'all' && rule.device_filter !== device_id) {
        continue;
      }

      // Check if threshold is breached
      const isBreached = this.evaluateCondition(value, rule.condition, rule.threshold);

      // Check if there is an active alert for this device + rule
      const activeAlert = dbHelper.statements.getActiveAlertByDeviceAndRule.get(device_id, rule.id);

      if (isBreached) {
        if (!activeAlert) {
          // Check cooldown to avoid alerts spamming
          const cooldownKey = `${rule.id}:${device_id}`;
          const lastFired = this.cooldowns.get(cooldownKey) || 0;
          const now = Math.floor(Date.now() / 1000);

          if (now - lastFired >= rule.cooldown_seconds) {
            this.fireAlert(rule, device_id, value, now);
            this.cooldowns.set(cooldownKey, now);
          }
        }
      } else {
        // If alert is active, but condition no longer breached, auto-resolve
        if (activeAlert) {
          this.resolveAlert(activeAlert.id);
        }
      }
    }
  }

  evaluateCondition(value, condition, threshold) {
    switch (condition) {
      case 'gt': return value > threshold;
      case 'lt': return value < threshold;
      case 'gte': return value >= threshold;
      case 'lte': return value <= threshold;
      case 'eq': return value === threshold;
      case 'neq': return value !== threshold;
      default: return false;
    }
  }

  fireAlert(rule, device_id, metricValue, timestamp) {
    const alertId = uuidv4();
    const device = dbHelper.statements.getDeviceById.get(device_id);
    const deviceName = device ? (device.custom_name || device.hostname || device.ip_address) : 'System';

    const alertEvent = {
      id: alertId,
      rule_id: rule.id,
      device_id,
      severity: rule.severity,
      title: `${rule.name} on ${deviceName}`,
      message: `Value ${metricValue} breached threshold ${rule.threshold} (${rule.condition}).`,
      metric_value: metricValue,
      status: 'active',
      created_at: timestamp
    };

    dbHelper.statements.insertAlertEvent.run(alertEvent);
    this.emit('alert:triggered', alertEvent);
  }

  resolveAlert(alertId) {
    const now = Math.floor(Date.now() / 1000);
    dbHelper.statements.updateAlertEventStatus.run({
      id: alertId,
      status: 'resolved',
      resolved_at: now
    });
    this.emit('alert:resolved', { id: alertId, resolved_at: now });
  }

  // B26: Generate event-driven alerts directly with cooldown enforcement
  createEventAlert(ruleId, deviceId, val, customMsg) {
    const rule = dbHelper.statements.getAlertRuleById.get(ruleId);
    if (!rule || rule.enabled === 0) return;

    // B26: Check cooldown to prevent repeated event alerts flooding
    const cooldownKey = `${ruleId}:${deviceId}`;
    const lastFired = this.cooldowns.get(cooldownKey) || 0;
    const now = Math.floor(Date.now() / 1000);
    if (now - lastFired < rule.cooldown_seconds) return;
    this.cooldowns.set(cooldownKey, now);

    const alertId = uuidv4();
    const device = dbHelper.statements.getDeviceById.get(deviceId);
    const deviceName = device ? (device.custom_name || device.hostname || device.ip_address) : 'System';

    const alertEvent = {
      id: alertId,
      rule_id: rule.id,
      device_id: deviceId,
      severity: rule.severity,
      title: `${rule.name}: ${deviceName}`,
      message: customMsg,
      metric_value: val,
      status: 'active',
      created_at: now
    };

    dbHelper.statements.insertAlertEvent.run(alertEvent);
    this.emit('alert:triggered', alertEvent);
  }
}

const triggerEngine = new TriggerEngine();
module.exports = triggerEngine;
