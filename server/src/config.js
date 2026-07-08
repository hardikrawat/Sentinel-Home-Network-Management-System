const path = require('path');

module.exports = {
  PORT: process.env.PORT || 3001,
  DB_PATH: path.join(__dirname, '../data/sentinel.db'),

  // B05: Authentication & CORS
  API_TOKEN: process.env.SENTINEL_API_TOKEN || null,
  ALLOWED_ORIGINS: process.env.SENTINEL_CORS_ORIGINS ? process.env.SENTINEL_CORS_ORIGINS.split(',') : ['http://localhost:5173', 'http://localhost:3000'],
  
  // Scanning Intervals (in seconds)
  SCAN_INTERVAL_ARP: 30,
  SCAN_INTERVAL_PING: 15,
  SCAN_INTERVAL_BANDWIDTH: 2,
  SCAN_INTERVAL_MDNS: 300,
  SCAN_INTERVAL_SNMP: 60,

  // Scanner Details
  PING_TIMEOUT: 5, // in seconds
  PING_CONCURRENCY: 10,
  OFFLINE_THRESHOLD: 3, // missed scans before marked offline
  PORT_TIMEOUT: 2000, // ms

  // SNMP Configuration (B36: overridable via env var)
  SNMP_COMMUNITY: process.env.SNMP_COMMUNITY || 'public',
  SNMP_VERSION: 1,

  // Common TCP Ports to scan
  COMMON_PORTS: [
    22,   // SSH
    80,   // HTTP
    443,  // HTTPS
    445,  // SMB
    548,  // AFP
    554,  // RTSP
    3389, // RDP
    5000, // NAS Synology Web
    5353, // mDNS
    8080, // HTTP Alternate
    8443, // HTTPS Alternate
    9090, // Cockpit
    32400 // Plex
  ],

  // Data Retention (in days)
  RETENTION_RAW_DAYS: 7,
  RETENTION_EVENTS_DAYS: 30,
  RETENTION_ALERTS_DAYS: 90
};
