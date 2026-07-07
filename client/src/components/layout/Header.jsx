import React, { useState, useEffect } from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import api from '../../services/api';
import useSentinelStore from '../../store';

const Header = ({ title = 'Command Center', isConnected = true, isScanning = false }) => {
  const { addToast } = useSentinelStore();
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const triggerScan = async () => {
    try {
      await api.postScan();
    } catch (err) {
      console.error('Failed to trigger scan:', err.message);
      addToast({
        title: 'Scan Error',
        message: err.message || 'Failed to trigger network scan.',
        severity: 'critical'
      });
    }
  };

  return (
    <header className="sentinel-header">
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <h2 className="sentinel-header-title">{title}</h2>
        
        {/* Connection status tag */}
        <Badge variant={isConnected ? 'lime' : 'pink'}>
          {isConnected ? <Wifi size={14} /> : <WifiOff size={14} />}
          <span>{isConnected ? 'SERVER LINK: ACTIVE' : 'SERVER LINK: DEAD'}</span>
        </Badge>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
        {/* Real-time Clock */}
        <div 
          style={{
            fontFamily: 'var(--nb-font-mono)',
            fontSize: '14px',
            fontWeight: 'bold',
            border: '2px solid var(--nb-border)',
            padding: '6px 12px',
            borderRadius: '6px',
            background: '#FFFFFF',
            boxShadow: '2px 2px 0 var(--nb-border)'
          }}
        >
          {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
        </div>

        {/* Manual Scan Trigger */}
        <Button
          onClick={triggerScan}
          variant="primary"
          size="sm"
          disabled={isScanning}
          icon={<RefreshCw size={14} className={isScanning ? 'pulse-active' : ''} />}
        >
          {isScanning ? 'SCANNING...' : 'SCAN NETWORK'}
        </Button>
      </div>
    </header>
  );
};

export default Header;
export { Header };
