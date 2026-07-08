import React from 'react';
import { Laptop, Phone, Tablet, Tv, Wifi, Heart } from 'lucide-react';
import Card from '../ui/Card';
import StatusIndicator from '../ui/StatusIndicator';

const DEVICE_ICONS = {
  router: <Wifi size={18} />,
  phone: <Phone size={18} />,
  tablet: <Tablet size={18} />,
  laptop: <Laptop size={18} />,
  smart_tv: <Tv size={18} />,
  camera: <Laptop size={18} />, 
  iot_sensor: <Wifi size={18} />,
  unknown: <Laptop size={18} />
};

const DeviceGrid = ({ devices = [], onSelectDevice }) => {
  // Render max 6 devices on the dashboard overview
  const displayedDevices = devices.slice(0, 6);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', height: '100%', overflowY: 'auto', paddingRight: '4px' }}>
      {displayedDevices.map((device) => {
        const icon = DEVICE_ICONS[device.device_type] || DEVICE_ICONS.unknown;
        
        return (
          <Card 
            key={device.id}
            className="fade-in"
            style={{ 
              padding: '16px',
              cursor: 'pointer',
              borderColor: device.is_online ? 'var(--nb-border)' : '#DDD',
              opacity: device.is_online ? 1 : 0.8
            }}
            onClick={() => onSelectDevice(device.id)}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div 
                  style={{ 
                    background: device.is_online ? 'var(--nb-yellow)' : '#DDD',
                    border: '2px solid var(--nb-border)',
                    padding: '8px',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  {icon}
                </div>
                <div>
                  <h4 style={{ fontSize: '15px', fontWeight: '800', textTransform: 'uppercase' }}>
                    {device.custom_name || device.hostname || 'Device'}
                  </h4>
                  <p style={{ fontSize: '11px', fontFamily: 'var(--nb-font-mono)', color: 'var(--nb-text-light)', marginTop: '2px' }}>
                    {device.ip_address} • {device.vendor}
                  </p>
                </div>
              </div>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {Boolean(device.is_favorite) && <Heart size={16} fill="var(--nb-pink)" color="var(--nb-border)" />}
                <StatusIndicator isOnline={device.is_online} />
              </div>
            </div>
          </Card>
        );
      })}

      {devices.length === 0 && (
        <div style={{ padding: '32px', textAlign: 'center', fontWeight: 'bold', border: '3px dashed var(--nb-border)', borderRadius: '12px', background: '#FFFFFF' }}>
          NO ACTIVE DEVICES FOUND
        </div>
      )}
    </div>
  );
};

export default DeviceGrid;
export { DeviceGrid };
