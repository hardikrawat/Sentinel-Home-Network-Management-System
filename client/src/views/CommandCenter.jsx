import React, { useEffect, useState } from 'react';
import useSentinelStore from '../store';
import KPIStrip from '../components/widgets/KPIStrip';
import BandwidthChart from '../components/charts/BandwidthChart';
import DeviceGrid from '../components/widgets/DeviceGrid';
import TopConsumers from '../components/widgets/TopConsumers';
import AlertFeed from '../components/widgets/AlertFeed';
import GaugeWidget from '../components/charts/GaugeWidget';
import Card from '../components/ui/Card';
import api from '../services/api';

const CommandCenter = ({ onSelectDevice }) => {
  const { 
    devices, 
    alerts, 
    settings,
    systemInfo, 
    bandwidthHistory, 
    addToast,
    updateAlertStatus
  } = useSentinelStore();

  const [stats, setStats] = useState({
    total_devices: 0,
    online_devices: 0,
    offline_devices: 0,
    blocked_devices: 0,
    active_threats: 0,
    risk_score: 0
  });

  const fetchOverviewStats = async () => {
    try {
      const res = await api.getOverview();
      setStats(res.data);
    } catch (err) {
      console.error('Failed to load overview statistics:', err.message);
    }
  };

  useEffect(() => {
    fetchOverviewStats();
    const interval = setInterval(fetchOverviewStats, 5000);
    return () => clearInterval(interval);
  }, [devices, alerts]);

  const handleAcknowledgeAlert = async (id) => {
    try {
      await api.acknowledgeAlert(id);
      updateAlertStatus(id, 'acknowledged');
      addToast({
        title: 'Alert Acknowledged',
        message: 'Threat alert successfully flagged.',
        severity: 'success'
      });
    } catch (err) {
      addToast({
        title: 'Error',
        message: err.message,
        severity: 'critical'
      });
    }
  };

  // Calculate current bandwidth percentage of plan limits (e.g. max 100 Mbps)
  const currentSpeedRx = bandwidthHistory.length > 0 ? (bandwidthHistory[bandwidthHistory.length - 1].total?.rx_sec || 0) : 0;
  const currentSpeedRxMbps = currentSpeedRx / (1024 * 1024);

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '20px' }}>
      {/* Top Overview KPI Strip */}
      <KPIStrip 
        stats={stats} 
        systemInfo={systemInfo} 
        bandwidthHistory={bandwidthHistory} 
      />

      {/* Main Grid Section */}
      <div className="widget-grid-overview">
        {/* Real-time Bandwidth Line Chart */}
        <div className="col-8">
          <Card 
            title="Gateway Traffic Streams (Mbps)" 
            subtitle="Live AirtelFibre network interfaces throughput monitoring"
          >
            <BandwidthChart history={bandwidthHistory} />
          </Card>
        </div>

        {/* Quick Device Grid (Sidebar) */}
        <div className="col-4">
          <Card 
            title="Connected Hardware" 
            subtitle="Latest active clients on subnet"
          >
            <DeviceGrid devices={devices} onSelectDevice={onSelectDevice} />
          </Card>
        </div>

        {/* Top talkers list */}
        <div className="col-4">
          <Card 
            title="Top Talkers" 
            subtitle="Ranked real-time device traffic allocation"
          >
            <TopConsumers devices={devices} />
          </Card>
        </div>

        {/* Threat alerting queue */}
        <div className="col-4">
          <Card 
            title="Security Events Feed" 
            subtitle="Active intrusion detections logs"
          >
            <AlertFeed alerts={alerts} onAckAlert={handleAcknowledgeAlert} />
          </Card>
        </div>

        {/* Bandwidth Speedometer Dial */}
        <div className="col-4">
          <Card 
            title="Network Load Gauge" 
            subtitle="ISP bandwidth plan utilization rate"
          >
            <GaugeWidget 
              value={currentSpeedRxMbps} 
              max={settings?.ispRxLimit || 100}
              label="CURRENT RX LOAD" 
              unit="Mbps" 
            />
          </Card>
        </div>
      </div>
    </div>
  );
};

export default CommandCenter;
