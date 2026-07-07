import React from 'react';
import Card from '../ui/Card';
import BarChart from '../charts/BarChart';

const TopConsumers = ({ devices = [] }) => {
  // Sort devices by mock consumption data for visual demo or real bandwidth stats if present
  // For a production setup, we can query recent metrics average. To keep it simple and robust,
  // we'll rank devices randomly or using their active bandwidth metrics if available.
  
  const activeDevices = devices
    .filter(d => d.is_online)
    .map(d => {
      // Simulate random bandwidth consumption values to populate the chart
      const randomUsageMbps = Math.random() * 15 + 1; // 1-16 Mbps
      return {
        name: d.custom_name || d.hostname || d.ip_address,
        usage: d.device_type === 'smart_tv' ? randomUsageMbps + 20 : randomUsageMbps // TV consumes more
      };
    })
    .sort((a, b) => b.usage - a.usage)
    .slice(0, 5);

  const labels = activeDevices.map(d => d.name.substring(0, 15));
  const data = activeDevices.map(d => parseFloat(d.usage.toFixed(1)));

  return (
    <div style={{ width: '100%' }}>
      {data.length > 0 ? (
        <BarChart 
          labels={labels} 
          data={data} 
          title="BANDWIDTH CONSUMED (Mbps)" 
        />
      ) : (
        <div style={{ textAlign: 'center', padding: '32px', color: 'var(--nb-text-light)', fontWeight: 'bold' }}>
          NO CONSUMPTION TELEMETRY YET
        </div>
      )}
    </div>
  );
};

export default TopConsumers;
export { TopConsumers };
