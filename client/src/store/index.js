import { create } from 'zustand';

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
  toasts: [],

  // General Initializer
  setDevices: (devices) => set({ devices }),
  setAlerts: (alerts) => set({ alerts }),
  setGroups: (groups) => set({ groups }),
  setSettings: (settings) => set({ settings }),
  setSystemInfo: (systemInfo) => set({ systemInfo }),
  setConnected: (isConnected) => set({ isConnected }),
  setScanning: (isScanning) => set({ isScanning }),

  // Incremental device updates
  updateDeviceInStore: (device) => set((state) => {
    const devices = state.devices.map(d => d.id === device.id ? device : d);
    
    // Add new device if absent
    const exists = state.devices.some(d => d.id === device.id);
    if (!exists) {
      devices.push(device);
    }

    return { devices };
  }),

  // Latency updates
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
    // Keep max 60 points (last 2 minutes)
    if (bandwidthHistory.length > 60) {
      bandwidthHistory.shift();
    }
    return { bandwidthHistory };
  }),

  // Alerts Management
  addAlert: (alert) => set((state) => {
    // Prevent duplicate alert entries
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

  // Toast UI handlers
  addToast: (toast) => set((state) => {
    const id = Math.random().toString(36).substring(2, 9);
    const newToast = { id, ...toast };
    return { toasts: [...state.toasts, newToast] };
  }),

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
