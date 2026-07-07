import React from 'react';

const Tabs = ({ tabs = [], activeTab, onChange, className = '' }) => {
  return (
    <div 
      className={className}
      style={{
        display: 'flex',
        borderBottom: 'var(--nb-border-width) solid var(--nb-border)',
        marginBottom: '20px',
        gap: '8px',
        overflowX: 'auto'
      }}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            style={{
              padding: '10px 20px',
              fontFamily: 'var(--nb-font-ui)',
              fontWeight: '800',
              fontSize: '13px',
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
              background: isActive ? 'var(--nb-yellow)' : 'transparent',
              color: 'var(--nb-border)',
              border: 'var(--nb-border-width) solid transparent',
              borderBottom: 'none',
              borderRadius: '8px 8px 0 0',
              cursor: 'pointer',
              marginBottom: '-3px', // Overlap bottom border
              position: 'relative',
              zIndex: isActive ? 2 : 1,
              transition: 'all 0.1s ease',
              ...(isActive ? {
                borderColor: 'var(--nb-border)',
                borderBottom: '3px solid var(--nb-surface)'
              } : {})
            }}
            className={isActive ? 'nb-tab-active' : ''}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
};

export default Tabs;
