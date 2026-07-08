import React from 'react';
import useSentinelStore from '../../store';
import BarChart from '../charts/BarChart';

/**
 * F10: Replace random/simulated bandwidth data with real latency metrics from the Zustand store.
 * If no metrics exist yet, show a placeholder instead of random values.
 */
const TopConsumers = ({ devices = [] }) => {
  // F10: Read real latency metrics from the store
  const metrics = useSentinelStore(state => state.metrics);

  const activeDevices = devices
    .filter(d => d.is_online)
    .map(d => ({
      name: (d.custom_name || d.hostname || d.ip_address || '').substring(0, 16),
      // Use real latency data if available, otherwise 0 (not random)
      latency: metrics[d.id]?.latency_ms ?? 0,
      packetLoss: metrics[d.id]?.packet_loss_pct ?? 0
    }))
    // Sort by latency descending (highest latency = most concerning consumer)
    .sort((a, b) => b.latency - a.latency)
    .slice(0, 5);

  const hasRealData = activeDevices.some(d => d.latency > 0);

  const labels = activeDevices.map(d => d.name);
  const data = activeDevices.map(d => parseFloat(d.latency.toFixed(1)));

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', flex: 1 }}>
      {hasRealData ? (
        <BarChart
          labels={labels}
          data={data}
          title="LATENCY BY DEVICE (ms)"
        />
      ) : (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '32px', color: 'var(--nb-text-light)', fontWeight: 'bold' }}>
          {activeDevices.length === 0
            ? 'NO ACTIVE DEVICES FOUND'
            : 'AWAITING LATENCY TELEMETRY...'}
        </div>
      )}
    </div>
  );
};

export default TopConsumers;
export { TopConsumers };
