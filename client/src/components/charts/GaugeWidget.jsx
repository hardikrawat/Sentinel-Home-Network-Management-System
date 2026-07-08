import React from 'react';

const GaugeWidget = ({ value = 0, max = 100, label = 'Bandwidth Usage', unit = '%' }) => {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  
  // SVG Arc parameters for 270 degree gauge
  const radius = 50;
  const strokeWidth = 10;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * 0.75; // 270 degrees
  const strokeDashoffset = arcLength - (percentage / 100) * arcLength;

  // Determine threshold color
  let color = 'var(--nb-lime)';
  if (percentage > 80) color = 'var(--nb-pink)';
  else if (percentage > 50) color = 'var(--nb-orange)';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '4px 0' }}>
      <div style={{ position: 'relative', width: '120px', height: '120px' }}>
        <svg 
          viewBox="0 0 120 120" 
          style={{ 
            transform: 'rotate(135deg)',
            width: '100%',
            height: '100%',
          }}
        >
          {/* Outer Border ring for the gauge */}
          <circle
            cx="60"
            cy="60"
            r={radius + 6}
            fill="none"
            stroke="var(--nb-border)"
            strokeWidth="3"
          />

          {/* Background track arc */}
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="var(--nb-bg)"
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeLinecap="round"
          />
          
          {/* Foreground colored arc */}
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 0.3s ease, stroke 0.3s ease' }}
          />
        </svg>

        {/* Text values in center */}
        <div 
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -40%)',
            textAlign: 'center',
          }}
        >
          <span 
            style={{ 
              fontSize: '26px', 
              fontWeight: '800', 
              fontFamily: 'var(--nb-font-mono)', 
              color: 'var(--nb-border)',
              display: 'block',
              lineHeight: 1
            }}
          >
            {value.toFixed(1)}
          </span>
          <span 
            style={{ 
              fontSize: '11px', 
              fontWeight: '700', 
              color: 'var(--nb-text-light)', 
              textTransform: 'uppercase',
              letterSpacing: '0.5px'
            }}
          >
            {unit}
          </span>
        </div>
      </div>
      
      <span 
        style={{ 
          fontSize: '13px', 
          fontWeight: '800', 
          textTransform: 'uppercase', 
          letterSpacing: '0.5px',
          marginTop: '8px',
          color: 'var(--nb-border)'
        }}
      >
        {label}
      </span>
    </div>
  );
};

export default GaugeWidget;
