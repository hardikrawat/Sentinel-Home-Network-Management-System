import React, { useEffect, useState } from 'react';
import useSentinelStore from '../store';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Table from '../components/ui/Table';
import Input from '../components/ui/Input';
import api from '../services/api';
import { Lock, Plus, Trash } from 'lucide-react';

const AccessControl = () => {
  const { groups, setGroups, addToast } = useSentinelStore();
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupColor, setNewGroupColor] = useState('#FFE600');

  const fetchGroups = async () => {
    try {
      const res = await api.getGroups();
      setGroups(res.data);
    } catch (err) {
      console.error('Failed to load device groups:', err.message);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, []);

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;

    try {
      const res = await api.createGroup({
        name: newGroupName,
        color: newGroupColor,
        icon: 'device',
        bandwidth_limit: null
      });

      setGroups([...groups, res.data]);
      setNewGroupName('');
      addToast({
        title: 'Group Created',
        message: `Group "${newGroupName}" added successfully.`,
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

  const handleDeleteGroup = async (id, name) => {
    try {
      await api.deleteGroup(id);
      setGroups(groups.filter((g) => g.id !== id));
      addToast({
        title: 'Group Deleted',
        message: `Group "${name}" removed.`,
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

  const headers = ['Group Name', 'Color Tag', 'Access Policy', 'Actions'];

  const renderRow = (group) => (
    <tr key={group.id}>
      <td style={{ fontWeight: 'bold' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span 
            style={{ 
              width: '12px', 
              height: '12px', 
              background: group.color, 
              border: '2px solid var(--nb-border)',
              borderRadius: '50%',
              display: 'inline-block' 
            }} 
          />
          <span>{group.name}</span>
        </div>
      </td>
      <td>
        <Badge style={{ background: group.color, color: 'var(--nb-border)' }}>
          {group.color}
        </Badge>
      </td>
      <td>
        <Badge variant={group.bandwidth_limit ? 'orange' : 'lime'}>
          {group.bandwidth_limit ? `THROTTLE ${group.bandwidth_limit} Mbps` : 'UNLIMITED ACCESS'}
        </Badge>
      </td>
      <td>
        <Button
          onClick={() => handleDeleteGroup(group.id, group.name)}
          variant="danger"
          size="sm"
          style={{ padding: '6px' }}
        >
          <Trash size={14} />
        </Button>
      </td>
    </tr>
  );

  return (
    <div className="fade-in">
      <div className="widget-grid-overview">
        {/* Create Device Group Form */}
        <div className="col-4">
          <Card title="Add Device Group" subtitle="Segment devices on LAN subnet">
            <form onSubmit={handleCreateGroup} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <Input
                label="Group Name"
                placeholder="e.g. Smart IoT, Guest WiFi, Kids..."
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
              />

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: '800', textTransform: 'uppercase' }}>Accent Color</label>
                <div style={{ display: 'flex', gap: '10px' }}>
                  {['#FFE600', '#FF6B9D', '#4DEEEA', '#74EE15', '#B388FF', '#FF9F1C'].map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setNewGroupColor(color)}
                      style={{
                        width: '28px',
                        height: '28px',
                        background: color,
                        border: newGroupColor === color ? '3px solid var(--nb-border)' : '1px solid var(--nb-border)',
                        borderRadius: '50%',
                        cursor: 'pointer',
                        transform: newGroupColor === color ? 'scale(1.15)' : 'none',
                        transition: 'transform 0.1s ease'
                      }}
                    />
                  ))}
                </div>
              </div>

              <Button type="submit" variant="primary">
                <Plus size={16} />
                <span>CREATE GROUP</span>
              </Button>
            </form>
          </Card>
        </div>

        {/* Existing Groups Directory */}
        <div className="col-8">
          <Card title="Device Groups Directory" subtitle="Configured access bands rules">
            <Table headers={headers} data={groups} renderRow={renderRow} />
          </Card>
        </div>
      </div>
    </div>
  );
};

export default AccessControl;
export { AccessControl };
