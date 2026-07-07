const ping = require('ping');

const pingDevice = async (ip) => {
  try {
    const res = await ping.promise.probe(ip, {
      timeout: 3, // 3 seconds timeout
      extra: ['-c', '3'] // send 3 packets to estimate packet loss
    });

    // Parse packet loss if present, or infer it from alive status
    let packetLossPct = 100;
    if (res.alive) {
      // standard ping packet loss regex matches: "0% packet loss"
      const match = res.output.match(/(\d+)%\s+packet\s+loss/i);
      packetLossPct = match ? parseInt(match[1], 10) : 0;
    }

    return {
      ip_address: ip,
      alive: res.alive ? 1 : 0,
      latency_ms: res.alive && res.time !== 'unknown' ? parseFloat(res.time) : 0,
      packet_loss_pct: packetLossPct
    };
  } catch (err) {
    console.error(`Error pinging IP ${ip}:`, err.message);
    return {
      ip_address: ip,
      alive: 0,
      latency_ms: 0,
      packet_loss_pct: 100
    };
  }
};

// Batch ping scanner that processes list of IPs with concurrency control
const scanAll = async (ips, concurrencyLimit = 10) => {
  const results = [];
  const pool = [...ips];

  const worker = async () => {
    while (pool.length > 0) {
      const ip = pool.shift();
      if (!ip) break;
      const res = await pingDevice(ip);
      results.push(res);
    }
  };

  // Create active worker threads
  const workers = Array(Math.min(concurrencyLimit, ips.length))
    .fill(null)
    .map(() => worker());

  await Promise.all(workers);
  return results;
};

// Fast single-packet ping sweep to refresh operating system's ARP table
const pingDeviceFast = async (ip) => {
  try {
    const res = await ping.promise.probe(ip, {
      timeout: 1, // 1 second timeout
      extra: ['-c', '1', '-t', '1'] // 1 packet, short TTL
    });
    return { ip_address: ip, alive: res.alive ? 1 : 0 };
  } catch (_) {
    return { ip_address: ip, alive: 0 };
  }
};

const sweepSubnet = async (ips, concurrency = 40) => {
  const pool = [...ips];
  const worker = async () => {
    while (pool.length > 0) {
      const ip = pool.shift();
      if (!ip) break;
      await pingDeviceFast(ip);
    }
  };
  const workers = Array(Math.min(concurrency, ips.length))
    .fill(null)
    .map(() => worker());
  await Promise.all(workers);
};

module.exports = {
  pingDevice,
  scanAll,
  pingDeviceFast,
  sweepSubnet
};
