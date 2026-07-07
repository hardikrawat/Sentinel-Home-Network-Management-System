import React, { useEffect, useState } from 'react';
import useSentinelStore from '../store';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Table from '../components/ui/Table';
import Button from '../components/ui/Button';
import Input, { Select } from '../components/ui/Input';
import api from '../services/api';
import { Plus, Trash, ShieldAlert } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const AlertConsole = () => {
  const { alerts, addToast, updateAlertStatus } = useSentinelStore();
  const [rules, setRules] = useState([]);
  const [activeTab, setActiveTab] = useState('history'); // 'history' or 'rules'
  
  // Rule form states
  const [ruleName, setRuleName] = useState('');
  const [ruleMetric, setRuleMetric] = useState('latency');
  const [ruleCond, setRuleCond] = useState('gt');
  const [ruleVal, setRuleVal] = useState('');
  const [ruleSev, setRuleSev] = useState('warning');

  const fetchRules = async () => {
    try {
      const res = await api.getAlertRules();
      setRules(res.data);
    } catch (err) {
      console.error('Failed to load rules:', err.message);
    }
  };

  useEffect(() => {
    fetchRules();
  }, []);

  const handleCreateRule = async (e) => {
    e.preventDefault();
    if (!ruleName.trim() || !ruleVal) return;

    try {
      const res = await api.createAlertRule({
        name: ruleName,
        description: `Alert when ${ruleMetric} is ${ruleCond} than ${ruleVal}`,
        metric_type: ruleMetric,
        condition: ruleCond,
        threshold: parseFloat(ruleVal),
        severity: ruleSev,
        device_filter: 'all',
        enabled: 1,
        cooldown_seconds: 300
      });

      setRules([...rules, res.data]);
      setRuleName('');
      setRuleVal('');
      addToast({
        title: 'Rule Created',
        message: 'Security trigger rule added successfully.',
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

  const handleDeleteRule = async (id) => {
    try {
      await api.deleteAlertRule(id);
      setRules(rules.filter((r) => r.id !== id));
      addToast({
        title: 'Rule Removed',
        message: 'Trigger rule deleted.',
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

  const handleResolveAlert = async (id) => {
    try {
      await api.resolveAlert(id);
      updateAlertStatus(id, 'resolved', Math.floor(Date.now() / 1000));
      addToast({
        title: 'Alert Resolved',
        message: 'Intrusion status cleared.',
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

  const getSeverityBadge = (severity) => {
    switch (severity) {
      case 'info': return <Badge variant="blue">INFO</Badge>;
      case 'warning': return <Badge variant="orange">WARNING</Badge>;
      case 'critical': return <Badge variant="pink">CRITICAL</Badge>;
      case 'emergency': return <Badge variant="pink" className="pulse-critical">EMERGENCY</Badge>;
      default: return <Badge variant="yellow">ALERT</Badge>;
    }
  };

  // Render rules
  const renderRulesRow = (rule) => (
    <tr key={rule.id}>
      <td style={{ fontWeight: 'bold' }}>{rule.name}</td>
      <td className="font-mono">{rule.metric_type}</td>
      <td className="font-mono">{rule.condition} {rule.threshold}</td>
      <td>{getSeverityBadge(rule.severity)}</td>
      <td>
        <Button
          onClick={() => handleDeleteRule(rule.id)}
          variant="danger"
          size="sm"
          style={{ padding: '6px' }}
        >
          <Trash size={14} />
        </Button>
      </td>
    </tr>
  );

  // Render history
  const renderHistoryRow = (alert) => (
    <tr key={alert.id}>
      <td style={{ fontWeight: 'bold' }}>{alert.hostname || alert.ip_address || 'System'}</td>
      <td>{alert.title}</td>
      <td>{getSeverityBadge(alert.severity)}</td>
      <td>
        <Badge variant={alert.status === 'active' ? 'pink' : alert.status === 'acknowledged' ? 'orange' : 'lime'}>
          {alert.status}
        </Badge>
      </td>
      <td className="font-mono">
        {formatDistanceToNow(new Date(alert.created_at * 1000), { addSuffix: true })}
      </td>
      <td>
        {alert.status === 'active' && (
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
        )}
      </td>
    </tr>
  );

  return (
    <div className="fade-in">
      {/* Navigation tabs */}
      <div 
        style={{ 
          display: 'flex', 
          gap: '12px', 
          borderBottom: 'var(--nb-border-width) solid var(--nb-border)', 
          marginBottom: '24px' 
        }}
      >
        <button
          onClick={() => setActiveTab('history')}
          style={{
            padding: '12px 24px',
            fontFamily: 'var(--nb-font-ui)',
            fontWeight: 'bold',
            fontSize: '14px',
            background: activeTab === 'history' ? 'var(--nb-yellow)' : 'transparent',
            border: 'none',
            borderBottom: activeTab === 'history' ? '4px solid var(--nb-border)' : 'none',
            cursor: 'pointer',
            textTransform: 'uppercase'
          }}
        >
          Alert Incidents History
        </button>
        <button
          onClick={() => setActiveTab('rules')}
          style={{
            padding: '12px 24px',
            fontFamily: 'var(--nb-font-ui)',
            fontWeight: 'bold',
            fontSize: '14px',
            background: activeTab === 'rules' ? 'var(--nb-yellow)' : 'transparent',
            border: 'none',
            borderBottom: activeTab === 'rules' ? '4px solid var(--nb-border)' : 'none',
            cursor: 'pointer',
            textTransform: 'uppercase'
          }}
        >
          Configure Trigger Policies
        </button>
      </div>

      {activeTab === 'history' ? (
        <Table 
          headers={['Client', 'Alert title', 'Severity', 'Status', 'Triggered', 'Actions']} 
          data={alerts} 
          renderRow={renderHistoryRow} 
        />
      ) : (
        <div className="widget-grid-overview">
          {/* Add Trigger policy Form */}
          <div className="col-4">
            <Card title="Add Trigger Rule" subtitle="Configure custom alert threshold">
              <form onSubmit={handleCreateRule} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <Input
                  label="Rule Title"
                  placeholder="e.g. Server Ping Timeout..."
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                />

                <Select
                  label="Target Metric"
                  value={ruleMetric}
                  onChange={(e) => setRuleMetric(e.target.value)}
                  options={[
                    { value: 'latency', label: 'LATENCY RTT (ms)' },
                    { value: 'packet_loss', label: 'PACKET LOSS (%)' },
                    { value: 'bandwidth_rx', label: 'DOWNLOAD TRAFFIC' },
                    { value: 'bandwidth_tx', label: 'UPLOAD TRAFFIC' }
                  ]}
                />

                <div style={{ display: 'flex', gap: '12px' }}>
                  <div style={{ width: '120px' }}>
                    <Select
                      label="Condition"
                      value={ruleCond}
                      onChange={(e) => setRuleCond(e.target.value)}
                      options={[
                        { value: 'gt', label: '>' },
                        { value: 'lt', label: '<' },
                        { value: 'eq', label: '=' }
                      ]}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <Input
                      label="Limit Threshold"
                      placeholder="e.g. 100"
                      value={ruleVal}
                      onChange={(e) => setRuleVal(e.target.value)}
                    />
                  </div>
                </div>

                <Select
                  label="Trigger Severity"
                  value={ruleSev}
                  onChange={(e) => setRuleSev(e.target.value)}
                  options={[
                    { value: 'info', label: 'INFO (BLUE)' },
                    { value: 'warning', label: 'WARNING (ORANGE)' },
                    { value: 'critical', label: 'CRITICAL (PINK)' },
                    { value: 'emergency', label: 'EMERGENCY (FLASHING)' }
                  ]}
                />

                <Button type="submit" variant="primary">
                  <Plus size={16} />
                  <span>ADD POLICY RULE</span>
                </Button>
              </form>
            </Card>
          </div>

          {/* Existing Rules Table */}
          <div className="col-8">
            <Table 
              headers={['Policy Title', 'Metric Type', 'Condition Limits', 'Severity', 'Actions']} 
              data={rules} 
              renderRow={renderRulesRow} 
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default AlertConsole;
