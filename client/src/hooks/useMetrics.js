import { useState, useEffect } from 'react';
import api from '../services/api';

export const useMetrics = (deviceId, type = 'latency', range = '1h') => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchMetrics = async () => {
    if (!deviceId) return;
    setLoading(true);
    try {
      const res = await api.getDeviceMetrics(deviceId, type, range);
      setData(res.data);
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to fetch historical metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, [deviceId, type, range]);

  return { data, loading, error, refetch: fetchMetrics };
};

export default useMetrics;
