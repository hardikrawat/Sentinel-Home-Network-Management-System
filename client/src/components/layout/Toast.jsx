import React from 'react';
import { X, AlertOctagon, Info, AlertTriangle, ShieldCheck } from 'lucide-react';
import Button from '../ui/Button';

const Toast = ({ id, title, message, severity = 'info', onClose }) => {
  // Severity coloring and icons
  const configs = {
    info: {
      bg: 'var(--nb-blue)',
      icon: <Info size={20} color="var(--nb-border)" />
    },
    warning: {
      bg: 'var(--nb-orange)',
      icon: <AlertTriangle size={20} color="var(--nb-border)" />
    },
    critical: {
      bg: 'var(--nb-pink)',
      icon: <AlertOctagon size={20} color="var(--nb-border)" />
    },
    emergency: {
      bg: 'var(--nb-pink)',
      icon: <AlertOctagon size={20} color="var(--nb-border)" className="shake-danger" />
    },
    success: {
      bg: 'var(--nb-lime)',
      icon: <ShieldCheck size={20} color="var(--nb-border)" />
    }
  };

  const config = configs[severity] || configs.info;

  return (
    <div 
      className="nb-card slide-in"
      style={{
        width: '320px',
        padding: '16px',
        background: '#FFFFFF',
        display: 'flex',
        gap: '12px',
        alignItems: 'flex-start',
        borderLeftWidth: '10px',
        borderLeftColor: config.bg,
        boxShadow: '4px 4px 0 var(--nb-border)',
        pointerEvents: 'auto'
      }}
    >
      <div style={{ marginTop: '2px' }}>{config.icon}</div>
      <div style={{ flex: 1 }}>
        <h4 
          style={{ 
            fontSize: '14px', 
            fontWeight: '800', 
            textTransform: 'uppercase',
            letterSpacing: '-0.2px',
            marginBottom: '4px' 
          }}
        >
          {title}
        </h4>
        <p style={{ fontSize: '12px', color: 'var(--nb-border)', fontWeight: '500' }}>{message}</p>
      </div>
      <Button
        onClick={() => onClose(id)}
        variant="ghost"
        size="sm"
        style={{
          padding: '2px',
          border: 'none',
          boxShadow: 'none',
          background: 'transparent',
          alignSelf: 'center'
        }}
      >
        <X size={16} />
      </Button>
    </div>
  );
};

export default Toast;
export { Toast };
