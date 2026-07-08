import axios from 'axios';
import useSentinelStore from '../store';

// Create configured Axios instance
const apiClient = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json'
  }
});

// Axios response interceptor for unified response structures
apiClient.interceptors.response.use(
  (response) => {
    // If request succeeds, backend must be online
    useSentinelStore.getState().setBackendOnline(true);
    return response.data;
  },
  (error) => {
    if (error.response && error.response.status === 503 && error.response.data?.error === 'Backend is offline') {
      useSentinelStore.getState().setBackendOnline(false);
    }
    const errorMsg = error.response?.data?.error || error.message || 'API Communication Error';
    return Promise.reject(new Error(errorMsg));
  }
);

export const api = {
  // Devices CRUD Mappings
  getDevices: () => apiClient.get('/devices'),
  getDevice: (id) => apiClient.get(`/devices/${id}`),
  updateDevice: (id, data) => apiClient.put(`/devices/${id}`, data),
  scanDevicePorts: (id) => apiClient.post(`/devices/${id}/scan`),
  toggleBlockDevice: (id) => apiClient.post(`/devices/${id}/block`),
  getDeviceMetrics: (id, type, range) => apiClient.get(`/devices/${id}/metrics?type=${type}&range=${range}`),

  // Metrics Dashboard queries
  getOverview: () => apiClient.get('/metrics/overview'),
  getBandwidthHistory: (range) => apiClient.get(`/metrics/bandwidth?range=${range}`),

  // Alerts Management endpoints
  getAlerts: () => apiClient.get('/alerts'),
  acknowledgeAlert: (id) => apiClient.put(`/alerts/${id}/acknowledge`),
  resolveAlert: (id) => apiClient.put(`/alerts/${id}/resolve`),
  getAlertRules: () => apiClient.get('/alerts/rules'),
  createAlertRule: (data) => apiClient.post('/alerts/rules', data),
  updateAlertRule: (id, data) => apiClient.put(`/alerts/rules/${id}`, data),
  deleteAlertRule: (id) => apiClient.delete(`/alerts/rules/${id}`),

  // Device groups endpoints
  getGroups: () => apiClient.get('/groups'),
  createGroup: (data) => apiClient.post('/groups', data),
  updateGroup: (id, data) => apiClient.put(`/groups/${id}`, data),
  deleteGroup: (id) => apiClient.delete(`/groups/${id}`),

  // System settings endpoints
  getSettings: () => apiClient.get('/settings'),
  updateSettings: (data) => apiClient.put('/settings', data),
  getSystemInfo: () => apiClient.get('/settings/info'),
  postScan: () => apiClient.post('/settings/scan'),
  resetDatabase: () => apiClient.post('/settings/reset', { confirm: 'RESET_CONFIRMED' }),

  // System Control
  systemShutdown: () => apiClient.post('/system/shutdown'),
  systemStart: () => apiClient.post('/system/start'),
  getSystemStatus: () => apiClient.get('/system/status')
};

export default api;
