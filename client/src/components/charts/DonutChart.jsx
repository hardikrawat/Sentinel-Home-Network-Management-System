import React, { useEffect, useRef } from 'react';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

const DonutChart = ({ data = [], labels = [], colors = [] }) => {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  // Set default neubrutalist flat color pallet if empty
  const defaultColors = [
    '#FFE600', // yellow
    '#FF6B9D', // pink
    '#4DEEEA', // cyan
    '#74EE15', // lime
    '#B388FF', // purple
    '#FF9F1C', // orange
    '#4D9DFF'  // blue
  ];

  useEffect(() => {
    if (!canvasRef.current) return;

    const ctx = canvasRef.current.getContext('2d');

    chartRef.current = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: labels,
        datasets: [{
          data: data,
          backgroundColor: colors.length > 0 ? colors : defaultColors,
          borderWidth: 3,
          borderColor: '#1A1A2E',
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'right',
            labels: {
              color: '#1A1A2E',
              font: {
                family: 'Space Grotesk',
                weight: 'bold',
                size: 11
              },
              padding: 14
            }
          },
          tooltip: {
            backgroundColor: '#FFFFFF',
            titleColor: '#1A1A2E',
            bodyColor: '#1A1A2E',
            borderColor: '#1A1A2E',
            borderWidth: 2,
            titleFont: { family: 'Space Grotesk', weight: 'bold' },
            bodyFont: { family: 'JetBrains Mono' }
          }
        },
        cutout: '60%'
      }
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
      }
    };
  }, [data, labels, colors]);

  return (
    <div style={{ height: '220px', width: '100%', position: 'relative' }}>
      <canvas ref={canvasRef} />
    </div>
  );
};

export default DonutChart;
