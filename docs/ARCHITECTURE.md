# 🏗️ SENTINEL — System Architecture Document

**Version**: 1.0  
**Date**: July 7, 2026  
**Classification**: INTERNAL — ENGINEERING

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Backend Architecture](#2-backend-architecture)
3. [Frontend Architecture](#3-frontend-architecture)
4. [Database Architecture](#4-database-architecture)
5. [Scanner Pipeline](#5-scanner-pipeline)
6. [Real-Time Communication](#6-real-time-communication)
7. [Alert Engine](#7-alert-engine)
8. [Data Flow Diagrams](#8-data-flow-diagrams)
9. [Directory Structure](#9-directory-structure)
10. [Security Considerations](#10-security-considerations)
11. [Performance Design](#11-performance-design)
12. [Deployment Architecture](#12-deployment-architecture)

---

## 1. Architecture Overview

SENTINEL uses a **two-tier architecture** — a Node.js backend server and a React SPA frontend — connected via REST API and WebSocket.

```
┌──────────────────────────────────────────────────────────────────┐
│                         USER BROWSER                              │
│                                                                    │
│  ┌──────────────────────────────────────────────────────────┐    │
│  │                    REACT SPA (Vite)                        │    │
│  │                                                            │    │
│  │  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────────┐ │    │
│  │  │ Views   │  │ Widgets │  │ Charts  │  │ UI Comps    │ │    │
│  │  └────┬────┘  └────┬────┘  └────┬────┘  └──────┬──────┘ │    │
│  │       │             │            │               │        │    │
│  │  ┌────┴─────────────┴────────────┴───────────────┴────┐  │    │
│  │  │              Zustand Global Store                    │  │    │
│  │  └────────────────────┬─────────────────────────────────┘  │    │
│  │                       │                                     │    │
│  │  ┌────────────────────┴─────────────────────────────────┐  │    │
│  │  │         Services Layer (API + Socket.IO)              │  │    │
│  │  └────────────────────┬─────────────────────────────────┘  │    │
│  └───────────────────────┼──────────────────────────────────┘    │
└──────────────────────────┼───────────────────────────────────────┘
                           │
              ┌────────────┤ HTTP REST + WebSocket
              │            │
┌─────────────┼────────────┼───────────────────────────────────────┐
│             │   SENTINEL SERVER (Node.js)                         │
│             │            │                                        │
│  ┌──────────┴──┐  ┌─────┴──────┐                                │
│  │  Express    │  │  Socket.IO │                                │
│  │  REST API   │  │  Server    │                                │
│  └──────┬──────┘  └─────┬──────┘                                │
│         │               │                                        │
│  ┌──────┴───────────────┴──────────────────────────────────┐    │
│  │                    SERVICE LAYER                          │    │
│  │                                                           │    │
│  │  ┌───────────────┐  ┌──────────────┐  ┌──────────────┐  │    │
│  │  │  Discovery     │  │   Trigger    │  │    Alert     │  │    │
│  │  │  Orchestrator  │  │   Engine     │  │   Manager    │  │    │
│  │  └───────┬────────┘  └──────┬───────┘  └──────┬───────┘  │    │
│  │          │                  │                  │          │    │
│  │  ┌───────┴──────────────────┴──────────────────┴───────┐ │    │
│  │  │                  EVENT BUS (EventEmitter)             │ │    │
│  │  └───────┬──────────────────┬──────────────────┬───────┘ │    │
│  │          │                  │                  │          │    │
│  │  ┌───────┴───────┐  ┌──────┴───────┐  ┌──────┴───────┐  │    │
│  │  │   SCANNERS    │  │  SCANNERS    │  │  SCANNERS    │  │    │
│  │  │ ┌───────────┐ │  │ ┌──────────┐ │  │ ┌──────────┐ │  │    │
│  │  │ │ ARP Scan  │ │  │ │ Ping     │ │  │ │ Bandwidth│ │  │    │
│  │  │ │ mDNS Disc │ │  │ │ Port Scan│ │  │ │ SNMP     │ │  │    │
│  │  │ └───────────┘ │  │ └──────────┘ │  │ └──────────┘ │  │    │
│  │  └───────────────┘  └──────────────┘  └──────────────┘  │    │
│  └──────────────────────────┬────────────────────────────────┘    │
│                             │                                     │
│  ┌──────────────────────────┴────────────────────────────────┐   │
│  │                    DATABASE LAYER                           │   │
│  │              SQLite (better-sqlite3, WAL mode)              │   │
│  │                                                             │   │
│  │  ┌─────────┐ ┌─────────┐ ┌──────────┐ ┌───────────────┐  │   │
│  │  │ devices │ │ metrics │ │ alerts   │ │ events        │  │   │
│  │  └─────────┘ └─────────┘ └──────────┘ └───────────────┘  │   │
│  └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘
              │
              │  System Calls
              ▼
┌─────────────────────────────────────────────┐
│              OPERATING SYSTEM                │
│  ┌─────────┐  ┌──────┐  ┌────────────────┐ │
│  │ arp -a  │  │ ping │  │ Network Stack  │ │
│  └─────────┘  └──────┘  └────────────────┘ │
│                    │                         │
│            ┌───────┴────────┐               │
│            │ LOCAL NETWORK  │               │
│            │  192.168.x.x   │               │
│            └────────────────┘               │
└─────────────────────────────────────────────┘
```

---

## 2. Backend Architecture

### 2.1 Server Core

```javascript
// Initialization sequence
1. Load configuration (config.js)
2. Initialize SQLite database + run migrations (database/schema.js)
3. Create Express app with middleware (CORS, JSON body parser, logging)
4. Mount REST API routes (/api/*)
5. Create HTTP server
6. Attach Socket.IO server
7. Initialize scanner modules
8. Start Discovery Orchestrator (schedules all scanners)
9. Start Trigger Engine (listens for metric events)
10. Start Alert Manager (manages alert lifecycle)
11. Listen on configured port (default: 3001)
```

### 2.2 Module Dependency Graph

```mermaid
graph TD
    A[index.js] --> B[config.js]
    A --> C[database/db.js]
    A --> D[api/routes.js]
    A --> E[websocket/realtime.js]
    A --> F[engine/discovery-orchestrator.js]
    
    C --> G[database/schema.js]
    
    D --> H[api/devices.js]
    D --> I[api/metrics.js]
    D --> J[api/alerts.js]
    D --> K[api/groups.js]
    D --> L[api/settings.js]
    
    H --> C
    I --> C
    J --> C
    
    F --> M[scanners/arp-scanner.js]
    F --> N[scanners/ping-scanner.js]
    F --> O[scanners/bandwidth-monitor.js]
    F --> P[scanners/port-scanner.js]
    F --> Q[scanners/mdns-discovery.js]
    F --> R[scanners/snmp-poller.js]
    
    F --> S[engine/trigger-engine.js]
    S --> T[engine/alert-manager.js]
    
    M --> C
    N --> C
    O --> C
    
    S --> C
    T --> C
    T --> E
```

### 2.3 Event-Driven Architecture

All backend modules communicate via a shared `EventEmitter` bus:

```
Scanner Output Events:
  arp:result        → { devices: [{ ip, mac }] }
  ping:result       → { device_id, latency, packet_loss, alive }
  bandwidth:update  → { interfaces: [...], total: { rx, tx } }
  port-scan:result  → { device_id, ports: [...] }
  mdns:discovered   → { hostname, ip, service_type }
  snmp:result       → { device_id, oids: {...} }

Engine Events:
  device:discovered → { device }
  device:online     → { device_id }
  device:offline    → { device_id }
  device:updated    → { device }
  metrics:stored    → { device_id, metric_type, value, timestamp }

Alert Events:
  alert:triggered   → { alert_event }
  alert:resolved    → { alert_id }
  alert:acknowledged → { alert_id }
```

---

## 3. Frontend Architecture

### 3.1 Component Hierarchy

```
App.jsx
├── Sidebar.jsx (navigation)
├── Header.jsx (status bar)
├── Toast.jsx (notification layer)
│
├── Route: / → CommandCenter.jsx
│   ├── KPIStrip.jsx
│   │   └── SparkLine.jsx (×5)
│   ├── BandwidthChart.jsx
│   ├── DeviceGrid.jsx
│   │   └── Card.jsx + Badge.jsx + StatusIndicator.jsx (×N)
│   ├── TopConsumers.jsx
│   │   └── BarChart.jsx
│   ├── AlertFeed.jsx
│   │   └── Badge.jsx (×N)
│   └── GaugeWidget.jsx
│
├── Route: /topology → NetworkTopology.jsx
│   └── TopologyMap.jsx (Canvas)
│
├── Route: /devices → DeviceManager.jsx
│   ├── Table.jsx (sortable, filterable)
│   ├── Input.jsx (search)
│   ├── Modal.jsx (device detail)
│   └── Tabs.jsx (metrics, ports, events)
│
├── Route: /threats → ThreatCenter.jsx
│   ├── DonutChart.jsx
│   ├── Table.jsx (security events)
│   └── Card.jsx (vulnerability summary)
│
├── Route: /traffic → TrafficAnalysis.jsx
│   ├── BandwidthChart.jsx (large)
│   ├── DonutChart.jsx (protocol breakdown)
│   └── BarChart.jsx (per-interface)
│
├── Route: /access → AccessControl.jsx
│   ├── Table.jsx (groups)
│   ├── Modal.jsx (group editor)
│   └── Card.jsx (schedule)
│
└── Route: /alerts → AlertConsole.jsx
    ├── Table.jsx (alert events)
    ├── Modal.jsx (rule editor)
    └── BarChart.jsx (alert statistics)
```

### 3.2 State Management (Zustand)

```javascript
// Store shape
{
  // Device state
  devices: Map<id, Device>,
  onlineCount: number,
  
  // Metrics state
  bandwidth: {
    history: CircularBuffer<BandwidthSample>,  // last 300 points
    current: { rx_sec, tx_sec },
  },
  latency: Map<device_id, { latency, packet_loss }>,
  
  // Alert state
  alerts: AlertEvent[],
  activeAlertCount: number,
  
  // System state
  systemInfo: { cpu, memory, uptime },
  connectionStatus: 'connected' | 'disconnected' | 'reconnecting',
  
  // UI state
  selectedDeviceId: string | null,
  sidebarCollapsed: boolean,
  toasts: Toast[],
  
  // Actions
  addDevice(device),
  updateDevice(id, updates),
  setDeviceOnline(id, isOnline),
  pushBandwidthSample(sample),
  updateLatency(device_id, data),
  addAlert(alert),
  resolveAlert(id),
  addToast(toast),
  removeToast(id),
}
```

### 3.3 Data Flow: WebSocket → UI

```
Socket.IO Server
      │
      │  emit('metrics:bandwidth', data)
      ▼
socket.js (Service Layer)
      │
      │  store.pushBandwidthSample(data)
      ▼
Zustand Store
      │
      │  selector: useBandwidthStore(s => s.bandwidth.current)
      ▼
BandwidthChart.jsx (re-renders with new data)
      │
      ▼
Chart.js canvas update (60fps)
```

---

## 4. Database Architecture

### 4.1 Entity Relationship Diagram

```mermaid
erDiagram
    DEVICES ||--o{ METRICS : "has"
    DEVICES ||--o{ ALERT_EVENTS : "triggers"
    DEVICES ||--o{ EVENTS : "generates"
    DEVICES }o--|| DEVICE_GROUPS : "belongs to"
    DEVICES ||--o{ ACCESS_SCHEDULES : "has"
    ALERT_RULES ||--o{ ALERT_EVENTS : "fires"
    DEVICE_GROUPS ||--o{ ACCESS_SCHEDULES : "has"
    
    DEVICES {
        text id PK
        text mac_address UK
        text ip_address
        text hostname
        text vendor
        text device_type
        text custom_name
        integer first_seen
        integer last_seen
        integer is_online
        integer is_blocked
        integer is_favorite
        text group_id FK
        real risk_score
        text notes
        text metadata
    }
    
    METRICS {
        integer id PK
        text device_id FK
        text metric_type
        real value
        integer timestamp
    }
    
    ALERT_RULES {
        text id PK
        text name
        text description
        text metric_type
        text condition
        real threshold
        text severity
        text device_filter
        integer enabled
        integer cooldown_seconds
        integer created_at
    }
    
    ALERT_EVENTS {
        text id PK
        text rule_id FK
        text device_id FK
        text severity
        text title
        text message
        real metric_value
        text status
        integer created_at
        integer resolved_at
    }
    
    EVENTS {
        integer id PK
        text event_type
        text device_id FK
        text data
        integer timestamp
    }
    
    DEVICE_GROUPS {
        text id PK
        text name
        text color
        text icon
        real bandwidth_limit
        integer created_at
    }
    
    ACCESS_SCHEDULES {
        text id PK
        text device_id FK
        text group_id FK
        text schedule
        integer enabled
    }
    
    SETTINGS {
        text key PK
        text value
        integer updated_at
    }
```

### 4.2 Index Strategy

```sql
-- Hot query: "Get all recent metrics for a device"
CREATE INDEX idx_metrics_device_time ON metrics(device_id, timestamp DESC);

-- Hot query: "Get all metrics of a type in time range"
CREATE INDEX idx_metrics_type_time ON metrics(metric_type, timestamp DESC);

-- Hot query: "Get recent events"
CREATE INDEX idx_events_time ON events(timestamp DESC);

-- Hot query: "Get active alerts"
CREATE INDEX idx_alert_events_status ON alert_events(status, created_at DESC);

-- Hot query: "Get online devices"
CREATE INDEX idx_devices_online ON devices(is_online);

-- Hot query: "Get devices by type"
CREATE INDEX idx_devices_type ON devices(device_type);
```

### 4.3 Write Optimization

```javascript
// Batch metric inserts in transactions for performance
const insertMetricsBatch = db.transaction((metrics) => {
  const stmt = db.prepare(
    'INSERT INTO metrics (device_id, metric_type, value, timestamp) VALUES (?, ?, ?, ?)'
  );
  for (const m of metrics) {
    stmt.run(m.device_id, m.metric_type, m.value, m.timestamp);
  }
});
```

---

## 5. Scanner Pipeline

### 5.1 Discovery Flow

```
┌─────────────┐     ┌──────────────┐     ┌──────────────┐
│  ARP Scan   │────▶│  Parse MAC   │────▶│  OUI Lookup  │
│  (arp -a)   │     │  + IP pairs  │     │  (vendor)    │
└─────────────┘     └──────────────┘     └──────┬───────┘
                                                 │
┌─────────────┐     ┌──────────────┐             │
│  mDNS Query │────▶│  Service     │────────────▶│
│  (Bonjour)  │     │  Resolution  │             │
└─────────────┘     └──────────────┘             │
                                                 ▼
                                        ┌──────────────┐
                                        │  Device      │
                                        │  Fingerprint │
                                        │  Engine      │
                                        └──────┬───────┘
                                               │
                              ┌────────────────┼─────────────────┐
                              ▼                ▼                 ▼
                     ┌──────────────┐ ┌──────────────┐  ┌──────────────┐
                     │ New Device?  │ │ Update       │  │ Mark Offline │
                     │ → INSERT +   │ │ last_seen    │  │ if absent    │
                     │   Event      │ │ + is_online  │  │ 3 cycles     │
                     └──────────────┘ └──────────────┘  └──────────────┘
```

### 5.2 Scanner Scheduling

| Scanner | Interval | Method | Concurrency |
|---------|----------|--------|-------------|
| ARP Discovery | 30s | `node-cron` | Sequential (one at a time) |
| Ping Sweep | 15s | `node-cron` | Parallel (all devices concurrently) |
| Bandwidth | 2s | `setInterval` | Sequential (system API call) |
| mDNS Discovery | 5min | `node-cron` | Sequential |
| SNMP Polling | 60s | `node-cron` | Parallel per SNMP device |
| Port Scan | On-demand | API trigger | Sequential per device |
| Housekeeping | Daily | `node-cron` | Sequential |

---

## 6. Real-Time Communication

### 6.1 Socket.IO Architecture

```
Client A (Browser)          Server              Client B (Browser)
     │                        │                       │
     │──── connect ──────────▶│                       │
     │◀─── connected ─────────│                       │
     │                        │                       │
     │     [Scanner emits     │                       │
     │      bandwidth data]   │                       │
     │                        │                       │
     │◀── metrics:bandwidth ──│──metrics:bandwidth ──▶│
     │                        │                       │
     │── scan:trigger ───────▶│                       │
     │                        │── [runs ARP scan] ──  │
     │◀── scan:complete ──────│── scan:complete ─────▶│
     │                        │                       │
     │◀── device:discovered ──│── device:discovered ─▶│
```

### 6.2 Reconnection Strategy

```javascript
// Client-side Socket.IO configuration
const socket = io('http://localhost:3001', {
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  timeout: 10000,
});

// On reconnect: request full state sync
socket.on('connect', () => {
  socket.emit('sync:request');
});

socket.on('sync:response', (fullState) => {
  store.hydrate(fullState);
});
```

---

## 7. Alert Engine

### 7.1 Trigger Evaluation Flow

```
Metric Stored in DB
        │
        ▼
┌──────────────────┐
│  Trigger Engine   │
│                   │
│  For each active  │
│  alert rule:      │
│  ┌──────────────┐ │
│  │ Does metric  │ │
│  │ type match?  │─┼──No──▶ Skip
│  └──────┬───────┘ │
│         │ Yes     │
│  ┌──────┴───────┐ │
│  │ Does device  │ │
│  │ filter match?│─┼──No──▶ Skip
│  └──────┬───────┘ │
│         │ Yes     │
│  ┌──────┴───────┐ │
│  │ Evaluate     │ │
│  │ condition    │ │
│  │ (gt/lt/eq)   │─┼──Fail──▶ Check auto-resolve
│  └──────┬───────┘ │
│         │ Pass    │
│  ┌──────┴───────┐ │
│  │ Cooldown     │ │
│  │ check        │─┼──In cooldown──▶ Skip
│  └──────┬───────┘ │
│         │ OK      │
│  ┌──────┴───────┐ │
│  │ CREATE       │ │
│  │ alert_event  │ │
│  │ + emit WS    │ │
│  └──────────────┘ │
└──────────────────┘
```

### 7.2 Auto-Resolution

When a metric update comes in that does NOT satisfy a trigger condition, check if there's an active alert for that rule+device combination. If so, automatically resolve it.

---

## 8. Data Flow Diagrams

### 8.1 Device Discovery Data Flow

```
[OS ARP Table] ──parse──▶ [Raw ARP Data]
                               │
                    ┌──────────┤
                    ▼          ▼
              [New Device]  [Known Device]
                    │          │
                    ▼          ▼
              [OUI Lookup] [Update last_seen]
                    │          │
                    ▼          ▼
              [INSERT DB]  [UPDATE DB]
                    │          │
                    ▼          ▼
              [Emit Event] [Emit if status changed]
                    │          │
                    ▼          ▼
              [WebSocket]  [WebSocket]
                    │          │
                    ▼          ▼
              [React Store] [React Store]
                    │          │
                    ▼          ▼
              [UI Update]  [UI Update]
```

### 8.2 Dashboard Load Data Flow

```
[User opens /]
      │
      ├──GET /api/metrics/overview──▶ [KPI Strip data]
      ├──GET /api/devices ──────────▶ [Device Grid data]
      ├──GET /api/alerts?status=active▶ [Alert Feed data]
      │
      └──Socket.IO connect ────────▶ [Real-time subscriptions]
            │
            ├── metrics:bandwidth ──▶ [Bandwidth Chart updates]
            ├── metrics:latency ────▶ [Latency indicators]
            ├── device:online/offline▶ [Status dot changes]
            └── alert:triggered ────▶ [New alert in feed + toast]
```

---

## 9. Directory Structure

```
sentinel/
│
├── server/                              # Backend application
│   ├── package.json                     # Server dependencies
│   ├── src/
│   │   ├── index.js                     # Entry point, server bootstrap
│   │   ├── config.js                    # Configuration constants
│   │   │
│   │   ├── database/
│   │   │   ├── schema.js               # DDL statements, migrations
│   │   │   └── db.js                   # Connection, helpers, prepared statements
│   │   │
│   │   ├── scanners/
│   │   │   ├── arp-scanner.js          # ARP table parser
│   │   │   ├── ping-scanner.js         # ICMP latency measurement
│   │   │   ├── bandwidth-monitor.js    # Network interface stats
│   │   │   ├── port-scanner.js         # TCP connect probe
│   │   │   ├── mdns-discovery.js       # Bonjour/mDNS listener
│   │   │   └── snmp-poller.js          # SNMP v1/v2c data collection
│   │   │
│   │   ├── engine/
│   │   │   ├── discovery-orchestrator.js # Scanner coordination + scheduling
│   │   │   ├── trigger-engine.js        # Alert rule evaluation
│   │   │   └── alert-manager.js         # Alert lifecycle management
│   │   │
│   │   ├── api/
│   │   │   ├── routes.js               # Route registration
│   │   │   ├── devices.js              # /api/devices endpoints
│   │   │   ├── metrics.js              # /api/metrics endpoints
│   │   │   ├── alerts.js               # /api/alerts endpoints
│   │   │   ├── groups.js               # /api/groups endpoints
│   │   │   └── settings.js             # /api/settings endpoints
│   │   │
│   │   └── websocket/
│   │       └── realtime.js             # Socket.IO event handlers
│   │
│   └── data/                           # SQLite files (gitignored)
│       └── sentinel.db
│
├── client/                             # Frontend application
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   │
│   └── src/
│       ├── main.jsx                    # React entry point
│       ├── App.jsx                     # Root component + routing
│       │
│       ├── styles/
│       │   ├── neubrutalism.css        # Design system variables + base
│       │   ├── components.css          # Component-level styles
│       │   ├── dashboard.css           # Layout and grid styles
│       │   └── animations.css          # Keyframe animations
│       │
│       ├── components/
│       │   ├── ui/                     # Primitive UI components
│       │   │   ├── Card.jsx
│       │   │   ├── Button.jsx
│       │   │   ├── Badge.jsx
│       │   │   ├── Table.jsx
│       │   │   ├── Modal.jsx
│       │   │   ├── StatusIndicator.jsx
│       │   │   ├── Input.jsx
│       │   │   └── Tabs.jsx
│       │   │
│       │   ├── charts/                 # Data visualization
│       │   │   ├── BandwidthChart.jsx
│       │   │   ├── GaugeWidget.jsx
│       │   │   ├── DonutChart.jsx
│       │   │   ├── BarChart.jsx
│       │   │   └── SparkLine.jsx
│       │   │
│       │   ├── widgets/                # Composite dashboard widgets
│       │   │   ├── KPIStrip.jsx
│       │   │   ├── DeviceGrid.jsx
│       │   │   ├── AlertFeed.jsx
│       │   │   ├── TopologyMap.jsx
│       │   │   └── TopConsumers.jsx
│       │   │
│       │   └── layout/                 # App shell components
│       │       ├── Sidebar.jsx
│       │       ├── Header.jsx
│       │       └── Toast.jsx
│       │
│       ├── views/                      # Page-level components
│       │   ├── CommandCenter.jsx
│       │   ├── NetworkTopology.jsx
│       │   ├── DeviceManager.jsx
│       │   ├── ThreatCenter.jsx
│       │   ├── TrafficAnalysis.jsx
│       │   ├── AccessControl.jsx
│       │   └── AlertConsole.jsx
│       │
│       ├── store/
│       │   └── index.js               # Zustand global store
│       │
│       ├── services/
│       │   ├── api.js                 # Axios REST client
│       │   └── socket.js             # Socket.IO client manager
│       │
│       └── hooks/
│           ├── useSocket.js           # Socket event subscription hook
│           ├── useDevices.js          # Device data hook
│           └── useMetrics.js          # Metrics data hook
│
├── package.json                       # Root workspace config
├── README.md                          # Project documentation
└── docs/
    ├── PRD.md                        # Product Requirements Document
    └── ARCHITECTURE.md               # This file
```

---

## 10. Security Considerations

### 10.1 Network Security
- The backend runs on `localhost` only (not exposed to WAN)
- All scanner operations are read-only (ARP parsing, ping, SNMP GET)
- No administrative changes made to router/devices by scanners
- SNMP uses read-only community string (default: `public`)

### 10.2 Application Security
- Input validation on all API endpoints using `zod` schemas
- Parameterized SQL queries via `better-sqlite3` prepared statements (no SQL injection)
- CORS configured to allow only the frontend origin
- No external API calls or data exfiltration
- All data stored locally in SQLite

### 10.3 Future Security Enhancements
- JWT authentication for API access
- Role-based access control (Admin, Viewer)
- HTTPS with self-signed certificate
- Rate limiting on API endpoints
- Audit logging for configuration changes

---

## 11. Performance Design

### 11.1 Backend Performance

| Concern | Solution |
|---------|----------|
| DB write throughput | WAL mode + batch transactions |
| Metric storage growth | Retention policy + daily vacuum |
| Scanner overhead | Staggered schedules, no concurrent identical scans |
| Memory usage | Circular buffers for metric history, no unbounded arrays |
| CPU on ping sweep | Parallel async pings with concurrency limit (10) |

### 11.2 Frontend Performance

| Concern | Solution |
|---------|----------|
| Chart rendering | Chart.js with `animation: false` for real-time, `requestAnimationFrame` batching |
| WebSocket flood | Throttle store updates to 1/second for non-critical metrics |
| Component re-renders | Zustand selectors for granular subscriptions |
| Initial load | Code splitting per route with `React.lazy()` |
| Asset size | Vite tree-shaking + minification |

### 11.3 Database Performance Targets

| Query | Target | Method |
|-------|--------|--------|
| Get all online devices | <10ms | Indexed on `is_online` |
| Get metrics for device (last hour) | <20ms | Composite index `(device_id, timestamp)` |
| Get active alerts | <5ms | Indexed on `status` |
| Insert metric batch (50 rows) | <10ms | Transaction + prepared statement |
| Dashboard overview query | <50ms | Aggregate query with indexes |

---

## 12. Deployment Architecture

### 12.1 Development

```bash
# Terminal 1: Backend
cd server && npm run dev     # nodemon, port 3001

# Terminal 2: Frontend  
cd client && npm run dev     # vite, port 5173, proxy /api → 3001
```

### 12.2 Production (Single Machine)

```bash
# Build frontend
cd client && npm run build   # outputs to client/dist/

# Server serves static files from client/dist/
cd server && npm start       # Express serves API + static frontend on port 3001
```

### 12.3 Future: Docker

```yaml
# docker-compose.yml (future)
services:
  sentinel:
    build: .
    ports:
      - "3001:3001"
    volumes:
      - sentinel-data:/app/server/data
    network_mode: host  # Required for ARP/network scanning
```

---

*End of Architecture Document — SENTINEL v1.0*
