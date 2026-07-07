# 📋 SENTINEL — Product Requirements Document (PRD)

**Version**: 1.0  
**Date**: July 7, 2026  
**Status**: Approved  
**Author**: SENTINEL Engineering Team  
**Classification**: INTERNAL — PRODUCTION

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Product Vision](#2-product-vision)
3. [Target Users](#3-target-users)
4. [System Overview](#4-system-overview)
5. [Feature Inventory](#5-feature-inventory)
6. [Module Specifications](#6-module-specifications)
7. [Non-Functional Requirements](#7-non-functional-requirements)
8. [Data Requirements](#8-data-requirements)
9. [API Specification](#9-api-specification)
10. [WebSocket Events](#10-websocket-events)
11. [UI/UX Requirements](#11-uiux-requirements)
12. [Release Plan](#12-release-plan)
13. [Glossary](#13-glossary)

---

## 1. Executive Summary

SENTINEL is a **production-grade, enterprise-level home network management system** designed to provide complete real-time visibility, control, and security intelligence over all devices connected to an AirtelFibre home network. Featuring discovery, alerting, topology maps, and inter-widget communication, SENTINEL brings military-grade network operations center (NOC) capabilities to the residential environment.

### Key Deliverables
- Full-stack web application (Node.js backend + React frontend)
- Real network device discovery and monitoring (no mocks)
- Real-time metrics collection and WebSocket streaming
- Intelligent alerting engine with configurable triggers
- Interactive network topology visualization
- Neubrutalism UI design language

---

## 2. Product Vision

### Problem Statement
Home networks today consist of 15-30+ connected devices (phones, laptops, smart TVs, IoT sensors, cameras, gaming consoles). Standard ISP-provided router admin interfaces offer minimal visibility — typically just a device list with IP/MAC. There is no:
- Real-time bandwidth monitoring per device
- Threat detection or security analysis
- Historical metrics or trend analysis
- Alerting on anomalies
- Network topology visualization
- Access control or scheduling

### Vision Statement
> *"Give every homeowner the network visibility and control of an enterprise SOC analyst — with the aesthetic and usability of a modern consumer product."*

### Success Criteria
| Metric | Target |
|--------|--------|
| Device discovery accuracy | >95% of connected devices detected within 60s |
| Latency measurement accuracy | ±2ms of actual RTT |
| Bandwidth monitoring resolution | 2-second intervals |
| Alert trigger latency | <5 seconds from condition to notification |
| UI first contentful paint | <2 seconds |
| WebSocket message latency | <100ms server-to-client |
| Database query performance | <50ms for any dashboard query |

---

## 3. Target Users

### Primary User: Home Network Administrator
- **Profile**: Tech-savvy homeowner who manages the family's internet
- **Goals**: Full visibility into who/what is using bandwidth, security awareness, device management
- **Pain Points**: ISP router UI is locked down, no historical data, no alerts, no per-device insights

### Secondary User: Family Member (Viewer)
- **Profile**: Non-technical household member
- **Goals**: See if internet is working, check device status
- **Pain Points**: Can't tell if the network is slow because of congestion or ISP issues

---

## 4. System Overview

### Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Runtime** | Node.js 18+ | Server runtime |
| **API Framework** | Express.js | REST API endpoints |
| **Real-Time** | Socket.IO | WebSocket bidirectional communication |
| **Database** | SQLite (better-sqlite3) | Persistent storage with WAL mode |
| **Network Scanning** | arp (system), ping, net-snmp, multicast-dns | Device discovery & monitoring |
| **System Metrics** | systeminformation | Host-level bandwidth & system stats |
| **Build Tool** | Vite | Frontend build and HMR dev server |
| **UI Framework** | React 18+ | Component-based frontend |
| **State Management** | Zustand | Lightweight global state |
| **Charts** | Chart.js + react-chartjs-2 | Data visualization |
| **Icons** | Lucide React | Consistent icon system |
| **HTTP Client** | Axios | REST API communication |
| **Scheduling** | node-cron | Timed scanner execution |
| **Logging** | winston | Structured server logging |

### Architecture Pattern
- **Backend**: Modular service architecture with event-driven scanner pipeline
- **Frontend**: Component-driven SPA with real-time state synchronization
- **Communication**: REST for CRUD operations, WebSocket for streaming metrics and events

---

## 5. Feature Inventory

### 5.1 Core Features (Must-Have)

| ID | Feature | Module | Priority |
|----|---------|--------|----------|
| F-001 | ARP-based device discovery | Scanner | P0 |
| F-002 | ICMP ping latency monitoring | Scanner | P0 |
| F-003 | Real-time bandwidth monitoring | Scanner | P0 |
| F-004 | Device inventory with auto-classification | Device Manager | P0 |
| F-005 | MAC address vendor identification | Scanner | P0 |
| F-006 | mDNS/Bonjour service discovery | Scanner | P0 |
| F-007 | Real-time dashboard (Command Center) | UI | P0 |
| F-008 | WebSocket real-time data streaming | Server | P0 |
| F-009 | SQLite persistent storage | Database | P0 |
| F-010 | Device online/offline status tracking | Engine | P0 |
| F-011 | Alert trigger engine | Engine | P0 |
| F-012 | Alert notification system (in-app) | Engine | P0 |
| F-013 | Network topology map | UI | P0 |
| F-014 | Device detail panel with metrics | UI | P0 |
| F-015 | REST API for all entities | API | P0 |
| F-016 | Neubrutalism design system | UI | P0 |

### 5.2 Advanced Features (Should-Have)

| ID | Feature | Module | Priority |
|----|---------|--------|----------|
| F-017 | TCP port scanning per device | Scanner | P1 |
| F-018 | SNMP v1/v2c polling | Scanner | P1 |
| F-019 | Alert rule editor (CRUD) | UI | P1 |
| F-020 | Device grouping (Family, IoT, Work, Guest) | Device Manager | P1 |
| F-021 | Historical metrics with time-range queries | API / UI | P1 |
| F-022 | Threat intelligence center view | UI | P1 |
| F-023 | Traffic analysis view | UI | P1 |
| F-024 | Device rename / custom classification | Device Manager | P1 |
| F-025 | Top bandwidth consumers widget | UI | P1 |
| F-026 | Alert severity levels (INFO → EMERGENCY) | Engine | P1 |
| F-027 | Automatic alert resolution | Engine | P1 |
| F-028 | Data retention / housekeeping | Database | P1 |

### 5.3 Extended Features (Nice-to-Have)

| ID | Feature | Module | Priority |
|----|---------|--------|----------|
| F-029 | Access control / device blocking | Access Control | P2 |
| F-030 | Internet access scheduling | Access Control | P2 |
| F-031 | Bandwidth limit policies per device/group | Access Control | P2 |
| F-032 | Alert escalation paths | Engine | P2 |
| F-033 | System settings page | UI | P2 |
| F-034 | Keyboard shortcuts | UI | P2 |
| F-035 | Export metrics as CSV | API | P2 |
| F-036 | Speed test integration | Scanner | P2 |

---

## 6. Module Specifications

### 6.1 MODULE: Network Scanner Pipeline

**Purpose**: Discover and monitor all devices on the local network using OS-level tools and standard network protocols.

#### F-001: ARP Device Discovery

| Attribute | Detail |
|-----------|--------|
| **Description** | Parse the system ARP table to discover all IP ↔ MAC address mappings on the local subnet |
| **Method** | Execute `arp -a` via `child_process.exec()` |
| **Frequency** | Every 30 seconds (configurable) |
| **Platform** | macOS (`arp -a`), Linux (`arp -n` or `ip neigh`), Windows (`arp -a`) |
| **Output** | Array of `{ ip, mac, interface }` objects |
| **Side Effects** | New devices → INSERT into `devices` table, emit `device:discovered` event |
| **Offline Detection** | If a known device is absent from ARP table for 3 consecutive scans → mark offline, emit `device:offline` |

**User Stories:**
- As a user, I want to see all devices currently on my network without manual configuration
- As a user, I want to be notified when a new, unknown device connects to my network
- As a user, I want to know when a device goes offline

**Acceptance Criteria:**
- [x] Discovers all devices visible in ARP table
- [x] Correctly parses MAC and IP addresses across macOS/Linux
- [x] New devices trigger `device:discovered` WebSocket event
- [x] Offline devices are detected within 90 seconds

---

#### F-002: ICMP Ping Monitoring

| Attribute | Detail |
|-----------|--------|
| **Description** | Ping all known online devices to measure round-trip latency and detect packet loss |
| **Method** | `ping` npm package with configurable timeout |
| **Frequency** | Every 15 seconds for online devices |
| **Metrics Collected** | RTT (ms), packet loss (%), alive (boolean) |
| **Storage** | INSERT into `metrics` table with `metric_type = 'latency'` and `'packet_loss'` |

**User Stories:**
- As a user, I want to see the latency to each device on my network
- As a user, I want to be alerted if a device has high packet loss (>5%)

**Acceptance Criteria:**
- [x] Accurately measures latency with ±2ms precision
- [x] Detects packet loss percentage
- [x] Results streamed via WebSocket in real-time
- [x] Historical latency data queryable via API

---

#### F-003: Bandwidth Monitoring

| Attribute | Detail |
|-----------|--------|
| **Description** | Monitor real-time network throughput on all system interfaces |
| **Method** | `systeminformation.networkStats()` differential calculation |
| **Frequency** | Every 2 seconds |
| **Metrics Collected** | RX bytes/sec, TX bytes/sec, RX errors, TX errors, per interface |
| **Calculation** | `bandwidth = (current_bytes - previous_bytes) / time_delta` |
| **Storage** | INSERT into `metrics` table with `metric_type = 'bandwidth_rx'` / `'bandwidth_tx'` |

**User Stories:**
- As a user, I want to see a real-time graph of my total network bandwidth usage
- As a user, I want to know my current upload and download speeds
- As a user, I want to view historical bandwidth trends

**Acceptance Criteria:**
- [x] Reports bandwidth in human-readable units (bps, Kbps, Mbps, Gbps)
- [x] Updates every 2 seconds
- [x] Displays per-interface breakdown (Wi-Fi vs Ethernet)
- [x] Historical data retained per retention policy

---

#### F-004: Device Inventory & Auto-Classification

| Attribute | Detail |
|-----------|--------|
| **Description** | Maintain a comprehensive inventory of all discovered devices with intelligent classification |
| **Classification Pipeline** | MAC OUI vendor → mDNS service type → hostname analysis → open ports |
| **Device Types** | router, phone, laptop, desktop, tablet, smart_tv, iot_sensor, camera, gaming_console, smart_speaker, printer, nas, server, wearable, unknown |

**Classification Rules:**
```
Apple Inc.       + hostname contains "iPhone"     → phone
Apple Inc.       + hostname contains "MacBook"    → laptop
Apple Inc.       + hostname contains "Apple-TV"   → smart_tv
Amazon Tech      + mDNS "_alexa"                  → smart_speaker
Google Inc.      + mDNS "_googlecast"             → smart_tv
TP-Link          + ports 80,443                   → iot_sensor
Hikvision/Dahua  + ports 554 (RTSP)               → camera
Sony/Microsoft   + ports 3478-3480                → gaming_console
Synology/QNAP   + ports 5000,5001                 → nas
```

**User Stories:**
- As a user, I want devices to be automatically identified by type (phone, laptop, TV, etc.)
- As a user, I want to see the manufacturer of each device
- As a user, I want to rename devices and override classifications

---

#### F-005: MAC Vendor Identification

| Attribute | Detail |
|-----------|--------|
| **Description** | Resolve MAC address OUI prefix to manufacturer name |
| **Method** | Bundled OUI database or `oui` npm package |
| **Accuracy** | Covers IEEE MA-L, MA-M, MA-S registries |

---

#### F-006: mDNS/Bonjour Discovery

| Attribute | Detail |
|-----------|--------|
| **Description** | Discover devices advertising services via Multicast DNS |
| **Method** | `multicast-dns` npm package, listen for all service types |
| **Service Types** | `_http._tcp`, `_googlecast._tcp`, `_airplay._tcp`, `_printer._tcp`, `_ssh._tcp`, `_smb._tcp` |
| **Frequency** | On startup + every 5 minutes |

---

#### F-017: TCP Port Scanning

| Attribute | Detail |
|-----------|--------|
| **Description** | Scan common TCP ports on a specific device to identify running services |
| **Method** | Native `net.Socket` TCP connect probe |
| **Ports** | 22 (SSH), 80 (HTTP), 443 (HTTPS), 445 (SMB), 548 (AFP), 554 (RTSP), 3389 (RDP), 5000 (Synology), 5353 (mDNS), 8080 (Alt HTTP), 8443 (Alt HTTPS), 9090 (Cockpit), 32400 (Plex) |
| **Trigger** | On-demand (user clicks "Scan Ports" in device detail) |
| **Timeout** | 3 seconds per port |
| **Output** | Array of `{ port, service, status: 'open'|'closed' }` |

---

#### F-018: SNMP Polling

| Attribute | Detail |
|-----------|--------|
| **Description** | Poll SNMP-capable devices for detailed system and interface metrics |
| **Method** | `net-snmp` with configurable community string (default: `public`) |
| **OIDs** | sysDescr, sysUpTime, sysName, ifNumber, ifDescr, ifSpeed, ifInOctets, ifOutOctets, ifOperStatus |
| **Auto-Detection** | Probe community string `public` on all new devices; if response → enable SNMP polling |
| **Frequency** | Every 60 seconds for SNMP-capable devices |

---

### 6.2 MODULE: Engine Layer

**Purpose**: Process collected data, evaluate alert conditions, manage alert lifecycle.

#### F-010: Device Status Tracking

| Attribute | Detail |
|-----------|--------|
| **Description** | Track online/offline status of all devices |
| **Online Criteria** | Present in ARP table OR responds to ping |
| **Offline Criteria** | Absent from ARP table AND no ping response for 3 consecutive cycles (90 seconds) |
| **Events** | `device:online`, `device:offline` emitted via WebSocket |
| **Storage** | `devices.is_online` field updated, event logged in `events` table |

---

#### F-011: Alert Trigger Engine

| Attribute | Detail |
|-----------|--------|
| **Description** | Evaluate configurable rules against incoming metrics and device events |
| **Rule Structure** | `IF metric_type <condition> threshold FOR device_filter THEN severity + message` |
| **Conditions** | `gt` (>), `lt` (<), `gte` (≥), `lte` (≤), `eq` (=), `neq` (≠), `change` (any change) |
| **Evaluation Frequency** | On every metric INSERT (event-driven, not polled) |
| **Cooldown** | Per-rule cooldown period to prevent alert storms (default: 5 minutes) |

**Default Alert Rules (installed on first run):**

| Rule | Condition | Severity |
|------|-----------|----------|
| New device detected | `event = device:discovered` | INFO |
| Device went offline | `event = device:offline` | WARNING |
| High latency | `latency > 100ms` | WARNING |
| Very high latency | `latency > 500ms` | CRITICAL |
| Packet loss detected | `packet_loss > 5%` | CRITICAL |
| Gateway unreachable | `gateway.ping = failed` | EMERGENCY |
| High bandwidth usage | `bandwidth_total > 90% of plan` | WARNING |

---

#### F-012: Alert Notification System

| Attribute | Detail |
|-----------|--------|
| **Description** | Deliver alert notifications to users through multiple channels |
| **Channels (v1)** | In-app toast notifications, Alert Console feed, WebSocket push |
| **Alert Lifecycle** | `triggered` → `active` → `acknowledged` → `resolved` |
| **Auto-Resolve** | When triggering condition clears, alert auto-moves to `resolved` |

#### F-026: Alert Severity Levels

| Level | Color | Sound | Behavior |
|-------|-------|-------|----------|
| **INFO** | Blue `#4D9DFF` | None | Logged, shown in feed |
| **WARNING** | Orange `#FF9F1C` | None | Toast notification |
| **CRITICAL** | Pink `#FF6B9D` | Optional beep | Persistent toast, badge on nav |
| **EMERGENCY** | Pulsing Red `#FF3D57` | Alarm | Full-screen overlay until acknowledged |

---

### 6.3 MODULE: Database Layer

#### F-009: SQLite Persistent Storage

| Attribute | Detail |
|-----------|--------|
| **Engine** | better-sqlite3 with WAL mode |
| **Tables** | devices, metrics, alert_rules, alert_events, events, device_groups, access_schedules, settings |
| **Performance** | Prepared statement cache, batch transaction inserts |
| **Indexes** | Composite indexes on (device_id, timestamp) and (metric_type, timestamp) |

#### F-028: Data Retention / Housekeeping

| Data Type | Retention Period | Action |
|-----------|-----------------|--------|
| Raw metrics | 7 days | DELETE + VACUUM |
| Hourly aggregates | 90 days | Computed daily from raw |
| Daily aggregates | 365 days | Computed from hourly |
| Alert events | 90 days | DELETE resolved alerts |
| Network events | 30 days | DELETE |
| Device records | Permanent | Never deleted |

---

### 6.4 MODULE: REST API

#### F-015: API Endpoints

**Devices:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/devices` | List all devices. Query: `?status=online&type=phone&group=family` |
| GET | `/api/devices/:id` | Device detail with latest metrics |
| PUT | `/api/devices/:id` | Update device (name, type, group, notes) |
| POST | `/api/devices/:id/scan` | Trigger port scan |
| POST | `/api/devices/:id/block` | Toggle block status |
| GET | `/api/devices/:id/metrics` | Metrics history. Query: `?type=latency&from=&to=` |
| GET | `/api/devices/:id/events` | Event history for device |

**Metrics:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/metrics/bandwidth` | Aggregate bandwidth (current + history) |
| GET | `/api/metrics/overview` | Dashboard KPI summary |
| GET | `/api/metrics/history` | Historical metrics. Query: `?type=&device=&from=&to=&interval=` |

**Alerts:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/alerts` | List alert events. Query: `?severity=&status=&limit=` |
| PUT | `/api/alerts/:id/acknowledge` | Acknowledge alert |
| PUT | `/api/alerts/:id/resolve` | Resolve alert |
| GET | `/api/alerts/rules` | List alert rules |
| POST | `/api/alerts/rules` | Create alert rule |
| PUT | `/api/alerts/rules/:id` | Update alert rule |
| DELETE | `/api/alerts/rules/:id` | Delete alert rule |

**Groups:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/groups` | List device groups |
| POST | `/api/groups` | Create group |
| PUT | `/api/groups/:id` | Update group |
| DELETE | `/api/groups/:id` | Delete group |

**System:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| GET | `/api/system/info` | System information |
| GET | `/api/settings` | Get all settings |
| PUT | `/api/settings` | Update settings |
| POST | `/api/system/scan` | Trigger full network scan |

---

## 10. WebSocket Events

### Server → Client Events

| Event | Payload | Frequency | Description |
|-------|---------|-----------|-------------|
| `metrics:bandwidth` | `{ interfaces: [{ name, rx_sec, tx_sec }], total: { rx_sec, tx_sec }, timestamp }` | 2s | Real-time bandwidth |
| `metrics:latency` | `{ device_id, latency_ms, packet_loss_pct, alive }` | 15s | Per-device latency |
| `device:discovered` | `{ device }` | On event | New device found |
| `device:online` | `{ device_id, ip, mac }` | On event | Device came online |
| `device:offline` | `{ device_id, ip, mac, last_seen }` | On event | Device went offline |
| `device:updated` | `{ device }` | On event | Device record changed |
| `alert:triggered` | `{ alert_event }` | On event | New alert fired |
| `alert:resolved` | `{ alert_id }` | On event | Alert auto-resolved |
| `scan:complete` | `{ devices_found, new_devices, scan_duration_ms }` | On event | Discovery scan finished |
| `system:stats` | `{ cpu, memory, uptime, load }` | 10s | Host system stats |

### Client → Server Events

| Event | Payload | Description |
|-------|---------|-------------|
| `scan:trigger` | `{}` | Request immediate network scan |
| `device:port-scan` | `{ device_id }` | Request port scan on device |

---

## 11. UI/UX Requirements

### 11.1 Design Language: Neubrutalism

**Core Principles:**
1. **Thick borders**: 3px solid near-black (`#1A1A2E`) on all interactive elements
2. **Hard shadows**: `6px 6px 0 #1A1A2E` — no blur, no spread, solid offset
3. **Flat bright colors**: No gradients. Saturated, playful palette
4. **Chunky typography**: Space Grotesk bold for UI, JetBrains Mono for data
5. **Interactive feedback**: Hover lifts element (-2px, -2px), active presses it down (+4px, +4px)
6. **Raw aesthetic**: Intentionally bold and unpolished — confidence over elegance

**Color Palette:**

| Token | Hex | Usage |
|-------|-----|-------|
| Background | `#F5F0EB` | Page background |
| Surface | `#FFFFFF` | Cards, panels |
| Border/Shadow | `#1A1A2E` | All borders and shadows |
| Yellow | `#FFE600` | Primary accent, CTAs |
| Pink | `#FF6B9D` | Critical alerts, danger |
| Cyan | `#4DEEEA` | Network, connectivity |
| Lime | `#74EE15` | Success, online status |
| Coral | `#FF6F61` | Warnings |
| Orange | `#FF9F1C` | Moderate severity |
| Purple | `#B388FF` | Devices, tech elements |
| Blue | `#4D9DFF` | Info, neutral actions |

### 11.2 Views (Pages)

| # | View | Route | Description |
|---|------|-------|-------------|
| 1 | Command Center | `/` | Main dashboard — KPIs, bandwidth chart, device grid, alerts, top consumers |
| 2 | Network Topology | `/topology` | Interactive canvas-based network map |
| 3 | Device Manager | `/devices` | Full device table with detail panel |
| 4 | Threat Center | `/threats` | Security overview, open ports, vulnerabilities |
| 5 | Traffic Analysis | `/traffic` | Deep bandwidth analysis with history |
| 6 | Access Control | `/access` | Groups, policies, schedules |
| 7 | Alert Console | `/alerts` | Full alert log, rule editor, statistics |

### 11.3 Widget Inventory

| Widget | Used In | Data Source |
|--------|---------|-------------|
| KPI Strip | Command Center | `/api/metrics/overview` + WebSocket |
| Bandwidth Chart | Command Center, Traffic Analysis | WebSocket `metrics:bandwidth` |
| Device Grid | Command Center, Device Manager | `/api/devices` + WebSocket |
| Alert Feed | Command Center, Alert Console | `/api/alerts` + WebSocket |
| Top Consumers | Command Center | `/api/metrics/bandwidth` |
| Gauge Widget | Command Center, Traffic Analysis | WebSocket `metrics:bandwidth` |
| Donut Chart | Command Center, Threat Center | `/api/metrics/overview` |
| Bar Chart | Traffic Analysis, Device Manager | `/api/metrics/history` |
| Topology Map | Network Topology | `/api/devices` + WebSocket |
| Sparkline | KPI Strip | Inline metric history |

### 11.4 Responsive Breakpoints

| Breakpoint | Layout | Sidebar |
|------------|--------|---------|
| ≥1440px | 4-column widget grid | Expanded (240px) |
| ≥1024px | 3-column widget grid | Expanded (240px) |
| ≥768px | 2-column widget grid | Collapsed (icons only, 64px) |
| <768px | 1-column stack | Hidden (hamburger toggle) |

---

## 12. Release Plan

### Phase 1: Foundation (Current Build)
- [x] Backend server core (Express + Socket.IO)
- [x] SQLite database with full schema
- [x] ARP scanner + ping scanner + bandwidth monitor
- [x] Device discovery orchestrator
- [x] REST API for all entities
- [x] WebSocket real-time layer
- [x] Alert trigger engine + default rules
- [x] Vite + React frontend setup
- [x] Neubrutalism design system (CSS)
- [x] All 7 views with full functionality
- [x] All chart and widget components
- [x] Real-time Socket.IO integration

### Phase 2: Enhancement (Future)
- [ ] Webhook notifications (Discord, Telegram, Slack)
- [ ] PDF report generation
- [ ] Speed test integration (speedtest-cli)
- [ ] Export metrics as CSV/JSON
- [ ] Multi-user authentication (JWT)
- [ ] Dark mode toggle

### Phase 3: Enterprise (Future)
- [ ] Docker containerization
- [ ] Mobile responsive optimization
- [ ] External agent daemon integration
- [ ] Custom plugin system
- [ ] Network traffic capture (pcap)

---

## 13. Glossary

| Term | Definition |
|------|-----------|
| **ARP** | Address Resolution Protocol — maps IP addresses to MAC addresses on a local network |
| **MAC** | Media Access Control — unique hardware identifier for network interfaces |
| **OUI** | Organizationally Unique Identifier — first 3 bytes of MAC, identifies manufacturer |
| **ICMP** | Internet Control Message Protocol — used by `ping` to measure latency |
| **SNMP** | Simple Network Management Protocol — standard for querying network device metrics |
| **mDNS** | Multicast DNS — allows devices to advertise services on local network (Bonjour) |
| **RTT** | Round-Trip Time — time for a packet to reach a device and return |
| **WAL** | Write-Ahead Logging — SQLite journaling mode for concurrent read/write |
| **SOC** | Security Operations Center — monitoring facility for security threats |
| **NOC** | Network Operations Center — monitoring facility for network health |
| **OID** | Object Identifier — unique address for SNMP data points |
| **KPI** | Key Performance Indicator — critical metric displayed prominently |
| **HMR** | Hot Module Replacement — Vite feature for instant dev updates |

---

*End of PRD — SENTINEL v1.0*
