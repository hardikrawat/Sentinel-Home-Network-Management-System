import React from 'react';

const Card = ({ children, title, subtitle, extra, className = '', accentColor }) => {
  const accentStyle = accentColor ? { borderTop: `6px solid ${accentColor}` } : {};

  return (
    <div 
      className={`nb-card ${className}`} 
      style={accentStyle}
    >
      {(title || subtitle || extra) && (
        <div className="nb-card-header">
          <div>
            {title && <h3 className="nb-card-title">{title}</h3>}
            {subtitle && <p style={{ fontSize: '12px', color: 'var(--nb-text-light)', marginTop: '4px', textTransform: 'uppercase', fontFamily: 'var(--nb-font-mono)', fontWeight: 'bold' }}>{subtitle}</p>}
          </div>
          {extra && <div className="nb-card-extra">{extra}</div>}
        </div>
      )}
      <div className="nb-card-body">{children}</div>
    </div>
  );
};

export default Card;
