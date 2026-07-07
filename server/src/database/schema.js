const schema = `
-- Core device inventory
CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  mac_address TEXT UNIQUE NOT NULL,
  ip_address TEXT,
  hostname TEXT,
  vendor TEXT,
  device_type TEXT DEFAULT 'unknown',
  custom_name TEXT,
  first_seen INTEGER,
  last_seen INTEGER,
  is_online INTEGER DEFAULT 0,
  is_blocked INTEGER DEFAULT 0,
  is_favorite INTEGER DEFAULT 0,
  group_id TEXT,
  risk_score REAL DEFAULT 0,
  notes TEXT,
  metadata TEXT
);

-- Time-series metrics (bandwidth, latency, packet loss)
CREATE TABLE IF NOT EXISTS metrics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id TEXT NOT NULL,
  metric_type TEXT NOT NULL,
  value REAL NOT NULL,
  timestamp INTEGER NOT NULL,
  FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE
);

-- Alert definitions (trigger rules)
CREATE TABLE IF NOT EXISTS alert_rules (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  metric_type TEXT NOT NULL,
  condition TEXT NOT NULL,
  threshold REAL NOT NULL,
  severity TEXT NOT NULL,
  device_filter TEXT DEFAULT 'all',
  enabled INTEGER DEFAULT 1,
  cooldown_seconds INTEGER DEFAULT 300,
  created_at INTEGER
);

-- Alert events (triggered alerts)
CREATE TABLE IF NOT EXISTS alert_events (
  id TEXT PRIMARY KEY,
  rule_id TEXT,
  device_id TEXT,
  severity TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT,
  metric_value REAL,
  status TEXT DEFAULT 'active',
  created_at INTEGER,
  resolved_at INTEGER,
  FOREIGN KEY (rule_id) REFERENCES alert_rules(id) ON DELETE SET NULL,
  FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE
);

-- Network events log
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  device_id TEXT,
  data TEXT,
  timestamp INTEGER NOT NULL,
  FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE SET NULL
);

-- Device groups
CREATE TABLE IF NOT EXISTS device_groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT,
  icon TEXT,
  bandwidth_limit REAL,
  created_at INTEGER
);

-- Access control schedules
CREATE TABLE IF NOT EXISTS access_schedules (
  id TEXT PRIMARY KEY,
  device_id TEXT,
  group_id TEXT,
  schedule TEXT NOT NULL,
  enabled INTEGER DEFAULT 1,
  FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE,
  FOREIGN KEY (group_id) REFERENCES device_groups(id) ON DELETE CASCADE
);

-- System settings
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_metrics_device_time ON metrics(device_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_metrics_type_time ON metrics(metric_type, timestamp);
CREATE INDEX IF NOT EXISTS idx_events_time ON events(timestamp);
CREATE INDEX IF NOT EXISTS idx_alert_events_status ON alert_events(status);
CREATE INDEX IF NOT EXISTS idx_devices_online ON devices(is_online);
CREATE INDEX IF NOT EXISTS idx_devices_mac ON devices(mac_address);
`;

module.exports = schema;
