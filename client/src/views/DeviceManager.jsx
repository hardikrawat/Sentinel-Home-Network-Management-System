import React, { useState, useCallback } from 'react';
import useSentinelStore from '../store';
import Table from '../components/ui/Table';
import Input, { Select } from '../components/ui/Input';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import StatusIndicator from '../components/ui/StatusIndicator';
import { Heart, Edit, RefreshCw, Wifi, AlertTriangle } from 'lucide-react';
import useDevices from '../hooks/useDevices';
import api from '../services/api';

/**
 * F12: Added error state display.
 * F17: Fixed case-sensitive MAC address search — now lowercased before compare.
 * F20: Added debounce on search input to avoid filtering on every keystroke.
 */

// F20: Simple debounce helper
function useDebounce(value, delay = 250) {
  const [debounced, setDebounced] = useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

const DeviceManager = ({ onSelectDevice }) => {
  // F05: Read devices from the store directly, not from a second useDevices call
  const devices = useSentinelStore(state => state.devices);
  const { loading, error, refetch } = useDevices();
  const { addToast, isScanning } = useSentinelStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [scanLoading, setScanLoading] = useState(false);

  // F20: Debounced search so we don't re-filter on every keystroke
  const debouncedSearch = useDebounce(searchTerm, 250);

  // Refresh from DB only (fast, no network scan)
  const handleRefreshDB = useCallback(async () => {
    try {
      await refetch();
      addToast({
        title: 'List Reloaded',
        message: 'Pulled latest device records from local database.',
        severity: 'info'
      });
    } catch (err) {
      addToast({ title: 'Reload Error', message: err.message, severity: 'critical' });
    }
  }, [refetch, addToast]);

  // Trigger a live network scan (actual ARP sweep)
  const handleTriggerScan = useCallback(async () => {
    if (isScanning || scanLoading) return;
    setScanLoading(true);
    try {
      await api.postScan();
      addToast({
        title: 'Network Scan Triggered',
        message: 'ARP sweep initiated. Results update automatically via live feed.',
        severity: 'success'
      });
    } catch (err) {
      addToast({ title: 'Scan Error', message: err.message, severity: 'critical' });
    } finally {
      setScanLoading(false);
    }
  }, [isScanning, scanLoading, addToast]);

  // Filter device inventory
  const filteredDevices = devices.filter((dev) => {
    const name = (dev.custom_name || dev.hostname || '').toLowerCase();
    const ip = (dev.ip_address || '');
    // F17: Lowercase MAC before comparing to make search case-insensitive
    const mac = (dev.mac_address || '').toLowerCase();
    const searchLower = debouncedSearch.toLowerCase();
    const matchesSearch = name.includes(searchLower) || ip.includes(debouncedSearch) || mac.includes(searchLower);

    const matchesType = typeFilter === 'all' || dev.device_type === typeFilter;

    const matchesStatus = statusFilter === 'all' ||
      (statusFilter === 'online' && dev.is_online) ||
      (statusFilter === 'offline' && !dev.is_online);

    return matchesSearch && matchesType && matchesStatus;
  });

  const getDeviceTypeBadge = (type) => {
    switch (type) {
      case 'router': return <Badge variant="yellow">ROUTER</Badge>;
      case 'phone': return <Badge variant="lime">PHONE</Badge>;
      case 'laptop': return <Badge variant="purple">LAPTOP</Badge>;
      case 'smart_tv': return <Badge variant="blue">SMART TV</Badge>;
      case 'nas': return <Badge variant="purple">NAS STORAGE</Badge>;
      case 'iot_sensor': return <Badge variant="cyan">IoT DEVICE</Badge>;
      case 'tablet': return <Badge variant="blue">TABLET</Badge>;
      case 'smart_speaker': return <Badge variant="cyan">SPEAKER</Badge>;
      case 'printer': return <Badge variant="yellow">PRINTER</Badge>;
      case 'camera': return <Badge variant="yellow">CAMERA</Badge>;
      case 'gaming_console': return <Badge variant="purple">CONSOLE</Badge>;
      case 'server': return <Badge variant="blue">SERVER</Badge>;
      default: return <Badge variant="blue">UNKNOWN</Badge>;
    }
  };

  const headers = ['Identity', 'IP Address', 'MAC Address', 'Device Type', 'Vendor', 'Status', 'Actions'];

  const renderRow = (device) => (
    <tr key={device.id}>
      <td style={{ fontWeight: 'bold' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {device.is_favorite === 1 && <Heart size={14} fill="var(--nb-pink)" color="var(--nb-border)" />}
          <span>{device.custom_name || device.hostname}</span>
        </div>
      </td>
      <td className="font-mono">{device.ip_address}</td>
      <td className="font-mono">{device.mac_address}</td>
      <td>{getDeviceTypeBadge(device.device_type)}</td>
      <td style={{ fontWeight: '500' }}>{device.vendor}</td>
      <td>
        <StatusIndicator isOnline={device.is_online} />
      </td>
      <td>
        <Button
          onClick={() => onSelectDevice(device.id)}
          variant="primary"
          size="sm"
          aria-label={`Inspect ${device.custom_name || device.hostname}`}
          style={{ padding: '6px 12px' }}
        >
          <Edit size={14} />
          <span>INSPECT</span>
        </Button>
      </td>
    </tr>
  );

  return (
    <div className="fade-in">
      {/* F12: Error state display */}
      {error && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          background: '#FFF0F0',
          border: '3px solid var(--nb-pink)',
          borderRadius: '12px',
          padding: '16px 20px',
          marginBottom: '20px',
          boxShadow: '4px 4px 0 var(--nb-border)'
        }}>
          <AlertTriangle size={20} color="var(--nb-pink)" />
          <div>
            <p style={{ fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', marginBottom: '4px' }}>Failed to load devices</p>
            <p style={{ fontSize: '12px', color: '#666' }}>{error}</p>
          </div>
          <Button onClick={handleRefresh} variant="danger" size="sm" style={{ marginLeft: 'auto' }}>RETRY</Button>
        </div>
      )}

      <div
        style={{
          display: 'flex',
          gap: '16px',
          alignItems: 'flex-end',
          marginBottom: '24px',
          background: '#FFFFFF',
          padding: '20px',
          border: '3px solid var(--nb-border)',
          borderRadius: '12px',
          boxShadow: '4px 4px 0 var(--nb-border)',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ flex: 1, minWidth: '200px' }}>
          <Input
            label="Search Hardware"
            placeholder="Type name, IP or MAC address..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Search devices"
          />
        </div>

        <div style={{ width: '180px' }}>
          <Select
            label="Hardware Type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            options={[
              { value: 'all', label: 'ALL DEVICES' },
              { value: 'router', label: 'ROUTERS' },
              { value: 'phone', label: 'PHONES' },
              { value: 'laptop', label: 'LAPTOPS' },
              { value: 'tablet', label: 'TABLETS' },
              { value: 'smart_tv', label: 'SMART TVs' },
              { value: 'iot_sensor', label: 'IoT HARDWARE' },
              { value: 'gaming_console', label: 'CONSOLES' },
              { value: 'nas', label: 'NAS / STORAGE' },
              { value: 'camera', label: 'CAMERAS' },
              { value: 'printer', label: 'PRINTERS' },
              { value: 'server', label: 'SERVERS' },
              { value: 'unknown', label: 'OTHER' }
            ]}
          />
        </div>

        <div style={{ width: '180px' }}>
          <Select
            label="Availability"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'ALL STATS' },
              { value: 'online', label: 'ONLINE ONLY' },
              { value: 'offline', label: 'OFFLINE ONLY' }
            ]}
          />
        </div>

        <Button onClick={handleRefreshDB} variant="info" disabled={loading} title="Reload device list from local database">
          <RefreshCw size={14} style={loading ? { animation: 'spin 1s linear infinite' } : {}} />
          {loading ? 'LOADING...' : 'RELOAD DB'}
        </Button>

        <Button onClick={handleTriggerScan} variant="success" disabled={isScanning || scanLoading} title="Trigger live ARP network scan">
          <Wifi size={14} />
          {(isScanning || scanLoading) ? 'SCANNING...' : 'LIVE SCAN'}
        </Button>
      </div>

      {loading && devices.length === 0 ? (
        <div style={{ padding: '64px', textAlign: 'center', fontWeight: 'bold' }}>
          LOADING NETWORK SCAN DATA...
        </div>
      ) : (
        <Table headers={headers} data={filteredDevices} renderRow={renderRow} />
      )}

      {!loading && filteredDevices.length === 0 && devices.length > 0 && (
        <div style={{ padding: '32px', textAlign: 'center', fontWeight: 'bold', border: '3px dashed var(--nb-border)', borderRadius: '12px', background: '#FFFFFF' }}>
          NO DEVICES MATCH YOUR FILTERS
        </div>
      )}
    </div>
  );
};

export default DeviceManager;
export { DeviceManager };
