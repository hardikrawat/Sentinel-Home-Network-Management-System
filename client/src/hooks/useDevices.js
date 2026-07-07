import { useEffect, useState } from 'react';
import useSentinelStore from '../store';
import api from '../services/api';
import useSocket from './useSocket';

export const useDevices = () => {
  const { devices, setDevices, updateDeviceInStore } = useSentinelStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchDevices = async () => {
    setLoading(true);
    try {
      const res = await api.getDevices();
      setDevices(res.data);
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to fetch network devices list.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDevices();
  }, []);

  // Listen to real-time events via websocket
  useSocket('device:discovered', (device) => {
    updateDeviceInStore(device);
  });

  useSocket('device:online', (data) => {
    // Re-fetch or update status in store
    const dev = devices.find(d => d.id === data.id);
    if (dev) {
      updateDeviceInStore({ ...dev, is_online: true, ip_address: data.ip });
    } else {
      fetchDevices(); // fallback if not found
    }
  });

  useSocket('device:offline', (data) => {
    const dev = devices.find(d => d.id === data.id);
    if (dev) {
      updateDeviceInStore({ ...dev, is_online: false });
    }
  });

  useSocket('device:updated', (device) => {
    updateDeviceInStore(device);
  });

  return { devices, loading, error, refetch: fetchDevices };
};

export default useDevices;
