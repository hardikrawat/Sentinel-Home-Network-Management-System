const express = require('express');
const router = express.Router();

const deviceRoutes = require('./devices');
const metricRoutes = require('./metrics');
const alertRoutes = require('./alerts');
const groupRoutes = require('./groups');
const settingsRoutes = require('./settings');

// Register subroutes
router.use('/devices', deviceRoutes);
router.use('/metrics', metricRoutes);
router.use('/alerts', alertRoutes);
router.use('/groups', groupRoutes);
router.use('/settings', settingsRoutes);
router.use('/system', require('./system'));

module.exports = router;
