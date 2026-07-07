import React from 'react';

const StatusIndicator = ({ isOnline, className = '' }) => {
  return (
    <div 
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        fontWeight: 'bold',
        fontSize: '12px',
        fontFamily: 'var(--nb-font-mono)',
        textTransform: 'uppercase'
      }}
      className={className}
    >
      <span 
        style={{
          width: '12px',
          height: '12px',
          borderRadius: '50%',
          border: '2px solid var(--nb-border)',
          backgroundColor: isOnline ? 'var(--nb-lime)' : 'var(--nb-coral)',
          display: 'inline-block'
        }}
        className={isOnline ? 'pulse-active' : ''}
      />
      <span>{isOnline ? 'ONLINE' : 'OFFLINE'}</span>
    </div>
  );
};

export default StatusIndicator;
export { StatusIndicator };
