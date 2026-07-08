import React, { useState } from 'react';
import api from '../services/api';
import useSentinelStore from '../store';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import { Save, BellOff, Volume2, Shield, Settings2, RefreshCw, Power } from 'lucide-react';

const SettingsPanel = () => {
  const { settings, updateSettings, addToast, isBackendOnline, setBackendOnline } = useSentinelStore();

  // Local state initialized from store settings
  const [muteToasts, setMuteToasts] = useState(settings?.muteToasts || false);
  const [enableSound, setEnableSound] = useState(settings?.enableSoundAlerts || false);
  const [subnet, setSubnet] = useState(settings?.subnetRange || '192.168.1.0/24');
  const [rxLimit, setRxLimit] = useState(settings?.ispRxLimit || 100);
  const [txLimit, setTxLimit] = useState(settings?.ispTxLimit || 100);
  const [cooldown, setCooldown] = useState(settings?.alertCooldown || 300);
  const [resetLoading, setResetLoading] = useState(false);
  const [powerLoading, setPowerLoading] = useState(false);

  const handlePowerToggle = async () => {
    setPowerLoading(true);
    try {
      if (isBackendOnline) {
        await api.systemShutdown();
        setBackendOnline(false);
        addToast({
          title: 'Backend Shutdown',
          message: 'Backend services have been stopped.',
          severity: 'warning'
        });
      } else {
        await api.systemStart();
        setBackendOnline(true);
        addToast({
          title: 'Backend Started',
          message: 'Backend services are now running.',
          severity: 'success'
        });
      }
    } catch (err) {
      addToast({
        title: 'Power Action Failed',
        message: err.message,
        severity: 'critical'
      });
    } finally {
      setPowerLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      // 1. Save to backend database
      await api.updateSettings({
        mute_toasts: muteToasts,
        enable_sound_alerts: enableSound,
        subnet_range: subnet,
        isp_rx_limit: parseInt(rxLimit, 10),
        isp_tx_limit: parseInt(txLimit, 10),
        alert_cooldown: parseInt(cooldown, 10)
      });

      // 2. Save locally in store / localStorage
      updateSettings({
        muteToasts,
        enableSoundAlerts: enableSound,
        subnetRange: subnet,
        ispRxLimit: parseInt(rxLimit, 10),
        ispTxLimit: parseInt(txLimit, 10),
        alertCooldown: parseInt(cooldown, 10),
      });

      addToast({
        title: 'Settings Saved',
        message: 'Configuration successfully synchronized.',
        severity: 'success'
      });
    } catch (err) {
      addToast({
        title: 'Error Saving Settings',
        message: err.message,
        severity: 'critical'
      });
    }
  };

  const handleReset = async () => {
    const confirmReset = window.confirm("Are you absolutely sure you want to perform a factory reset? All devices, events, alerts, and metrics logs will be permanently deleted.");
    if (!confirmReset) return;
    
    setResetLoading(true);
    try {
      await api.resetDatabase();
      
      addToast({
        title: 'Factory Reset Complete',
        message: 'System database successfully cleared and re-initialized.',
        severity: 'success'
      });
      
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err) {
      addToast({
        title: 'Reset Failed',
        message: err.message,
        severity: 'critical'
      });
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="fade-in" style={{ paddingBottom: '32px' }}>
      <form onSubmit={handleSave}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', marginBottom: '24px' }}>
          
          {/* Section 1: UI & Popups */}
          <Card 
            title="UI & NOTIFICATION POLICIES" 
            accentColor="var(--nb-yellow)"
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between',
                  padding: '12px',
                  background: 'var(--nb-bg)',
                  border: '2px solid var(--nb-border)',
                  borderRadius: '8px'
                }}
              >
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <BellOff size={20} color="var(--nb-border)" />
                  <div>
                    <div style={{ fontWeight: '800', fontSize: '13px' }}>MUTE REALTIME TOASTS</div>
                    <div style={{ fontSize: '11px', color: 'var(--nb-text-light)' }}>Disable temporary floating window popups</div>
                  </div>
                </div>
                <input 
                  type="checkbox" 
                  checked={muteToasts}
                  onChange={(e) => setMuteToasts(e.target.checked)}
                  style={{
                    width: '20px',
                    height: '20px',
                    cursor: 'pointer',
                    accentColor: 'var(--nb-border)'
                  }}
                />
              </div>

              <div 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between',
                  padding: '12px',
                  background: 'var(--nb-bg)',
                  border: '2px solid var(--nb-border)',
                  borderRadius: '8px'
                }}
              >
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <Volume2 size={20} color="var(--nb-border)" />
                  <div>
                    <div style={{ fontWeight: '800', fontSize: '13px' }}>SOUND AUDIBLE NOTIFICATION</div>
                    <div style={{ fontSize: '11px', color: 'var(--nb-text-light)' }}>Play chime alerts on security breach incidents</div>
                  </div>
                </div>
                <input 
                  type="checkbox" 
                  checked={enableSound}
                  onChange={(e) => setEnableSound(e.target.checked)}
                  style={{
                    width: '20px',
                    height: '20px',
                    cursor: 'pointer',
                    accentColor: 'var(--nb-border)'
                  }}
                />
              </div>
            </div>
          </Card>

          {/* Section 2: Subnet Range Discovery */}
          <Card 
            title="NETWORK DISCOVERY TARGET" 
            accentColor="var(--nb-pink)"
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <Input 
                label="SCAN SUBNET RANGE" 
                value={subnet}
                onChange={(e) => setSubnet(e.target.value)}
                placeholder="e.g. 192.168.1.0/24"
              />
              <div style={{ fontSize: '11px', fontFamily: 'var(--nb-font-mono)', color: 'var(--nb-text-light)' }}>
                * Target CIDR IP ranges scanned during full network discovery routines.
              </div>
            </div>
          </Card>

          {/* Section 3: ISP Profiles */}
          <Card 
            title="ISP SPEED PROFILES" 
            accentColor="var(--nb-cyan)"
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', gap: '12px' }}>
                <div style={{ flex: 1 }}>
                  <Input 
                    type="number"
                    label="DOWNLOAD LIMIT (Mbps)" 
                    value={rxLimit}
                    onChange={(e) => setRxLimit(e.target.value)}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <Input 
                    type="number"
                    label="UPLOAD LIMIT (Mbps)" 
                    value={txLimit}
                    onChange={(e) => setTxLimit(e.target.value)}
                  />
                </div>
              </div>
              <div style={{ fontSize: '11px', fontFamily: 'var(--nb-font-mono)', color: 'var(--nb-text-light)' }}>
                * Used as maximum thresholds in global bandwidth utilization metrics speedometer.
              </div>
            </div>
          </Card>

          {/* Section 4: Trigger Alerts Settings */}
          <Card 
            title="INCIDENT THREAT ENGINE" 
            accentColor="var(--nb-purple)"
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <Input 
                type="number"
                label="RULE BREACH COOLDOWN (SECONDS)" 
                value={cooldown}
                onChange={(e) => setCooldown(e.target.value)}
              />
              <div style={{ fontSize: '11px', fontFamily: 'var(--nb-font-mono)', color: 'var(--nb-text-light)' }}>
                * Duration in seconds before triggers can fire alert rules consecutively.
              </div>
            </div>
          </Card>

          {/* Section 5: Application Reset */}
          <Card 
            title="FACTORY RESET SYSTEM" 
            accentColor="var(--nb-pink)"
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--nb-pink)' }}>
                ⚠️ WARNING: DESTRUCTIVE ACTION
              </div>
              <div style={{ fontSize: '11px', lineHeight: '1.4' }}>
                Permanently wipes all discovered network devices, latency/bandwidth history, alert consoles, and groups.
              </div>
              <Button 
                type="button" 
                variant="danger" 
                onClick={handleReset}
                disabled={resetLoading}
              >
                {resetLoading ? 'RESETTING...' : 'RESET DATABASE'}
              </Button>
            </div>
          </Card>

          {/* Section 6: Backend Power Control */}
          <Card 
            title="BACKEND SYSTEM POWER" 
            accentColor={isBackendOnline ? 'var(--nb-green)' : 'var(--nb-red)'}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ fontSize: '13px', fontWeight: 'bold', color: isBackendOnline ? 'var(--nb-green)' : 'var(--nb-red)' }}>
                STATUS: {isBackendOnline ? 'ONLINE' : 'OFFLINE'}
              </div>
              <div style={{ fontSize: '11px', lineHeight: '1.4' }}>
                {isBackendOnline 
                  ? "Stop all backend engines including Discovery, WebSockets, and Alert Managers. The UI will remain active but won't receive updates."
                  : "Start backend engines to resume network scanning, metric collection, and alerting."}
              </div>
              <Button 
                type="button" 
                variant={isBackendOnline ? 'danger' : 'success'} 
                onClick={handlePowerToggle}
                disabled={powerLoading}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
              >
                <Power size={16} />
                {powerLoading ? 'PROCESSING...' : isBackendOnline ? 'SHUTDOWN BACKEND' : 'START BACKEND'}
              </Button>
            </div>
          </Card>

        </div>

        {/* Action Row */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
          <Button type="submit" variant="success" size="lg">
            <Save size={18} />
            <span>SAVE CONFIGURATION</span>
          </Button>
        </div>
      </form>
    </div>
  );
};

export default SettingsPanel;
