import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  ShieldAlert, 
  Activity, 
  Network, 
  Laptop, 
  Shield, 
  FlameKindling,
  Lock, 
  Settings 
} from 'lucide-react';

const Sidebar = () => {
  const navItems = [
    { to: '/', label: 'Command Center', icon: <Activity size={20} /> },
    { to: '/topology', label: 'Topology Map', icon: <Network size={20} /> },
    { to: '/devices', label: 'Device Manager', icon: <Laptop size={20} /> },
    { to: '/threats', label: 'Threat Intel', icon: <Shield size={20} /> },
    { to: '/traffic', label: 'Traffic Analysis', icon: <FlameKindling size={20} /> },
    { to: '/access', label: 'Access Control', icon: <Lock size={20} /> },
    { to: '/alerts', label: 'Alert Console', icon: <ShieldAlert size={20} /> }
  ];

  return (
    <aside className="sentinel-sidebar">
      <div className="sentinel-sidebar-logo">
        <div 
          style={{ 
            background: '#FFFFFF', 
            border: '2px solid var(--nb-border)',
            borderRadius: '6px',
            padding: '6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <ShieldAlert size={24} color="var(--nb-border)" />
        </div>
        <span className="sentinel-sidebar-title">SENTINEL</span>
      </div>

      <nav className="sentinel-sidebar-nav">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => 
              `sentinel-nav-link ${isActive ? 'active' : ''}`
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div 
        style={{
          padding: '8px 16px',
          borderTop: 'var(--nb-border-width) solid var(--nb-border)'
        }}
      >
        <NavLink
          to="/settings"
          className={({ isActive }) => 
            `sentinel-nav-link ${isActive ? 'active' : ''}`
          }
          style={{ margin: 0 }}
        >
          <Settings size={20} />
          <span>System Settings</span>
        </NavLink>
      </div>

      <div 
        style={{
          padding: '16px',
          borderTop: 'var(--nb-border-width) solid var(--nb-border)',
          fontSize: '11px',
          fontFamily: 'var(--nb-font-mono)',
          fontWeight: 'bold',
          color: 'var(--nb-text-light)',
          textAlign: 'center',
          background: 'var(--nb-bg)'
        }}
      >
        SENTINEL v1.0.0
      </div>
    </aside>
  );
};

export default Sidebar;
export { Sidebar };
