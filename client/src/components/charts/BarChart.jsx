import React, { useEffect, useRef } from 'react';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

const BarChart = ({ data = [], labels = [], title = 'Consumption' }) => {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    const ctx = canvasRef.current.getContext('2d');

    chartRef.current = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: title,
          data: data,
          backgroundColor: '#B388FF', // Neubrutalist Purple
          borderWidth: 3,
          borderColor: '#1A1A2E',
          borderRadius: 4
        }]
      },
      options: {
        indexAxis: 'y', // Makes it a horizontal bar chart
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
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
        scales: {
          x: {
            grid: { color: '#1A1A2E', tickWidth: 2, lineWidth: 1 },
            ticks: { color: '#1A1A2E', font: { family: 'JetBrains Mono', size: 10 } }
          },
          y: {
            grid: { display: false },
            ticks: { color: '#1A1A2E', font: { family: 'Space Grotesk', weight: 'bold', size: 11 } }
          }
        }
      }
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
      }
    };
  }, [data, labels, title]);

  return (
    <div style={{ height: '100%', width: '100%', position: 'relative', flex: 1, minHeight: '150px' }}>
      <canvas ref={canvasRef} />
    </div>
  );
};

export default BarChart;
