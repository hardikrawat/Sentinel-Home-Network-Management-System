import { create } from 'zustand';

/**
 * F03: This is the CANONICAL store. The duplicate store at src/store/useStore.js
 * has been deleted / superseded. All components must import from 'src/store' or 'src/store/index.js'.
 *
 * F07: Toast auto-dismiss timer added via addToast.
 * F19: updateDeviceInStore now deep-merges metadata object instead of replacing it.
 * F26: Toast IDs now use Date.now() + counter for guaranteed uniqueness.
 */

let _toastCounter = 0;

const useSentinelStore = create((set, get) => ({
  // Core Data States
  devices: [],
  metrics: {},
  alerts: [],
  groups: [],
  settings: {
    muteToasts: localStorage.getItem('sentinel_mute_toasts') === 'true',
    refreshInterval: parseInt(localStorage.getItem('sentinel_refresh_interval') || '15', 10),
    enableSoundAlerts: localStorage.getItem('sentinel_enable_sound') === 'true',
    subnetRange: localStorage.getItem('sentinel_subnet_range') || '192.168.1.0/24',
    ispRxLimit: parseInt(localStorage.getItem('sentinel_isp_rx_limit') || '100', 10),
    ispTxLimit: parseInt(localStorage.getItem('sentinel_isp_tx_limit') || '100', 10),
    alertCooldown: parseInt(localStorage.getItem('sentinel_alert_cooldown') || '300', 10)
  },
  systemInfo: { cpu: 0, memory: 0, uptime: 0 },

  // Interface/Gateway Bandwidth History Buffer
  bandwidthHistory: [], // circular buffer of { rx, tx, timestamp }

  // UI states
  isConnected: false,
  isScanning: false,
  isBackendOnline: true,
  toasts: [],

  // General Setters
  setDevices: (devices) => set({ devices }),
  setAlerts: (alerts) => set({ alerts }),
  setGroups: (groups) => set({ groups }),
  setSettings: (settings) => set({ settings }),
  setSystemInfo: (systemInfo) => set({ systemInfo }),
  setConnected: (isConnected) => set({ isConnected }),
  setScanning: (isScanning) => set({ isScanning }),
  setBackendOnline: (isBackendOnline) => set({ isBackendOnline }),

  // F19: Incremental device updates — properly merge metadata objects instead of overwriting
  updateDeviceInStore: (device) => set((state) => {
    const existingIdx = state.devices.findIndex(d => d.id === device.id);
    if (existingIdx >= 0) {
      const existing = state.devices[existingIdx];
      // Deep-merge metadata to avoid overwriting scanner-enriched data (open_ports, snmp_info, etc.)
      const mergedMetadata = typeof device.metadata === 'object' && typeof existing.metadata === 'object'
        ? { ...existing.metadata, ...device.metadata }
        : (device.metadata || existing.metadata);

      const merged = { ...existing, ...device, metadata: mergedMetadata };
      const devices = [...state.devices];
      devices[existingIdx] = merged;
      return { devices };
    }
    // New device — just append
    return { devices: [...state.devices, device] };
  }),

  // Latency metric updates
  updateLatencyInStore: (data) => set((state) => {
    const metrics = { ...state.metrics };
    metrics[data.device_id] = {
      latency_ms: data.latency_ms,
      packet_loss_pct: data.packet_loss_pct,
      alive: data.alive
    };
    return { metrics };
  }),

  // Push bandwidth samples into circular buffer
  pushBandwidthSample: (sample) => set((state) => {
    const bandwidthHistory = [...state.bandwidthHistory, sample];
    if (bandwidthHistory.length > 60) {
      bandwidthHistory.shift();
    }
    return { bandwidthHistory };
  }),

  // Alerts Management
  addAlert: (alert) => set((state) => {
    const exists = state.alerts.some(a => a.id === alert.id);
    if (exists) return {};
    return { alerts: [alert, ...state.alerts] };
  }),

  updateAlertStatus: (alertId, status, resolvedAt = null) => set((state) => {
    const alerts = state.alerts.map(a =>
      a.id === alertId ? { ...a, status, resolved_at: resolvedAt } : a
    );
    return { alerts };
  }),

  // F07/F26: Toast management with auto-dismiss and guaranteed unique IDs
  addToast: (toast, durationMs = 6000) => {
    // F26: Guaranteed unique ID combining timestamp + monotonic counter
    const id = `toast-${Date.now()}-${++_toastCounter}`;
    const newToast = { id, ...toast };
    set((state) => ({ toasts: [...state.toasts, newToast] }));

    // F07: Auto-dismiss after durationMs (default 6s)
    if (durationMs > 0) {
      setTimeout(() => {
        get().removeToast(id);
      }, durationMs);
    }
    return id;
  },

  removeToast: (id) => set((state) => ({
    toasts: state.toasts.filter(t => t.id !== id)
  })),

  // Settings modification action
  updateSettings: (newSettings) =>
    set((state) => {
      const merged = { ...state.settings, ...newSettings };
      if (newSettings.muteToasts !== undefined) localStorage.setItem('sentinel_mute_toasts', String(merged.muteToasts));
      if (newSettings.refreshInterval !== undefined) localStorage.setItem('sentinel_refresh_interval', String(merged.refreshInterval));
      if (newSettings.enableSoundAlerts !== undefined) localStorage.setItem('sentinel_enable_sound', String(merged.enableSoundAlerts));
      if (newSettings.subnetRange !== undefined) localStorage.setItem('sentinel_subnet_range', merged.subnetRange);
      if (newSettings.ispRxLimit !== undefined) localStorage.setItem('sentinel_isp_rx_limit', String(merged.ispRxLimit));
      if (newSettings.ispTxLimit !== undefined) localStorage.setItem('sentinel_isp_tx_limit', String(merged.ispTxLimit));
      if (newSettings.alertCooldown !== undefined) localStorage.setItem('sentinel_alert_cooldown', String(merged.alertCooldown));
      return { settings: merged };
    })
}));

export default useSentinelStore;
export { useSentinelStore };
