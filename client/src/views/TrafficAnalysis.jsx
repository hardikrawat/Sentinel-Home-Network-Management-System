import React from 'react';
import useSentinelStore from '../store';
import Card from '../components/ui/Card';
import BandwidthChart from '../components/charts/BandwidthChart';
import DonutChart from '../components/charts/DonutChart';

const TrafficAnalysis = () => {
  const { bandwidthHistory } = useSentinelStore();

  // Aggregate download/upload bytes to show total ratios in DonutChart
  const totalDownload = bandwidthHistory.reduce((acc, h) => acc + (h.total?.rx_sec || 0), 0);
  const totalUpload = bandwidthHistory.reduce((acc, h) => acc + (h.total?.tx_sec || 0), 0);

  return (
    <div className="fade-in">
      <Card 
        title="Gateway Interfaces Throughput Tracker" 
        subtitle="Bandwidth allocation metrics over time"
        style={{ marginBottom: '24px' }}
      >
        <BandwidthChart history={bandwidthHistory} />
      </Card>

      <div className="widget-grid-overview">
        {/* Bandwidth split donut */}
        <div className="col-6">
          <Card title="Traffic Direction Split" subtitle="Download vs Upload bytes ratio">
            <DonutChart
              labels={['DOWNLOAD (RX)', 'UPLOAD (TX)']}
              data={[totalDownload, totalUpload]}
              colors={['#FF6B9D', '#4DEEEA']}
            />
          </Card>
        </div>

        {/* Interface status stats */}
        <div className="col-6">
          <Card title="Interface Status Registry" subtitle="Airtel ONT LAN status">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid var(--nb-border)', paddingBottom: '8px', fontWeight: 'bold' }}>
                <span>INTERFACE</span>
                <span>STATUS</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="font-mono" style={{ fontWeight: 'bold' }}>en0 (Ethernet LAN)</span>
                <span style={{ color: 'var(--nb-lime)', fontWeight: 'bold' }}>1000 Mbps FULL DUPLEX</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="font-mono" style={{ fontWeight: 'bold' }}>en1 (Wi-Fi 5G Interface)</span>
                <span style={{ color: 'var(--nb-lime)', fontWeight: 'bold' }}>866 Mbps DYNAMIC</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default TrafficAnalysis;
export { TrafficAnalysis };
