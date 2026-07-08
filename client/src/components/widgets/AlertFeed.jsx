import React from 'react';
import { ShieldAlert, CheckCircle, Shield } from 'lucide-react';
import Badge from '../ui/Badge';
import { formatDistanceToNow } from 'date-fns';

const AlertFeed = ({ alerts = [], onAckAlert }) => {
  const activeAlerts = alerts.filter(a => a.status === 'active').slice(0, 5);

  const getSeverityBadge = (severity) => {
    switch (severity) {
      case 'info': return <Badge variant="blue">INFO</Badge>;
      case 'warning': return <Badge variant="orange">WARNING</Badge>;
      case 'critical': return <Badge variant="pink">CRITICAL</Badge>;
      case 'emergency': return <Badge variant="pink" className="pulse-critical">EMERGENCY</Badge>;
      default: return <Badge variant="yellow">ALERT</Badge>;
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', height: '100%', flex: 1 }}>
      {activeAlerts.map((alert) => (
        <div
          key={alert.id}
          className="fade-in"
          style={{
            border: '2px solid var(--nb-border)',
            borderRadius: '8px',
            padding: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: '#FFFFFF',
            boxShadow: '3px 3px 0 var(--nb-border)'
          }}
        >
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <div 
              style={{ 
                background: alert.severity === 'critical' || alert.severity === 'emergency' ? 'var(--nb-pink)' : 'var(--nb-orange)',
                padding: '6px',
                borderRadius: '6px',
                border: '2px solid var(--nb-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <ShieldAlert size={16} />
            </div>
            <div>
              <h5 style={{ fontSize: '13px', fontWeight: '800', textTransform: 'uppercase' }}>
                {alert.title}
              </h5>
              <p style={{ fontSize: '11px', color: 'var(--nb-text-light)', marginTop: '2px' }}>
                {alert.message} • {formatDistanceToNow(new Date(alert.created_at * 1000), { addSuffix: true })}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {getSeverityBadge(alert.severity)}
            <button
              onClick={() => onAckAlert(alert.id)}
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--nb-border)'
              }}
              title="Acknowledge Alert"
            >
              <CheckCircle size={18} />
            </button>
          </div>
        </div>
      ))}

      {activeAlerts.length === 0 && (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div 
            style={{ 
              padding: '24px', 
              textAlign: 'center', 
              border: '2px solid var(--nb-lime)', 
              borderRadius: '8px', 
              background: 'rgba(116, 238, 21, 0.05)', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              gap: '10px'
            }}
          >
            <Shield size={20} color="var(--nb-lime)" />
            <span style={{ fontSize: '13px', fontWeight: '800', color: 'var(--nb-border)', textTransform: 'uppercase' }}>
              ALL SYSTEMS SECURED — ZERO THREATS ACTIVE
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default AlertFeed;
export { AlertFeed };
