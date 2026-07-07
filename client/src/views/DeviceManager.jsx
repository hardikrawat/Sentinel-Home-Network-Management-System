import React, { useState } from 'react';
import useSentinelStore from '../store';
import Table from '../components/ui/Table';
import Input, { Select } from '../components/ui/Input';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import StatusIndicator from '../components/ui/StatusIndicator';
import { Search, Heart, Edit, ShieldAlert } from 'lucide-react';
import useDevices from '../hooks/useDevices';

const DeviceManager = ({ onSelectDevice }) => {
  const { devices, loading, refetch } = useDevices();
  const { addToast } = useSentinelStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const handleRefresh = async () => {
    try {
      await refetch();
      addToast({
        title: 'Inventory Refreshed',
        message: 'Device manager database records re-synchronized.',
        severity: 'success'
      });
    } catch (err) {
      addToast({
        title: 'Refresh Error',
        message: err.message,
        severity: 'critical'
      });
    }
  };

  // Filter device inventory
  const filteredDevices = devices.filter((dev) => {
    const name = (dev.custom_name || dev.hostname || '').toLowerCase();
    const ip = (dev.ip_address || '');
    const mac = (dev.mac_address || '');
    const matchesSearch = name.includes(searchTerm.toLowerCase()) || ip.includes(searchTerm) || mac.includes(searchTerm);
    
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
              { value: 'smart_tv', label: 'SMART TVs' },
              { value: 'iot_sensor', label: 'IoT HARDWARE' },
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

        <Button onClick={handleRefresh} variant="info">
          REFRESH
        </Button>
      </div>

      {loading ? (
        <div style={{ padding: '64px', textAlign: 'center', fontWeight: 'bold' }}>
          LOADING NETWORK SCAN DATA...
        </div>
      ) : (
        <Table headers={headers} data={filteredDevices} renderRow={renderRow} />
      )}
    </div>
  );
};

export default DeviceManager;
export { DeviceManager };
