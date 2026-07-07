const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const dbHelper = require('../database/db');

// GET /api/groups - List all device groups
router.get('/', (req, res) => {
  try {
    const groups = dbHelper.statements.getGroups.all();
    res.json({ success: true, data: groups });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/groups/:id - Get group details
router.get('/:id', (req, res) => {
  try {
    const group = dbHelper.statements.getGroupById.get(req.params.id);
    if (!group) {
      return res.status(404).json({ success: false, error: 'Group not found' });
    }
    res.json({ success: true, data: group });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/groups - Create a device group
router.post('/', (req, res) => {
  try {
    const { name, color, icon, bandwidth_limit } = req.body;
    
    const newGroup = {
      id: `group_${uuidv4().substring(0, 8)}`,
      name,
      color: color || '#FFE600', // Default yellow
      icon: icon || 'device',
      bandwidth_limit: bandwidth_limit ? parseFloat(bandwidth_limit) : null,
      created_at: Math.floor(Date.now() / 1000)
    };

    dbHelper.statements.insertGroup.run(newGroup);
    res.json({ success: true, data: newGroup });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/groups/:id - Update group properties
router.put('/:id', (req, res) => {
  try {
    const { name, color, icon, bandwidth_limit } = req.body;

    const group = dbHelper.statements.getGroupById.get(req.params.id);
    if (!group) {
      return res.status(404).json({ success: false, error: 'Group not found' });
    }

    const updates = {
      id: req.params.id,
      name: name !== undefined ? name : group.name,
      color: color !== undefined ? color : group.color,
      icon: icon !== undefined ? icon : group.icon,
      bandwidth_limit: bandwidth_limit !== undefined ? (bandwidth_limit ? parseFloat(bandwidth_limit) : null) : group.bandwidth_limit
    };

    dbHelper.statements.updateGroup.run(updates);
    res.json({ success: true, data: updates });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/groups/:id - Delete group
router.delete('/:id', (req, res) => {
  try {
    const group = dbHelper.statements.getGroupById.get(req.params.id);
    if (!group) {
      return res.status(404).json({ success: false, error: 'Group not found' });
    }

    dbHelper.statements.deleteGroup.run(req.params.id);
    
    // Clear group associations from devices
    dbHelper.db.prepare('UPDATE devices SET group_id = NULL WHERE group_id = ?').run(req.params.id);

    res.json({ success: true, message: 'Group deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
