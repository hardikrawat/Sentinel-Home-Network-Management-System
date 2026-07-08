const express = require('express');
const router = express.Router();
const systemState = require('../systemState');

router.get('/status', (req, res) => {
  res.json({ success: true, online: systemState.isOnline });
});

router.post('/shutdown', (req, res) => {
  if (!systemState.isOnline) {
    return res.json({ success: true, message: 'Already offline' });
  }
  if (systemState.stopBackend) {
    systemState.stopBackend();
    systemState.isOnline = false;
    res.json({ success: true, message: 'Backend shutdown successfully' });
  } else {
    res.status(500).json({ success: false, error: 'Stop function not available' });
  }
});

router.post('/start', (req, res) => {
  if (systemState.isOnline) {
    return res.json({ success: true, message: 'Already online' });
  }
  if (systemState.startBackend) {
    systemState.startBackend();
    systemState.isOnline = true;
    res.json({ success: true, message: 'Backend started successfully' });
  } else {
    res.status(500).json({ success: false, error: 'Start function not available' });
  }
});

module.exports = router;
