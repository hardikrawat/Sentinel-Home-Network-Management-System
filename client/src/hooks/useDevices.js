import { useEffect, useRef, useState } from 'react';
import useSentinelStore from '../store';
import api from '../services/api';
import useSocket from './useSocket';

/**
 * F01: Fixed stale closure bug — socket callbacks captured `devices` from the closure at
 * registration time. Fix: read `devices` directly from the Zustand store via a ref that
 * always points to the latest state, or use the store's getState() for imperative access.
 *
 * F05: This hook should only be called ONCE per component tree (in App.jsx).
 * Components that need devices should read directly from the store with useSentinelStore().
 */
export const useDevices = () => {
  const { setDevices, updateDeviceInStore } = useSentinelStore();
  // F01: Use stable ref to read latest devices without stale closure
  const devicesRef = useRef(useSentinelStore.getState().devices);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Keep devicesRef synced as the store updates
  useEffect(() => {
    return useSentinelStore.subscribe(
      (state) => { devicesRef.current = state.devices; }
    );
  }, []);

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
    // F01: Read from devicesRef (always fresh) instead of stale closure variable
    const dev = devicesRef.current.find(d => d.id === data.id);
    if (dev) {
      updateDeviceInStore({ ...dev, is_online: true, ip_address: data.ip });
    } else {
      fetchDevices(); // fallback if not found in store
    }
  });

  useSocket('device:offline', (data) => {
    // F01: Read from devicesRef (always fresh)
    const dev = devicesRef.current.find(d => d.id === data.id);
    if (dev) {
      updateDeviceInStore({ ...dev, is_online: false });
    }
  });

  useSocket('device:updated', (device) => {
    updateDeviceInStore(device);
  });

  // Expose devices from the store so consumers don't need a separate store subscription
  const devices = useSentinelStore(state => state.devices);

  return { devices, loading, error, refetch: fetchDevices };
};

export default useDevices;
