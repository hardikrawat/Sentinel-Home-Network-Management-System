const si = require('systeminformation');

let lastStats = null;
let lastTimestamp = Date.now();

const getNetworkBandwidth = async () => {
  try {
    const stats = await si.networkStats();
    const now = Date.now();
    const deltaSec = (now - lastTimestamp) / 1000;
    lastTimestamp = now;

    if (!stats || stats.length === 0) {
      return { interfaces: [], total: { rx_sec: 0, tx_sec: 0 } };
    }

    const interfaces = [];
    let totalRxBytesSec = 0;
    let totalTxBytesSec = 0;

    for (const iface of stats) {
      // Find matching item in lastStats to calculate differential throughput
      let rxSec = 0;
      let txSec = 0;

      if (lastStats && deltaSec > 0) {
        const lastIface = lastStats.find((l) => l.iface === iface.iface);
        if (lastIface) {
          // stats values can wrap or reset, handle wraps gracefully
          const rxDiff = iface.rx_bytes - lastIface.rx_bytes;
          const txDiff = iface.tx_bytes - lastIface.tx_bytes;
          
          rxSec = rxDiff >= 0 ? rxDiff / deltaSec : 0;
          txSec = txDiff >= 0 ? txDiff / deltaSec : 0;
        }
      }

      // Filter out loopback or zero-activity virtual interfaces from total count
      const isLoopback = iface.iface.toLowerCase().includes('lo') || iface.iface.toLowerCase().includes('gif') || iface.iface.toLowerCase().includes('stf');
      
      if (!isLoopback && iface.operstate === 'up') {
        totalRxBytesSec += rxSec;
        totalTxBytesSec += txSec;
      }

      interfaces.push({
        name: iface.iface,
        rx_sec: rxSec,
        tx_sec: txSec,
        operstate: iface.operstate
      });
    }

    lastStats = stats;

    return {
      interfaces,
      total: {
        rx_sec: totalRxBytesSec,
        tx_sec: totalTxBytesSec
      },
      timestamp: Math.floor(now / 1000)
    };
  } catch (err) {
    console.error('Error fetching network statistics:', err.message);
    return { interfaces: [], total: { rx_sec: 0, tx_sec: 0 } };
  }
};

module.exports = {
  getNetworkBandwidth
};
