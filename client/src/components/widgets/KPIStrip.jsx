import React from 'react';
import { Laptop, ArrowDownUp, ShieldAlert, Cpu, HardDrive } from 'lucide-react';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import SparkLine from '../charts/SparkLine';

const KPIStrip = ({ stats = {}, systemInfo = {}, bandwidthHistory = [] }) => {
  
  // Format aggregate rx/tx bandwidth
  const formatSpeed = (bytesPerSec) => {
    if (!bytesPerSec || bytesPerSec === 0) return '0.0 Mbps';
    const mbps = bytesPerSec / (1024 * 1024);
    return `${mbps.toFixed(1)} Mbps`;
  };

  // Convert bandwidth history to arrays for sparklines
  const rxHistory = bandwidthHistory.map(h => h.total?.rx_sec || 0);
  const txHistory = bandwidthHistory.map(h => h.total?.tx_sec || 0);

  // Format uptime
  const formatUptime = (seconds) => {
    if (!seconds) return '0d 0h';
    const d = Math.floor(seconds / (24 * 3600));
    const h = Math.floor((seconds % (24 * 3600)) / 3600);
    return `${d}d ${h}h`;
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', width: '100%', marginBottom: '24px' }}>
      
      {/* Active Devices */}
      <Card className="fade-in">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <p style={{ fontSize: '11px', fontWeight: '800', color: 'var(--nb-text-light)', textTransform: 'uppercase' }}>ACTIVE DEVICES</p>
            <h2 style={{ fontSize: '28px', fontWeight: '800', margin: '4px 0', fontFamily: 'var(--nb-font-mono)' }}>
              {stats.online_devices ?? 0}
              <span style={{ fontSize: '14px', color: 'var(--nb-text-light)', marginLeft: '4px' }}>/ {stats.total_devices ?? 0}</span>
            </h2>
          </div>
          <div style={{ background: 'var(--nb-purple)', padding: '10px', borderRadius: '8px', border: '2px solid var(--nb-border)' }}>
            <Laptop size={20} />
          </div>
        </div>
        <div style={{ marginTop: '12px' }}>
          <Badge variant="lime">ONLINE STATS</Badge>
        </div>
      </Card>

      {/* Real-time Bandwidth (Throughput) */}
      <Card className="fade-in">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <p style={{ fontSize: '11px', fontWeight: '800', color: 'var(--nb-text-light)', textTransform: 'uppercase' }}>THROUGHPUT</p>
            <h2 style={{ fontSize: '20px', fontWeight: '800', margin: '4px 0', fontFamily: 'var(--nb-font-mono)' }}>
              {bandwidthHistory.length > 0 ? formatSpeed(bandwidthHistory[bandwidthHistory.length - 1].total?.rx_sec) : '0.0 Mbps'}
            </h2>
          </div>
          <div style={{ background: 'var(--nb-yellow)', padding: '10px', borderRadius: '8px', border: '2px solid var(--nb-border)' }}>
            <ArrowDownUp size={20} />
          </div>
        </div>
        <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          {rxHistory.length > 1 && <SparkLine history={rxHistory} width={80} height={20} color="var(--nb-pink)" />}
          <Badge variant="cyan">REAL-TIME</Badge>
        </div>
      </Card>

      {/* Security Threat Score */}
      <Card className="fade-in">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <p style={{ fontSize: '11px', fontWeight: '800', color: 'var(--nb-text-light)', textTransform: 'uppercase' }}>SECURITY THREATS</p>
            <h2 style={{ fontSize: '28px', fontWeight: '800', margin: '4px 0', fontFamily: 'var(--nb-font-mono)', color: stats.active_threats > 0 ? 'var(--nb-pink)' : 'var(--nb-border)' }}>
              {stats.active_threats ?? 0}
            </h2>
          </div>
          <div style={{ background: stats.active_threats > 0 ? 'var(--nb-pink)' : 'var(--nb-bg)', padding: '10px', borderRadius: '8px', border: '2px solid var(--nb-border)' }}>
            <ShieldAlert size={20} />
          </div>
        </div>
        <div style={{ marginTop: '12px' }}>
          <Badge variant={stats.active_threats > 0 ? 'pink' : 'lime'}>
            {stats.active_threats > 0 ? 'ATTACKS BLOCK' : 'STATUS: SECURE'}
          </Badge>
        </div>
      </Card>

      {/* System Resources (CPU/Memory) */}
      <Card className="fade-in">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <p style={{ fontSize: '11px', fontWeight: '800', color: 'var(--nb-text-light)', textTransform: 'uppercase' }}>GATEWAY CPU/MEM</p>
            <h2 style={{ fontSize: '20px', fontWeight: '800', margin: '4px 0', fontFamily: 'var(--nb-font-mono)' }}>
              {systemInfo.cpu ?? 0}% <span style={{ fontSize: '13px', color: 'var(--nb-text-light)' }}>/ {systemInfo.memory ?? 0}%</span>
            </h2>
          </div>
          <div style={{ background: 'var(--nb-cyan)', padding: '10px', borderRadius: '8px', border: '2px solid var(--nb-border)' }}>
            <Cpu size={20} />
          </div>
        </div>
        <div style={{ marginTop: '12px' }}>
          <Badge variant="blue">SYSTEM REQ</Badge>
        </div>
      </Card>

      {/* Router Uptime */}
      <Card className="fade-in">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <p style={{ fontSize: '11px', fontWeight: '800', color: 'var(--nb-text-light)', textTransform: 'uppercase' }}>ROUTER UPTIME</p>
            <h2 style={{ fontSize: '22px', fontWeight: '800', margin: '4px 0', fontFamily: 'var(--nb-font-mono)' }}>
              {formatUptime(systemInfo.uptime)}
            </h2>
          </div>
          <div style={{ background: 'var(--nb-purple)', padding: '10px', borderRadius: '8px', border: '2px solid var(--nb-border)' }}>
            <HardDrive size={20} />
          </div>
        </div>
        <div style={{ marginTop: '12px' }}>
          <Badge variant="lime">OPERATIONAL</Badge>
        </div>
      </Card>

    </div>
  );
};

export default KPIStrip;
export { KPIStrip };
