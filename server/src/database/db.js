const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const config = require('../config');
const schema = require('./schema');

// Encryption helpers for sensitive data (e.g., sudo password)
const ENCRYPTION_KEY = crypto.createHash('sha256').update(os.hostname() + 'sentinel-secret-key').digest();
const IV_LENGTH = 16;

function encrypt(text) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-cbc', ENCRYPTION_KEY, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

function decrypt(text) {
  try {
    const parts = text.split(':');
    if (parts.length < 2) return text; // backward compat with plaintext
    const iv = Buffer.from(parts[0], 'hex');
    const encrypted = parts.slice(1).join(':');
    const decipher = crypto.createDecipheriv('aes-256-cbc', ENCRYPTION_KEY, iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (_) {
    return text; // fallback for plaintext values
  }
}

// Ensure parent directories exist
const dbDir = path.dirname(config.DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Open SQLite database
const db = new Database(config.DB_PATH);

// Enable WAL journal mode for concurrent read/write optimization
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize schema
db.exec(schema);

// Cache prepared statements for performance
// B03: Whitelist of allowed column names to prevent SQL injection in dynamic updates
const ALLOWED_DEVICE_COLUMNS = new Set([
  'mac_address', 'ip_address', 'hostname', 'vendor', 'device_type',
  'custom_name', 'first_seen', 'last_seen', 'is_online', 'is_blocked',
  'is_favorite', 'group_id', 'risk_score', 'notes', 'metadata'
]);

const statements = {
  // Device Queries
  insertDevice: db.prepare(`
    INSERT INTO devices (id, mac_address, ip_address, hostname, vendor, device_type, custom_name, first_seen, last_seen, is_online, metadata)
    VALUES (@id, @mac_address, @ip_address, @hostname, @vendor, @device_type, @custom_name, @first_seen, @last_seen, @is_online, @metadata)
  `),
  updateDevice: {
    run: (updates) => {
      const { id, ...fields } = updates;
      // Filter out undefined fields AND validate against whitelist to prevent SQL injection
      const keys = Object.keys(fields).filter(k => fields[k] !== undefined && ALLOWED_DEVICE_COLUMNS.has(k));
      if (keys.length === 0) return { changes: 0 };
      
      const setClause = keys.map(k => `${k} = ?`).join(', ');
      const values = keys.map(k => fields[k]);
      values.push(id);
      
      return db.prepare(`UPDATE devices SET ${setClause} WHERE id = ?`).run(...values);
    }
  },
  getDevices: db.prepare(`SELECT * FROM devices`),
  getDeviceById: db.prepare(`SELECT * FROM devices WHERE id = ?`),
  getDeviceByMac: db.prepare(`SELECT * FROM devices WHERE mac_address = ?`),
  setAllOffline: db.prepare(`UPDATE devices SET is_online = 0`),

  // Metric Queries
  insertMetric: db.prepare(`
    INSERT INTO metrics (device_id, metric_type, value, timestamp)
    VALUES (?, ?, ?, ?)
  `),
  getMetricsHistory: db.prepare(`
    SELECT value, timestamp FROM metrics 
    WHERE device_id = ? AND metric_type = ? AND timestamp >= ? AND timestamp <= ?
    ORDER BY timestamp ASC
  `),
  // B32: Added endTimestamp upper bound. Params: device_id, metric_type, startTimestamp, endTimestamp, intervalSec
  getMetricsAggregated: db.prepare(`
    SELECT AVG(value) as avg_val, MAX(value) as max_val, MIN(value) as min_val, timestamp
    FROM metrics
    WHERE device_id = ? AND metric_type = ? AND timestamp >= ? AND timestamp <= ?
    GROUP BY (timestamp / ?)
    ORDER BY timestamp ASC
  `),

  // Alert Rule Queries
  insertAlertRule: db.prepare(`
    INSERT INTO alert_rules (id, name, description, metric_type, condition, threshold, severity, device_filter, enabled, cooldown_seconds, created_at)
    VALUES (@id, @name, @description, @metric_type, @condition, @threshold, @severity, @device_filter, @enabled, @cooldown_seconds, @created_at)
  `),
  getAlertRules: db.prepare(`SELECT * FROM alert_rules`),
  getAlertRuleById: db.prepare(`SELECT * FROM alert_rules WHERE id = ?`),
  updateAlertRule: db.prepare(`
    UPDATE alert_rules SET
      name = @name,
      description = @description,
      metric_type = @metric_type,
      condition = @condition,
      threshold = @threshold,
      severity = @severity,
      device_filter = @device_filter,
      enabled = @enabled,
      cooldown_seconds = @cooldown_seconds
    WHERE id = @id
  `),
  deleteAlertRule: db.prepare(`DELETE FROM alert_rules WHERE id = ?`),

  // Alert Event Queries
  insertAlertEvent: db.prepare(`
    INSERT INTO alert_events (id, rule_id, device_id, severity, title, message, metric_value, status, created_at)
    VALUES (@id, @rule_id, @device_id, @severity, @title, @message, @metric_value, @status, @created_at)
  `),
  getAlertEvents: db.prepare(`
    SELECT ae.*, d.custom_name, d.hostname, d.ip_address, r.name as rule_name 
    FROM alert_events ae
    LEFT JOIN devices d ON ae.device_id = d.id
    LEFT JOIN alert_rules r ON ae.rule_id = r.id
    ORDER BY ae.created_at DESC
  `),
  getActiveAlerts: db.prepare(`SELECT * FROM alert_events WHERE status = 'active'`),
  getActiveAlertByDeviceAndRule: db.prepare(`
    SELECT * FROM alert_events 
    WHERE device_id = ? AND rule_id = ? AND status = 'active'
  `),
  updateAlertEventStatus: db.prepare(`
    UPDATE alert_events SET 
      status = @status, 
      resolved_at = @resolved_at 
    WHERE id = @id
  `),

  // Event Log Queries
  insertEvent: db.prepare(`
    INSERT INTO events (event_type, device_id, data, timestamp)
    VALUES (?, ?, ?, ?)
  `),
  getEvents: db.prepare(`
    SELECT e.*, d.custom_name, d.hostname 
    FROM events e
    LEFT JOIN devices d ON e.device_id = d.id
    ORDER BY e.timestamp DESC LIMIT 100
  `),

  // Group Queries
  insertGroup: db.prepare(`
    INSERT INTO device_groups (id, name, color, icon, bandwidth_limit, created_at)
    VALUES (@id, @name, @color, @icon, @bandwidth_limit, @created_at)
  `),
  getGroups: db.prepare(`SELECT * FROM device_groups`),
  getGroupById: db.prepare(`SELECT * FROM device_groups WHERE id = ?`),
  updateGroup: db.prepare(`
    UPDATE device_groups SET
      name = @name,
      color = @color,
      icon = @icon,
      bandwidth_limit = @bandwidth_limit
    WHERE id = @id
  `),
  deleteGroup: db.prepare(`DELETE FROM device_groups WHERE id = ?`),

  // Settings Queries
  getSetting: db.prepare(`SELECT value FROM settings WHERE key = ?`),
  setSetting: db.prepare(`
    INSERT INTO settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `),
  getSettings: db.prepare(`SELECT * FROM settings`)
};

// Batch insert helper for metrics (improves performance by doing transactions)
const insertMetricBatch = db.transaction((batch) => {
  for (const item of batch) {
    statements.insertMetric.run(item.device_id, item.metric_type, item.value, item.timestamp);
  }
});

// Setup default configuration/alert rules if first run
const setupDefaults = () => {
  const check = db.prepare(`SELECT COUNT(*) as count FROM alert_rules`).get();
  if (check.count === 0) {
    const rules = [
      {
        id: 'new_device_detected',
        name: 'New Device Discovered',
        description: 'Fired when a new device connects to the home network for the first time.',
        metric_type: 'discovery',
        condition: 'new',
        threshold: 1,
        severity: 'info',
        device_filter: 'all',
        enabled: 1,
        cooldown_seconds: 60,
        created_at: Math.floor(Date.now() / 1000)
      },
      {
        id: 'device_offline',
        name: 'Device Went Offline',
        description: 'Fired when a known device becomes unreachable.',
        metric_type: 'availability',
        condition: 'offline',
        threshold: 0,
        severity: 'warning',
        device_filter: 'all',
        enabled: 1,
        cooldown_seconds: 60,
        created_at: Math.floor(Date.now() / 1000)
      },
      {
        id: 'high_latency',
        name: 'High Latency Spike',
        description: 'Fired when latency to a device exceeds 100ms.',
        metric_type: 'latency',
        condition: 'gt',
        threshold: 100,
        severity: 'warning',
        device_filter: 'all',
        enabled: 1,
        cooldown_seconds: 300,
        created_at: Math.floor(Date.now() / 1000)
      },
      {
        id: 'packet_loss',
        name: 'Packet Loss Detected',
        description: 'Fired when ping responses indicate packet loss above 5%.',
        metric_type: 'packet_loss',
        condition: 'gt',
        threshold: 5,
        severity: 'critical',
        device_filter: 'all',
        enabled: 1,
        cooldown_seconds: 300,
        created_at: Math.floor(Date.now() / 1000)
      }
    ];

    const insertRule = db.prepare(`
      INSERT INTO alert_rules (id, name, description, metric_type, condition, threshold, severity, device_filter, enabled, cooldown_seconds, created_at)
      VALUES (@id, @name, @description, @metric_type, @condition, @threshold, @severity, @device_filter, @enabled, @cooldown_seconds, @created_at)
    `);

    db.transaction(() => {
      for (const rule of rules) {
        insertRule.run(rule);
      }
    })();
    console.log('Installed default alert rules.');
  }

  // Set default router settings
  const routerIp = db.prepare(`SELECT value FROM settings WHERE key = 'router_ip'`).get();
  if (!routerIp) {
    statements.setSetting.run('router_ip', '192.168.1.1', Date.now());
    statements.setSetting.run('network_subnet', '192.168.1.0/24', Date.now());
    statements.setSetting.run('isp_bandwidth_limit_rx', '100', Date.now()); // 100 Mbps default
    statements.setSetting.run('isp_bandwidth_limit_tx', '100', Date.now()); 
  }

  // Register local loopback gateway monitor to satisfy referential constraint rules
  const gatewayDevice = db.prepare(`SELECT id FROM devices WHERE id = 'system_gateway'`).get();
  if (!gatewayDevice) {
    db.prepare(`
      INSERT INTO devices (id, mac_address, ip_address, hostname, vendor, device_type, custom_name, first_seen, last_seen, is_online, metadata)
      VALUES ('system_gateway', '00:00:00:00:00:00', '127.0.0.1', 'system_gateway', 'SENTINEL', 'router', 'SENTINEL Gateway Monitor', ?, ?, 1, '{}')
    `).run(Math.floor(Date.now() / 1000), Math.floor(Date.now() / 1000));
    console.log('Registered system_gateway loopback monitor device.');
  }
};

setupDefaults();

module.exports = {
  db,
  statements,
  insertMetricBatch,
  encrypt,
  decrypt,
  
  // Database Maintenance
  housekeep: () => {
    const now = Math.floor(Date.now() / 1000);
    const dayAgo = now - (24 * 60 * 60);
    
    console.log('Running database metrics rollups/downsampling...');
    
    try {
      // 1. Fetch metrics older than 24 hours to aggregate hourly
      const rawOldMetrics = db.prepare(`
        SELECT device_id, metric_type, AVG(value) as avg_val, (timestamp / 3600) * 3600 as hour_bucket
        FROM metrics
        WHERE timestamp < ? AND timestamp >= ?
        GROUP BY device_id, metric_type, hour_bucket
      `).all(dayAgo, now - (config.RETENTION_RAW_DAYS * 24 * 60 * 60));

      if (rawOldMetrics.length > 0) {
        db.transaction(() => {
          for (const m of rawOldMetrics) {
            // Delete raw logs for this hour range
            db.prepare(`
              DELETE FROM metrics 
              WHERE device_id = ? AND metric_type = ? AND timestamp >= ? AND timestamp < ?
            `).run(m.device_id, m.metric_type, m.hour_bucket, m.hour_bucket + 3600);

            // Re-insert single aggregated rollup point
            db.prepare(`
              INSERT INTO metrics (device_id, metric_type, value, timestamp)
              VALUES (?, ?, ?, ?)
            `).run(m.device_id, m.metric_type, m.avg_val, m.hour_bucket);
          }
        })();
        console.log(`Successfully compressed ${rawOldMetrics.length} metric streams into hourly rollups.`);
      }
    } catch (err) {
      console.error('Error during metrics rollups:', err.message);
    }

    const deleteMetricsBefore = now - (config.RETENTION_RAW_DAYS * 24 * 60 * 60);
    const deleteEventsBefore = now - (config.RETENTION_EVENTS_DAYS * 24 * 60 * 60);
    const deleteAlertsBefore = now - (config.RETENTION_ALERTS_DAYS * 24 * 60 * 60);

    const metricsCount = db.prepare(`DELETE FROM metrics WHERE timestamp < ?`).run(deleteMetricsBefore).changes;
    const eventsCount = db.prepare(`DELETE FROM events WHERE timestamp < ?`).run(deleteEventsBefore).changes;
    const alertsCount = db.prepare(`DELETE FROM alert_events WHERE status = 'resolved' AND resolved_at < ?`).run(deleteAlertsBefore).changes;

    // B20: Only VACUUM if significant data was deleted to avoid blocking
    if (metricsCount + eventsCount + alertsCount > 100) {
      db.exec('VACUUM');
    }
    
    console.log(`Database housekeep complete: Deleted ${metricsCount} raw metrics, ${eventsCount} events, and ${alertsCount} alert records.`);
    return { metricsCount, eventsCount, alertsCount };
  },

  resetDatabase: () => {
    const sudoPassword = db.prepare("SELECT value FROM settings WHERE key = 'sudo_password'").get()?.value;

    db.transaction(() => {
      db.prepare('DELETE FROM devices').run();
      db.prepare('DELETE FROM metrics').run();
      db.prepare('DELETE FROM alert_rules').run();
      db.prepare('DELETE FROM alert_events').run();
      db.prepare('DELETE FROM events').run();
      db.prepare('DELETE FROM device_groups').run();
      db.prepare('DELETE FROM settings').run();
    })();
    setupDefaults();

    if (sudoPassword) {
      // B04: Encrypt the sudo password before re-inserting after reset
      const encryptedPassword = encrypt(sudoPassword);
      db.prepare(`
        INSERT INTO settings (key, value, updated_at)
        VALUES ('sudo_password', ?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
      `).run(encryptedPassword, Math.floor(Date.now() / 1000));
    }
  }
};
