import React, { useEffect, useRef } from 'react';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

const BandwidthChart = ({ history = [], maxLimit = 100 }) => {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    const ctx = canvasRef.current.getContext('2d');

    // Create chart instance
    chartRef.current = new Chart(ctx, {
      type: 'line',
      data: {
        labels: history.map((h) => new Date(h.timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })),
        datasets: [
          {
            label: 'DOWNLOAD (RX)',
            data: history.map((h) => parseFloat(((h.total?.rx_sec || 0) / (1024 * 1024)).toFixed(2))), // convert bytes to Mbps
            borderColor: '#FF6B9D', // Saturated Pink
            borderWidth: 3,
            backgroundColor: 'rgba(255, 107, 157, 0.08)',
            fill: true,
            tension: 0.1,
            pointRadius: 0,
            pointHoverRadius: 6,
            pointBackgroundColor: '#FF6B9D',
            pointBorderColor: '#1A1A2E',
            pointBorderWidth: 2
          },
          {
            label: 'UPLOAD (TX)',
            data: history.map((h) => parseFloat(((h.total?.tx_sec || 0) / (1024 * 1024)).toFixed(2))), // convert bytes to Mbps
            borderColor: '#4DEEEA', // Saturated Cyan
            borderWidth: 3,
            backgroundColor: 'rgba(77, 238, 234, 0.08)',
            fill: true,
            tension: 0.1,
            pointRadius: 0,
            pointHoverRadius: 6,
            pointBackgroundColor: '#4DEEEA',
            pointBorderColor: '#1A1A2E',
            pointBorderWidth: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            labels: {
              color: '#1A1A2E',
              font: {
                family: 'Space Grotesk',
                weight: 'bold',
                size: 11
              }
            }
          },
          tooltip: {
            mode: 'index',
            intersect: false,
            backgroundColor: '#FFFFFF',
            titleColor: '#1A1A2E',
            bodyColor: '#1A1A2E',
            borderColor: '#1A1A2E',
            borderWidth: 2,
            titleFont: { family: 'Space Grotesk', weight: 'bold' },
            bodyFont: { family: 'JetBrains Mono' },
            callbacks: {
              label: (context) => ` ${context.dataset.label}: ${context.parsed.y} Mbps`
            }
          }
        },
        scales: {
          x: {
            grid: {
              color: '#1A1A2E',
              tickWidth: 2,
              lineWidth: 1
            },
            ticks: {
              color: '#1A1A2E',
              font: { family: 'Space Grotesk', weight: 'bold', size: 10 },
              maxTicksLimit: 8
            }
          },
          y: {
            grid: {
              color: '#1A1A2E',
              tickWidth: 2,
              lineWidth: 1
            },
            ticks: {
              color: '#1A1A2E',
              font: { family: 'JetBrains Mono', size: 10 },
              callback: (val) => `${val} M`
            },
            min: 0
          }
        }
      }
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
      }
    };
  }, []);

  // Update chart data dynamically
  useEffect(() => {
    if (!chartRef.current || history.length === 0) return;

    chartRef.current.data.labels = history.map((h) => 
      new Date(h.timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    );
    chartRef.current.data.datasets[0].data = history.map((h) => parseFloat(((h.total?.rx_sec || 0) / (1024 * 1024)).toFixed(2)));
    chartRef.current.data.datasets[1].data = history.map((h) => parseFloat(((h.total?.tx_sec || 0) / (1024 * 1024)).toFixed(2)));

    chartRef.current.update('none'); // Update without full animations for CPU efficiency
  }, [history]);

  return (
    <div style={{ height: '100%', width: '100%', position: 'relative', minHeight: '150px' }}>
      <canvas ref={canvasRef} />
    </div>
  );
};

export default BandwidthChart;
