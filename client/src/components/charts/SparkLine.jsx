import React from 'react';

const SparkLine = ({ history = [], width = 100, height = 30, color = 'var(--nb-yellow)' }) => {
  if (history.length < 2) return null;

  const maxVal = Math.max(...history);
  const minVal = Math.min(...history);
  const valRange = maxVal - minVal === 0 ? 1 : maxVal - minVal;

  const points = history.map((val, idx) => {
    const x = (idx / (history.length - 1)) * width;
    const y = height - ((val - minVal) / valRange) * height;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');

  return (
    <svg 
      width={width} 
      height={height} 
      style={{ overflow: 'visible', verticalAlign: 'middle' }}
    >
      {/* Background shadow path for neubrutalism feel */}
      <polyline
        fill="none"
        stroke="var(--nb-border)"
        strokeWidth="3"
        points={points}
      />
      {/* Foreground spark line */}
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        points={points}
      />
    </svg>
  );
};

export default SparkLine;
export { SparkLine };
