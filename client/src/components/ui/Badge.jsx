import React from 'react';

const Badge = ({ children, variant = 'yellow', className = '', style = {} }) => {
  const variantClasses = {
    yellow: 'nb-badge-yellow',
    pink: 'nb-badge-pink',
    lime: 'nb-badge-lime',
    cyan: 'nb-badge-cyan',
    coral: 'nb-badge-coral',
    orange: 'nb-badge-orange',
    purple: 'nb-badge-purple',
    blue: 'nb-badge-blue'
  };

  const badgeClass = variantClasses[variant] || 'nb-badge-yellow';

  return (
    <span 
      className={`nb-badge ${badgeClass} ${className}`} 
      style={style}
    >
      {children}
    </span>
  );
};

export default Badge;
