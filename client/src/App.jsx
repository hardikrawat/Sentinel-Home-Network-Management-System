import React, { useEffect, useState, useCallback } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import useSentinelStore from './store';
import socketService from './services/socket';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import Toast from './components/layout/Toast';
// F27: Removed unused ShieldAlert import
import Modal from './components/ui/Modal';
import Tabs from './components/ui/Tabs';
import Button from './components/ui/Button';
import Badge from './components/ui/Badge';
import Input, { Select } from './components/ui/Input';
import useDevices from './hooks/useDevices';
import useSocket from './hooks/useSocket';
import api from './services/api';

// Pages
import CommandCenter from './views/CommandCenter';
import NetworkTopology from './views/NetworkTopology';
import DeviceManager from './views/DeviceManager';
import ThreatCenter from './views/ThreatCenter';
import TrafficAnalysis from './views/TrafficAnalysis';
import AccessControl from './views/AccessControl';
import AlertConsole from './views/AlertConsole';
import SettingsPanel from './views/SettingsPanel';

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  
  const { 
    devices, 
    alerts, 
    groups, 
    toasts,
    settings,
    isConnected,
    isScanning,
    isBackendOnline,
    setConnected,
    setScanning,
    pushBandwidthSample,
    updateLatencyInStore,
    addAlert,
    setAlerts,
    setGroups,
    removeToast,
    addToast,
    updateDeviceInStore,
    updateSettings
  } = useSentinelStore();

  const { refetch: refetchDevices } = useDevices();
  const [selectedDeviceId, setSelectedDeviceId] = useState(null);
  const [activeDetailTab, setActiveDetailTab] = useState('overview');
  
  // Device edit form states
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState('unknown');
  const [editGroupId, setEditGroupId] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [blockLoading, setBlockLoading] = useState(false);

  // Fetch initial group / alerts / settings tables
  useEffect(() => {
    const bootstrap = async () => {
      try {
        // First check backend status
        const statusRes = await api.getSystemStatus().catch(() => ({ online: false }));
        if (statusRes.success !== undefined && !statusRes.online) {
          useSentinelStore.getState().setBackendOnline(false);
          // Don't halt completely, just allow UI to load settings
        } else {
          useSentinelStore.getState().setBackendOnline(true);
        }

        const [grpsRes, alrtsRes, settingsRes] = await Promise.all([
          api.getGroups().catch(() => ({ data: [] })),
          api.getAlerts().catch(() => ({ data: [] })),
          api.getSettings().catch(() => ({ success: false, data: null }))
        ]);
        
        setGroups(grpsRes.data || []);
        setAlerts(alrtsRes.data || []);

        // Sync settings from backend database
        if (settingsRes.success && settingsRes.data) {
          const backendSettings = settingsRes.data;
          updateSettings({
            muteToasts: backendSettings.mute_toasts === 'true',
            enableSoundAlerts: backendSettings.enable_sound_alerts === 'true',
            subnetRange: backendSettings.subnet_range || '192.168.1.0/24',
            ispRxLimit: parseInt(backendSettings.isp_rx_limit || '100', 10),
            ispTxLimit: parseInt(backendSettings.isp_tx_limit || '100', 10),
            alertCooldown: parseInt(backendSettings.alert_cooldown || '300', 10)
          });
        }
      } catch (err) {
        console.error('Failed to load boot references:', err.message);
      }
    };
    bootstrap();

    // Start WebSocket Connection
    socketService.connect(
      () => setConnected(true),
      () => setConnected(false)
    );

    return () => socketService.disconnect();
  }, []);

  // Listen to WebSocket Streams
  useSocket('metrics:bandwidth', (bandwidth) => {
    pushBandwidthSample(bandwidth);
  });

  useSocket('metrics:latency', (metric) => {
    updateLatencyInStore(metric);
  });

  useSocket('scan:started', () => {
    setScanning(true);
    if (!settings?.muteToasts) {
      addToast({
        title: 'Scan Initiated',
        message: 'Active network sweep triggered.',
        severity: 'info'
      });
    }
  });

  useSocket('scan:complete', (data) => {
    setScanning(false);
    refetchDevices();
    if (!settings?.muteToasts) {
      addToast({
        title: 'Scan Finished',
        message: `Completed! Found ${data.devices_found} devices.`,
        severity: 'success'
      });
    }
  });

  useSocket('alert:triggered', (alertEvent) => {
    addAlert(alertEvent);
    if (!settings?.muteToasts) {
      addToast({
        title: alertEvent.title,
        message: alertEvent.message,
        severity: alertEvent.severity
      });
    }
  });

  // Get active page title
  const getPageTitle = () => {
    switch (location.pathname) {
      case '/': return 'Command Center';
      case '/topology': return 'Topology Map';
      case '/devices': return 'Device Manager';
      case '/threats': return 'Threat Intel';
      case '/traffic': return 'Traffic Analysis';
      case '/access': return 'Access Control';
      case '/alerts': return 'Alert Console';
      case '/settings': return 'System Settings';
      default: return 'SENTINEL';
    }
  };

  const selectedDevice = devices.find(d => d.id === selectedDeviceId);

  const openDeviceModal = (id) => {
    setSelectedDeviceId(id);
    const dev = devices.find(d => d.id === id);
    if (dev) {
      setEditName(dev.custom_name || '');
      setEditType(dev.device_type || 'unknown');
      setEditGroupId(dev.group_id || '');
      setEditNotes(dev.notes || '');
    }
    setActiveDetailTab('overview');
  };

  const handleUpdateDevice = async (e) => {
    e.preventDefault();
    try {
      const res = await api.updateDevice(selectedDeviceId, {
        custom_name: editName,
        device_type: editType,
        group_id: editGroupId || null,
        notes: editNotes
      });
      updateDeviceInStore(res.data);
      addToast({
        title: 'Device Updated',
        message: 'Properties saved successfully.',
        severity: 'success'
      });
      setSelectedDeviceId(null);
    } catch (err) {
      addToast({
        title: 'Error',
        message: err.message,
        severity: 'critical'
      });
    }
  };

  const handleScanPorts = async () => {
    if (!selectedDeviceId) return;
    try {
      addToast({
        title: 'Scan Started',
        message: 'TCP port scan initiated in background. Results will update automatically.',
        severity: 'info'
      });
      // F06: Fire and forget — results will come via device:updated socket event
      api.scanDevicePorts(selectedDeviceId).catch((err) => {
        addToast({
          title: 'Scan Error',
          message: err.message,
          severity: 'critical'
        });
      });
    } catch (err) {
      addToast({
        title: 'Error',
        message: err.message,
        severity: 'critical'
      });
    }
  };

  const handleToggleBlock = async () => {
    if (!selectedDeviceId || blockLoading) return;
    setBlockLoading(true);
    try {
      // F08: Fix block response — use res.data.is_blocked if available, fall back to toggling
      const res = await api.toggleBlockDevice(selectedDeviceId);
      const newBlockedState = res.is_blocked !== undefined ? res.is_blocked : !selectedDevice.is_blocked;
      const updated = { ...selectedDevice, is_blocked: newBlockedState };
      updateDeviceInStore(updated);
      addToast({
        title: newBlockedState ? 'Network Isolated' : 'Network Restored',
        message: newBlockedState
          ? 'ARP isolation active — device is cut off from the network.'
          : 'ARP tables restored — device connectivity re-established.',
        severity: newBlockedState ? 'warning' : 'success'
      });
      setSelectedDeviceId(null);
    } catch (err) {
      addToast({
        title: 'Isolation Error',
        message: err.message,
        severity: 'critical'
      });
    } finally {
      setBlockLoading(false);
    }
  };

  return (
    <div className="sentinel-shell">
      <Sidebar />
      
      <div className="sentinel-main">
        {!isBackendOnline && (
          <div style={{
            background: 'var(--nb-red)',
            color: '#fff',
            padding: '12px 24px',
            fontWeight: '900',
            textAlign: 'center',
            fontSize: '14px',
            borderBottom: '2px solid var(--nb-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px'
          }}>
            <span>⚠️ BACKEND IS OFFLINE — SYSTEM POWER DOWN ⚠️</span>
          </div>
        )}
        <Header 
          title={getPageTitle()} 
          isConnected={isConnected} 
          isScanning={isScanning} 
        />
        
        <main className="sentinel-content">
          <Routes>
            <Route path="/" element={<CommandCenter onSelectDevice={openDeviceModal} />} />
            <Route path="/topology" element={<NetworkTopology onSelectDevice={openDeviceModal} />} />
            <Route path="/devices" element={<DeviceManager onSelectDevice={openDeviceModal} />} />
            <Route path="/threats" element={<ThreatCenter />} />
            <Route path="/traffic" element={<TrafficAnalysis />} />
            <Route path="/access" element={<AccessControl />} />
            <Route path="/alerts" element={<AlertConsole />} />
            <Route path="/settings" element={<SettingsPanel />} />
            {/* F13: Catch-all 404 route */}
            <Route path="*" element={
              <div style={{ padding: '64px', textAlign: 'center' }}>
                <h2 style={{ fontWeight: '900', fontSize: '48px', marginBottom: '12px' }}>404</h2>
                <p style={{ fontWeight: '700', fontSize: '16px', textTransform: 'uppercase', marginBottom: '24px' }}>Page Not Found</p>
                <Button onClick={() => navigate('/')} variant="primary">RETURN TO DASHBOARD</Button>
              </div>
            } />
          </Routes>
        </main>
      </div>

      {/* Floating Toast Notification Containers */}
      <div 
        style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          zIndex: 2000,
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          pointerEvents: 'none'
        }}
      >
        {toasts.map((t) => (
          <Toast
            key={t.id}
            id={t.id}
            title={t.title}
            message={t.message}
            severity={t.severity}
            onClose={removeToast}
          />
        ))}
      </div>

      {/* Device Details Modal */}
      {selectedDevice && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedDeviceId(null)}
          title={`INSPECT: ${selectedDevice.custom_name || selectedDevice.hostname}`}
        >
          <Tabs
            activeTab={activeDetailTab}
            onChange={setActiveDetailTab}
            tabs={[
              { id: 'overview', label: 'Overview' },
              { id: 'ports', label: 'Open Ports' },
              { id: 'notes', label: 'Admin Notes' }
            ]}
          />

          {activeDetailTab === 'overview' && (
            <form onSubmit={handleUpdateDevice} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <Input
                label="Custom Label Name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Give device a friendly name..."
              />

              <div style={{ display: 'flex', gap: '16px' }}>
                <div style={{ flex: 1 }}>
                  <Select
                    label="Hardware Classification"
                    value={editType}
                    onChange={(e) => setEditType(e.target.value)}
                    options={[
                      { value: 'unknown', label: 'UNKNOWN' },
                      { value: 'router', label: 'ROUTERS' },
                      { value: 'phone', label: 'PHONES' },
                      { value: 'tablet', label: 'TABLETS' },
                      { value: 'laptop', label: 'LAPTOPS' },
                      { value: 'smart_tv', label: 'SMART TVs' },
                      { value: 'iot_sensor', label: 'IoT HARDWARE' }
                    ]}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <Select
                    label="Assign Group"
                    value={editGroupId}
                    onChange={(e) => setEditGroupId(e.target.value)}
                    options={[
                      { value: '', label: 'NO GROUP' },
                      ...groups.map(g => ({ value: g.id, label: g.name }))
                    ]}
                  />
                </div>
              </div>

              <div style={{ border: '2px solid var(--nb-border)', padding: '12px', borderRadius: '8px', background: 'var(--nb-bg)', fontSize: '12px', fontFamily: 'var(--nb-font-mono)', fontWeight: 'bold' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span>IP ADDRESS:</span>
                  <span>{selectedDevice.ip_address}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span>MAC ADDRESS:</span>
                  <span>{selectedDevice.mac_address}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>MANUFACTURER:</span>
                  <span>{selectedDevice.vendor}</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '8px' }}>
                <Button 
                  type="button" 
                  onClick={handleToggleBlock} 
                  variant={selectedDevice.is_blocked ? "success" : "danger"}
                  disabled={blockLoading}
                  style={blockLoading ? { opacity: 0.7, cursor: 'wait' } : {}}
                >
                  {blockLoading ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                      <span className="spinner" style={{
                        display: 'inline-block', width: '14px', height: '14px',
                        border: '2px solid rgba(255,255,255,0.3)',
                        borderTopColor: '#fff',
                        borderRadius: '50%',
                        animation: 'spin 0.6s linear infinite'
                      }} />
                      {selectedDevice.is_blocked ? 'RESTORING...' : 'ISOLATING...'}
                    </span>
                  ) : (
                    selectedDevice.is_blocked ? "UNBLOCK ACCESS" : "BLOCK NETWORK ACCESS"
                  )}
                </Button>
                <Button onClick={() => setSelectedDeviceId(null)} variant="ghost" style={{ border: '2px solid var(--nb-border)' }}>
                  CANCEL
                </Button>
                <Button type="submit" variant="success">
                  SAVE PROPERTIES
                </Button>
              </div>
            </form>
          )}

          {activeDetailTab === 'ports' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '13px', fontWeight: '800' }}>DISCOVERED TCP PORTS</span>
                <Button 
                  onClick={handleScanPorts} 
                  variant="primary" 
                  size="sm"
                  disabled={!selectedDevice.is_online}
                >
                  TRIGGER PORT SCAN
                </Button>
              </div>

              <div style={{ border: '2px solid var(--nb-border)', borderRadius: '8px', overflow: 'hidden' }}>
                <table className="nb-table">
                  <thead>
                    <tr>
                      <th>PORT</th>
                      <th>SERVICE</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedDevice.metadata?.open_ports || []).map((port) => (
                      <tr key={port.port}>
                        <td className="font-mono" style={{ fontWeight: 'bold' }}>{port.port}</td>
                        <td>{port.service}</td>
                        <td>
                          <Badge variant="lime">OPEN</Badge>
                        </td>
                      </tr>
                    ))}
                    {(selectedDevice.metadata?.open_ports || []).length === 0 && (
                      <tr>
                        <td colSpan="3" style={{ textAlign: 'center', padding: '16px', color: 'var(--nb-text-light)', fontWeight: 'bold' }}>
                          NO OPEN PORTS DISCOVERED
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeDetailTab === 'notes' && (
            <form onSubmit={handleUpdateDevice} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: '800', textTransform: 'uppercase' }}>Administrator Notes</label>
                <textarea
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Record properties, configuration context, or notes for this asset..."
                  rows={4}
                  className="nb-input"
                  style={{ resize: 'none' }}
                />
              </div>
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <Button type="submit" variant="success">
                  SAVE NOTES
                </Button>
              </div>
            </form>
          )}
        </Modal>
      )}

    </div>
  );
}

export default App;
