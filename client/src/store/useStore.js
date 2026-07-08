import { create } from 'zustand';

const MAX_BANDWIDTH_SAMPLES = 60;

const useStore = create((set, get) => ({
  // ─── State ─────────────────────────────────────────────────────────────────

  devices: [],
  bandwidth: [],
  latency: new Map(),
  alerts: [],
  systemInfo: null,
  connectionStatus: 'disconnected', // 'disconnected' | 'connected' | 'reconnecting'
  sidebarCollapsed: false,
  currentView: 'dashboard',
  isConnected: false,
  isScanning: false,
  isBackendOnline: true,
  selectedDevice: null,
  toasts: [],
  scanProgress: null,
  securityStatus: null,
  deviceGroups: [],
  settings: {
    muteToasts: localStorage.getItem('sentinel_mute_toasts') === 'true',
    refreshInterval: parseInt(localStorage.getItem('sentinel_refresh_interval') || '15', 10),
    enableSoundAlerts: localStorage.getItem('sentinel_enable_sound') === 'true',
    subnetRange: localStorage.getItem('sentinel_subnet_range') || '192.168.1.0/24',
    ispRxLimit: parseInt(localStorage.getItem('sentinel_isp_rx_limit') || '100', 10),
    ispTxLimit: parseInt(localStorage.getItem('sentinel_isp_tx_limit') || '100', 10),
    alertCooldown: parseInt(localStorage.getItem('sentinel_alert_cooldown') || '300', 10)
  },

  // ─── Device Actions ────────────────────────────────────────────────────────

  setConnected: (isConnected) => set({ isConnected }),
  setScanning: (isScanning) => set({ isScanning }),
  setBackendOnline: (isBackendOnline) => set({ isBackendOnline }),

  setDevices: (devices) => set({ devices }),

  updateDevice: (device) =>
    set((state) => ({
      devices: state.devices.map((d) =>
        d.id === device.id ? { ...d, ...device } : d
      ),
    })),

  addDevice: (device) =>
    set((state) => {
      // Prevent duplicates
      const exists = state.devices.some((d) => d.id === device.id);
      if (exists) {
        return {
          devices: state.devices.map((d) =>
            d.id === device.id ? { ...d, ...device } : d
          ),
        };
      }
      return { devices: [...state.devices, device] };
    }),

  removeDevice: (deviceId) =>
    set((state) => ({
      devices: state.devices.filter((d) => d.id !== deviceId),
    })),

  // ─── Bandwidth Actions ────────────────────────────────────────────────────

  addBandwidthSample: (sample) =>
    set((state) => {
      const updated = [...state.bandwidth, sample];
      if (updated.length > MAX_BANDWIDTH_SAMPLES) {
        return { bandwidth: updated.slice(updated.length - MAX_BANDWIDTH_SAMPLES) };
      }
      return { bandwidth: updated };
    }),

  setBandwidth: (data) =>
    set({
      bandwidth: Array.isArray(data)
        ? data.slice(-MAX_BANDWIDTH_SAMPLES)
        : [],
    }),

  // ─── Latency Actions ──────────────────────────────────────────────────────

  updateLatency: (deviceId, value) =>
    set((state) => {
      const nextLatency = new Map(state.latency);
      nextLatency.set(deviceId, value);
      return { latency: nextLatency };
    }),

  // ─── Alert Actions ────────────────────────────────────────────────────────

  setAlerts: (alerts) => set({ alerts }),

  addAlert: (alert) =>
    set((state) => {
      const exists = state.alerts.some((a) => a.id === alert.id);
      if (exists) return state;
      return { alerts: [alert, ...state.alerts] };
    }),

  updateAlert: (alertId, data) =>
    set((state) => ({
      alerts: state.alerts.map((a) =>
        a.id === alertId ? { ...a, ...data } : a
      ),
    })),

  // ─── System Info Actions ───────────────────────────────────────────────────

  setSystemInfo: (info) => set({ systemInfo: info }),

  // ─── Connection Status Actions ─────────────────────────────────────────────

  setConnectionStatus: (status) => set({ connectionStatus: status }),

  // ─── UI Actions ────────────────────────────────────────────────────────────

  toggleSidebar: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),

  setCurrentView: (view) => set({ currentView: view }),

  setSelectedDevice: (device) => set({ selectedDevice: device }),

  // ─── Toast Actions ────────────────────────────────────────────────────────

  addToast: (toast) =>
    set((state) => ({
      toasts: [
        ...state.toasts,
        {
          ...toast,
          id: `toast-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        },
      ],
    })),

  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),

  // ─── Scan Actions ─────────────────────────────────────────────────────────

  setScanProgress: (progress) => set({ scanProgress: progress }),

  // ─── Security Actions ─────────────────────────────────────────────────────

  setSecurityStatus: (status) => set({ securityStatus: status }),

  // ─── Device Group Actions ─────────────────────────────────────────────────

  setDeviceGroups: (groups) => set({ deviceGroups: groups }),

  // ─── Settings Actions ─────────────────────────────────────────────────────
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
    }),
}));

export default useStore;
