# 🛡️ SENTINEL

### Advanced Home Network Command Center

> Military-grade network monitoring and management for your home. Full real-time visibility, threat intelligence, and control over every device on your network.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-18+-61DAFB?logo=react)](https://reactjs.org)
[![SQLite](https://img.shields.io/badge/SQLite-3-003B57?logo=sqlite)](https://sqlite.org)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?logo=socket.io)](https://socket.io)

---

## 🎯 What is SENTINEL?

SENTINEL is a **production-grade, enterprise-level home network management system**. It provides complete real-time monitoring, device discovery, threat detection, and access control for all devices connected to your home network (AirtelFibre or any router).

Unlike basic router admin panels, SENTINEL gives you:

- **🔍 Automatic Device Discovery** — Finds every device on your network using ARP scanning, mDNS, and SNMP
- **📊 Real-Time Metrics** — Live bandwidth charts, per-device latency, packet loss monitoring
- **🗺️ Network Topology** — Interactive visual map of your entire network
- **🚨 Intelligent Alerts** — Configurable triggers with severity levels and auto-resolution
- **🛡️ Threat Intelligence** — Port scanning, vulnerability detection, suspicious activity monitoring
- **🎮 Access Control** — Device groups, bandwidth policies, and access scheduling
- **🎨 Neubrutalism UI** — Bold, modern design with thick borders, hard shadows, and vibrant colors

---

<img width="2737" height="1565" alt="image" src="https://github.com/user-attachments/assets/26458438-1baa-4fae-8fe6-d943622d46be" />


## ✨ Features

### Core Monitoring
| Feature | Description |
|---------|-------------|
| **ARP Device Discovery** | Automatically finds all devices on your local network every 30 seconds |
| **ICMP Ping Monitoring** | Measures latency and packet loss to every device in real-time |
| **Bandwidth Monitoring** | Real-time upload/download throughput with 2-second resolution |
| **MAC Vendor Lookup** | Identifies device manufacturer from MAC address OUI database |
| **mDNS Discovery** | Finds smart devices advertising services (Chromecast, Apple TV, printers) |
| **SNMP Polling** | Queries compatible network devices for detailed interface metrics |
| **Port Scanning** | On-demand TCP port scan to identify running services |

### Dashboard Views
| View | Description |
|------|-------------|
| **Command Center** | Single-pane-of-glass dashboard with KPIs, charts, device grid, alerts |
| **Network Topology** | Interactive canvas-based network map with animated connections |
| **Device Manager** | Full device inventory with search, filter, sort, and detail panels |
| **Threat Center** | Security overview with open ports, vulnerabilities, suspicious activity |
| **Traffic Analysis** | Deep bandwidth analysis with historical trends and per-interface breakdown |
| **Access Control** | Device groups, bandwidth policies, and internet access schedules |
| **Alert Console** | Full alert log with rule editor, statistics, and bulk management |

### Alerting Engine
| Feature | Description |
|---------|-------------|
| **Configurable Rules** | Set custom thresholds for any metric (latency, bandwidth, packet loss) |
| **4 Severity Levels** | INFO → WARNING → CRITICAL → EMERGENCY with color-coded UI |
| **Auto-Resolution** | Alerts automatically resolve when the triggering condition clears |
| **Cooldown Periods** | Prevent alert storms with per-rule cooldown timers |
| **Default Rules** | Pre-configured alerts for common scenarios (new device, offline, high latency) |

---

## 🛠️ Tech Stack

### Backend
- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Real-Time**: Socket.IO
- **Database**: SQLite (better-sqlite3 with WAL mode)
- **Scanning**: arp (system), ping, net-snmp, multicast-dns
- **Metrics**: systeminformation
- **Scheduling**: node-cron
- **Logging**: winston

### Frontend
- **Build**: Vite
- **Framework**: React 18+
- **State**: Zustand
- **Charts**: Chart.js + react-chartjs-2
- **Icons**: Lucide React
- **HTTP**: Axios
- **Design**: Neubrutalism (custom CSS)

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18 or higher
- **npm** 9 or higher
- **macOS** or **Linux** (for ARP scanning)

### Installation

```bash
# Clone the repository
cd "Advance Home Network Management System"

# Install all dependencies
npm install

# Start the application
npm start
```

### Development Mode

```bash
# Terminal 1: Start backend with auto-reload
npm run dev:server

# Terminal 2: Start frontend with HMR
npm run dev:client
```

### Access the Dashboard

Open your browser and navigate to:

```
http://localhost:5173
```

The backend API runs on `http://localhost:3001` and the Vite dev server automatically proxies API requests.

---

## 📁 Project Structure

```
sentinel/
├── server/                    # Node.js backend
│   └── src/
│       ├── index.js          # Server entry point
│       ├── config.js         # Configuration
│       ├── database/         # SQLite schema & helpers
│       ├── scanners/         # Network scanning modules
│       ├── engine/           # Discovery, triggers, alerts
│       ├── api/              # REST API endpoints
│       └── websocket/        # Socket.IO handlers
│
├── client/                    # React frontend
│   └── src/
│       ├── styles/           # Neubrutalism CSS
│       ├── components/       # UI, charts, widgets, layout
│       ├── views/            # Page components
│       ├── store/            # Zustand state
│       ├── services/         # API & Socket clients
│       └── hooks/            # Custom React hooks
│
├── docs/                      # Documentation
│   ├── PRD.md                # Product Requirements
│   └── ARCHITECTURE.md       # System Architecture
│
└── README.md                  # This file
```

---

## ⚙️ Configuration

SENTINEL auto-configures for your network, but you can customize settings in `server/src/config.js`:

```javascript
module.exports = {
  // Server
  PORT: 3001,
  
  // Network scanning
  SCAN_INTERVAL_ARP: 30,        // seconds
  SCAN_INTERVAL_PING: 15,       // seconds
  SCAN_INTERVAL_BANDWIDTH: 2,   // seconds
  SCAN_INTERVAL_MDNS: 300,      // seconds
  SCAN_INTERVAL_SNMP: 60,       // seconds
  
  // Ping
  PING_TIMEOUT: 5,              // seconds
  PING_CONCURRENCY: 10,         // parallel pings
  
  // Device offline detection
  OFFLINE_THRESHOLD: 3,         // missed ARP cycles before marking offline
  
  // Data retention
  RETENTION_RAW_DAYS: 7,
  RETENTION_EVENTS_DAYS: 30,
  RETENTION_ALERTS_DAYS: 90,
  
  // SNMP
  SNMP_COMMUNITY: 'public',
  SNMP_VERSION: 1,
  
  // Port scanner
  COMMON_PORTS: [22, 80, 443, 445, 548, 554, 3389, 5000, 5353, 8080, 8443, 9090, 32400],
  PORT_TIMEOUT: 3000,           // ms
};
```

---

## 🔌 API Reference

### Devices
```
GET    /api/devices              # List all devices
GET    /api/devices/:id          # Device detail
PUT    /api/devices/:id          # Update device
POST   /api/devices/:id/scan     # Trigger port scan
POST   /api/devices/:id/block    # Block/unblock device
GET    /api/devices/:id/metrics  # Device metrics history
GET    /api/devices/:id/events   # Device event history
```

### Metrics
```
GET    /api/metrics/bandwidth    # Current + historical bandwidth
GET    /api/metrics/overview     # Dashboard KPI summary
GET    /api/metrics/history      # Historical metrics query
```

### Alerts
```
GET    /api/alerts               # List alert events
PUT    /api/alerts/:id/acknowledge  # Acknowledge alert
PUT    /api/alerts/:id/resolve      # Resolve alert
GET    /api/alerts/rules         # List alert rules
POST   /api/alerts/rules         # Create rule
PUT    /api/alerts/rules/:id     # Update rule
DELETE /api/alerts/rules/:id     # Delete rule
```

### System
```
GET    /api/health               # Health check
GET    /api/system/info          # System information
GET    /api/settings             # Get settings
PUT    /api/settings             # Update settings
POST   /api/system/scan          # Trigger full scan
```

---

## 🔄 WebSocket Events

### Server → Client
| Event | Description |
|-------|-------------|
| `metrics:bandwidth` | Real-time bandwidth data (every 2s) |
| `metrics:latency` | Per-device latency updates (every 15s) |
| `device:discovered` | New device found on network |
| `device:online` | Device came online |
| `device:offline` | Device went offline |
| `alert:triggered` | New alert fired |
| `alert:resolved` | Alert auto-resolved |
| `scan:complete` | Discovery scan finished |
| `system:stats` | System CPU/memory stats (every 10s) |

### Client → Server
| Event | Description |
|-------|-------------|
| `scan:trigger` | Request immediate full scan |
| `device:port-scan` | Request port scan on specific device |

---

## 🎨 Design System

SENTINEL uses a **Neubrutalism** design language:

- **Thick Borders**: 3px solid `#1A1A2E`
- **Hard Shadows**: `6px 6px 0 #1A1A2E` (no blur)
- **Bright Colors**: Yellow, Pink, Cyan, Lime, Coral, Purple
- **Bold Typography**: Space Grotesk (UI) + JetBrains Mono (data)
- **Interactive**: Hover lifts, active press collapses shadow
- **Chunky Radius**: 12px border-radius

---

## 📋 Documentation

- [Product Requirements Document (PRD)](docs/PRD.md) — Complete feature specifications
- [Architecture Document](docs/ARCHITECTURE.md) — System design, data flows, schemas

---

## 🔒 Security

- Runs on **localhost only** — not exposed to internet
- All scanner operations are **read-only**
- **Parameterized SQL** queries — no injection risk
- No external API calls or data transmission
- All data stored **locally** in SQLite

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments


- **[systeminformation](https://github.com/sebhildebrandt/systeminformation)** — System metrics collection
- **[Chart.js](https://www.chartjs.org/)** — Data visualization
- **[Socket.IO](https://socket.io/)** — Real-time communication
- **[Lucide](https://lucide.dev/)** — Beautiful icon library

---

<div align="center">
  <strong>🛡️ SENTINEL — Because your home network deserves enterprise-grade security.</strong>
</div>
