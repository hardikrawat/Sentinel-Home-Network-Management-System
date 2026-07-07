const dbHelper = require('../database/db');

class AlertManager {
  initialize(triggerEngine, websocketRealtime) {
    this.ws = websocketRealtime;

    // Listen for engine triggers
    triggerEngine.on('alert:triggered', (alertEvent) => {
      this.handleAlertTrigger(alertEvent);
    });

    triggerEngine.on('alert:resolved', (data) => {
      this.handleAlertResolve(data.id, data.resolved_at);
    });

    console.log('Alert Manager initialized and connected to trigger stream.');
  }

  handleAlertTrigger(alertEvent) {
    // Log in general events DB
    dbHelper.statements.insertEvent.run(
      'threat_detected', 
      alertEvent.device_id, 
      JSON.stringify({ alert_id: alertEvent.id, title: alertEvent.title, severity: alertEvent.severity }), 
      alertEvent.created_at
    );

    // Push via websocket in real time to connected web clients
    if (this.ws) {
      this.ws.broadcast('alert:triggered', alertEvent);
    }
  }

  handleAlertResolve(alertId, resolvedAt) {
    if (this.ws) {
      this.ws.broadcast('alert:resolved', { id: alertId, resolved_at: resolvedAt });
    }
  }

  acknowledgeAlert(alertId) {
    const now = Math.floor(Date.now() / 1000);
    dbHelper.statements.updateAlertEventStatus.run({
      id: alertId,
      status: 'acknowledged',
      resolved_at: null
    });
    
    if (this.ws) {
      this.ws.broadcast('alert:acknowledged', { id: alertId, acknowledged_at: now });
    }
    console.log(`Alert Acknowledged: ID=${alertId}`);
  }

  resolveAlert(alertId) {
    const now = Math.floor(Date.now() / 1000);
    dbHelper.statements.updateAlertEventStatus.run({
      id: alertId,
      status: 'resolved',
      resolved_at: now
    });

    if (this.ws) {
      this.ws.broadcast('alert:resolved', { id: alertId, resolved_at: now });
    }
    console.log(`Alert Resolved Manually: ID=${alertId}`);
  }
}

const alertManager = new AlertManager();
module.exports = alertManager;
