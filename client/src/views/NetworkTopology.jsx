import React from 'react';
import useSentinelStore from '../store';
import TopologyMap from '../components/widgets/TopologyMap';
import Card from '../components/ui/Card';

const NetworkTopology = ({ onSelectDevice }) => {
  const { devices } = useSentinelStore();

  return (
    <div className="fade-in">
      <Card 
        title="Physical Node Topology Map" 
        subtitle="Visualizing interactive connection paths and live traffic flow streams"
        style={{ padding: '24px' }}
      >
        <div style={{ marginBottom: '16px', display: 'flex', gap: '16px', fontSize: '12px', fontWeight: 'bold', textTransform: 'uppercase' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '12px', height: '12px', background: 'var(--nb-yellow)', border: '2px solid var(--nb-border)', borderRadius: '3px' }} />
            <span>GATEWAY ROUTER</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '12px', height: '12px', background: 'var(--nb-purple)', border: '2px solid var(--nb-border)', borderRadius: '3px' }} />
            <span>CLIENT HARDWARE</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '12px', height: '12px', background: 'var(--nb-cyan)', border: '2px solid var(--nb-border)', borderRadius: '3px' }} />
            <span>ACTIVE METRIC FLOW</span>
          </div>
        </div>

        <TopologyMap devices={devices} onSelectDevice={onSelectDevice} />
      </Card>
    </div>
  );
};

export default NetworkTopology;
