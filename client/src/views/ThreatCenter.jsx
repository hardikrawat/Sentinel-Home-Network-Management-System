import React, { useEffect, useState } from 'react';
import useSentinelStore from '../store';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Table from '../components/ui/Table';
import DonutChart from '../components/charts/DonutChart';
import api from '../services/api';
import { ShieldAlert, AlertTriangle, CheckCircle, Shield } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const ThreatCenter = () => {
  const { alerts, addToast, updateAlertStatus } = useSentinelStore();
  const [rules, setRules] = useState([]);

  useEffect(() => {
    const fetchRules = async () => {
      try {
        const res = await api.getAlertRules();
        setRules(res.data);
      } catch (err) {
        console.error('Failed to load alert rules:', err.message);
      }
    };
    fetchRules();
  }, []);

  const handleResolveAlert = async (id) => {
    try {
      await api.resolveAlert(id);
      updateAlertStatus(id, 'resolved', Math.floor(Date.now() / 1000));
      addToast({
        title: 'Alert Cleared',
        message: 'Security warning flag resolved.',
        severity: 'success'
      });
    } catch (err) {
      addToast({
        title: 'Error',
        message: err.message,
        severity: 'critical'
      });
    }
  };

  const activeAlerts = alerts.filter(a => a.status === 'active');
  const criticalCount = activeAlerts.filter(a => a.severity === 'critical' || a.severity === 'emergency').length;
  const warningCount = activeAlerts.filter(a => a.severity === 'warning').length;

  const headers = ['Trigger Source', 'Alert Title', 'Severity', 'Time Triggered', 'Actions'];

  const renderRow = (alert) => (
    <tr key={alert.id}>
      <td style={{ fontWeight: 'bold' }}>{alert.hostname || alert.ip_address}</td>
      <td>{alert.title}</td>
      <td>
        <Badge variant={alert.severity === 'critical' || alert.severity === 'emergency' ? 'pink' : 'orange'}>
          {alert.severity}
        </Badge>
      </td>
      <td className="font-mono">
        {formatDistanceToNow(new Date(alert.created_at * 1000), { addSuffix: true })}
      </td>
      <td>
        <button
          onClick={() => handleResolveAlert(alert.id)}
          style={{
            background: 'var(--nb-lime)',
            border: '2px solid var(--nb-border)',
            borderRadius: '6px',
            padding: '4px 10px',
            fontFamily: 'var(--nb-font-ui)',
            fontWeight: 'bold',
            fontSize: '11px',
            cursor: 'pointer',
            boxShadow: '2px 2px 0 var(--nb-border)'
          }}
        >
          RESOLVE
        </button>
      </td>
    </tr>
  );

  return (
    <div className="fade-in">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px', marginBottom: '24px' }}>
        
        {/* Active Threats */}
        <Card>
          <p style={{ fontSize: '11px', fontWeight: '800', color: 'var(--nb-text-light)', textTransform: 'uppercase' }}>ACTIVE INCIDENTS</p>
          <h2 style={{ fontSize: '32px', fontWeight: '800', fontFamily: 'var(--nb-font-mono)', color: activeAlerts.length > 0 ? 'var(--nb-pink)' : 'var(--nb-border)' }}>
            {activeAlerts.length}
          </h2>
          <div style={{ marginTop: '12px' }}>
            <Badge variant={activeAlerts.length > 0 ? 'pink' : 'lime'}>
              {activeAlerts.length > 0 ? `${criticalCount} CRITICAL` : 'STATUS SECURE'}
            </Badge>
          </div>
        </Card>

        {/* Total Rules */}
        <Card>
          <p style={{ fontSize: '11px', fontWeight: '800', color: 'var(--nb-text-light)', textTransform: 'uppercase' }}>TRIGGER POLICIES</p>
          <h2 style={{ fontSize: '32px', fontWeight: '800', fontFamily: 'var(--nb-font-mono)' }}>
            {rules.length}
          </h2>
          <div style={{ marginTop: '12px' }}>
            <Badge variant="yellow">ACTIVE SECURITY MONITORS</Badge>
          </div>
        </Card>

        {/* Global Security Risk score */}
        <Card>
          <p style={{ fontSize: '11px', fontWeight: '800', color: 'var(--nb-text-light)', textTransform: 'uppercase' }}>RISK SCORE</p>
          <h2 style={{ fontSize: '32px', fontWeight: '800', fontFamily: 'var(--nb-font-mono)', color: activeAlerts.length > 0 ? 'var(--nb-orange)' : 'var(--nb-lime)' }}>
            {activeAlerts.length > 0 ? 'MEDIUM' : 'LOW'}
          </h2>
          <div style={{ marginTop: '12px' }}>
            <Badge variant="blue">GLOBAL RATING</Badge>
          </div>
        </Card>
      </div>

      <div className="widget-grid-overview" style={{ marginBottom: '24px' }}>
        {/* Alerts Breakdown Donut Chart */}
        <div className="col-4">
          <Card title="Threat Classifications" subtitle="Active alert categories ratios">
            <DonutChart
              labels={['Critical', 'Warnings', 'Info']}
              data={[criticalCount, warningCount, activeAlerts.length - criticalCount - warningCount]}
              colors={['#FF6B9D', '#FF9F1C', '#4D9DFF']}
            />
          </Card>
        </div>

        {/* Active Threats Table */}
        <div className="col-8">
          <Card title="Security Alerts Log" subtitle="Real-time network security warnings queue">
            <Table headers={headers} data={activeAlerts} renderRow={renderRow} />
          </Card>
        </div>
      </div>
    </div>
  );
};

export default ThreatCenter;
