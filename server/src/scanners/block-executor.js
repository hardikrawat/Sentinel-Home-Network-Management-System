const { exec, spawn, execFile } = require('child_process');
const path = require('path');

/**
 * Network Isolation Engine
 * 
 * Uses ARP Cache Poisoning (the same technique used by enterprise NAC systems
 * like Cisco ISE, FortiNAC, and PacketFence) to isolate a device from the network.
 * 
 * How it works:
 *   - Sends spoofed ARP replies to the TARGET device claiming WE are the gateway.
 *   - Sends spoofed ARP replies to the GATEWAY claiming WE are the target.
 *   - Since we don't forward packets, the target is completely cut off.
 *   - On unblock, sends corrective ARP replies to restore real MAC mappings.
 * 
 * Why pfctl/iptables DON'T work for this:
 *   pfctl and iptables filter traffic on the LOCAL machine's interfaces only.
 *   They cannot prevent another device on the same LAN from reaching the router,
 *   because that traffic never touches our machine. ARP poisoning redirects the
 *   traffic THROUGH us, then drops it — actually isolating the device.
 */

// Track active isolation processes by device ID
const activeIsolators = new Map();

/**
 * Get the primary network interface name.
 */
function getInterface() {
  return new Promise((resolve) => {
    // B02: execFile prevents shell injection — args passed as array
    execFile('route', ['-n', 'get', 'default'], (err, stdout) => {
      if (err || !stdout) return resolve('en0');
      const match = stdout.match(/interface:\s*(\S+)/);
      resolve(match ? match[1] : 'en0');
    });
  });
}

/**
 * Get our machine's MAC address for a given interface.
 */
function getOurMac(iface) {
  return new Promise((resolve) => {
    // B02: Validate iface is safe alphanumeric before passing to execFile
    if (!/^[a-zA-Z0-9]+$/.test(iface)) {
      console.error('[ISOLATOR] Invalid interface name:', iface);
      return resolve(null);
    }
    execFile('ifconfig', [iface], (err, stdout) => {
      if (err || !stdout) return resolve(null);
      const match = stdout.match(/ether\s+([0-9a-f:]+)/i);
      resolve(match ? match[1] : null);
    });
  });
}

/**
 * Get the default gateway IP.
 */
function getGatewayIp() {
  return new Promise((resolve) => {
    // B02: execFile prevents shell injection
    execFile('route', ['-n', 'get', 'default'], (err, stdout) => {
      if (err || !stdout) return resolve('192.168.1.1');
      const match = stdout.match(/gateway:\s*(\S+)/);
      resolve(match ? match[1] : '192.168.1.1');
    });
  });
}

/**
 * Get the gateway's MAC address from the ARP table.
 */
function getGatewayMac(gatewayIp) {
  return new Promise((resolve) => {
    // B02: Validate IP format to prevent injection. Use execFile + grep result in JS
    if (!/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(gatewayIp)) {
      console.error('[ISOLATOR] Invalid gateway IP format:', gatewayIp);
      return resolve(null);
    }
    execFile('arp', ['-a'], (err, stdout) => {
      if (err || !stdout) return resolve(null);
      // Safely search result string in JS — no shell interpolation
      const lines = stdout.split('\n');
      const line = lines.find(l => l.includes(`(${gatewayIp})`));
      if (!line) return resolve(null);
      const match = line.match(/at\s+([0-9a-f:]+)/i);
      if (match) {
        // Normalize MAC: pad single-digit octets
        const normalized = match[1].split(':').map(o => o.padStart(2, '0')).join(':');
        resolve(normalized);
      } else {
        resolve(null);
      }
    });
  });
}

/**
 * Start ARP isolation for a device.
 * Spawns the Python3 ARP spoofing script as a persistent background process.
 */
async function startIsolation(deviceId, targetIp, targetMac) {
  // If already isolating this device, skip
  if (activeIsolators.has(deviceId)) {
    console.log(`[ISOLATOR] Device ${targetIp} is already being isolated.`);
    return true;
  }

  const iface = await getInterface();
  const ourMac = await getOurMac(iface);
  const gwIp = await getGatewayIp();
  const gwMac = await getGatewayMac(gwIp);

  if (!ourMac || !gwMac) {
    console.error(`[ISOLATOR] Cannot resolve network topology. ourMAC=${ourMac}, gwMAC=${gwMac}`);
    return false;
  }

  // Normalize target MAC (pad single-digit octets)
  const normalizedTargetMac = targetMac.split(':').map(o => o.padStart(2, '0')).join(':');

  const scriptPath = path.join(__dirname, '../../scripts/arp_isolate.py');

  console.log(`[ISOLATOR] LAUNCHING ARP ISOLATION:`);
  console.log(`  Interface:   ${iface}`);
  console.log(`  Gateway:     ${gwIp} (${gwMac})`);
  console.log(`  Target:      ${targetIp} (${normalizedTargetMac})`);
  console.log(`  Our MAC:     ${ourMac}`);

  const child = spawn('python3', [scriptPath, iface, gwIp, gwMac, targetIp, normalizedTargetMac, ourMac], {
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: false
  });

  child.stdout.on('data', (data) => {
    console.log(`[ISOLATOR] ${data.toString().trim()}`);
  });

  child.stderr.on('data', (data) => {
    console.error(`[ISOLATOR ERROR] ${data.toString().trim()}`);
  });

  child.on('error', (err) => {
    console.error(`[ISOLATOR] Failed to spawn isolation process:`, err.message);
    activeIsolators.delete(deviceId);
  });

  child.on('exit', (code) => {
    console.log(`[ISOLATOR] Isolation process for ${targetIp} exited with code ${code}`);
    activeIsolators.delete(deviceId);
  });

  activeIsolators.set(deviceId, { process: child, ip: targetIp, mac: normalizedTargetMac });
  return true;
}

/**
 * Stop ARP isolation for a device.
 * Sends SIGTERM to the isolation process, which triggers ARP table restoration.
 * Waits for the process to fully exit (restore packets sent) before returning.
 */
async function stopIsolation(deviceId) {
  const isolator = activeIsolators.get(deviceId);
  if (!isolator) {
    console.log(`[ISOLATOR] No active isolation found for device ${deviceId}.`);
    return true;
  }

  console.log(`[ISOLATOR] Stopping isolation for ${isolator.ip} (${isolator.mac})...`);

  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      // Safety: if process hasn't exited in 8s, force kill it
      console.warn(`[ISOLATOR] Force-killing isolation process for ${isolator.ip}`);
      try { isolator.process.kill('SIGKILL'); } catch (_) {}
      activeIsolators.delete(deviceId);
      resolve(true);
    }, 8000);

    isolator.process.on('exit', () => {
      clearTimeout(timeout);
      console.log(`[ISOLATOR] ARP restoration complete for ${isolator.ip}`);
      activeIsolators.delete(deviceId);
      resolve(true);
    });

    try {
      // Send SIGTERM — the Python script catches it, sends 30 rounds of restore packets over 3s, then exits
      isolator.process.kill('SIGTERM');
    } catch (err) {
      console.error(`[ISOLATOR] Error stopping isolation:`, err.message);
      clearTimeout(timeout);
      activeIsolators.delete(deviceId);
      resolve(false);
    }
  });
}

/**
 * Main entry point: Toggle block/unblock for a device.
 */
const enforceBlockDevice = async (ip, mac, isBlocked, deviceId) => {
  if (!ip || !mac) return false;

  // If the device has an unresolved MAC address (due to AP isolation), we cannot perform ARP spoofing
  if (mac.startsWith('N/A')) {
    console.error(`[ISOLATOR] Cannot isolate device ${ip} because its physical hardware MAC address is not available (AP Isolated).`);
    return false;
  }

  if (isBlocked) {
    console.log(`[ISOLATOR] ═══════════════════════════════════════════`);
    console.log(`[ISOLATOR]  ENFORCING NETWORK ISOLATION`);
    console.log(`[ISOLATOR]  Target: ${ip} (${mac})`);
    console.log(`[ISOLATOR]  Method: Bidirectional ARP Cache Poisoning`);
    console.log(`[ISOLATOR] ═══════════════════════════════════════════`);
    return await startIsolation(deviceId, ip, mac);
  } else {
    console.log(`[ISOLATOR] ═══════════════════════════════════════════`);
    console.log(`[ISOLATOR]  LIFTING NETWORK ISOLATION`);
    console.log(`[ISOLATOR]  Target: ${ip} (${mac})`);
    console.log(`[ISOLATOR] ═══════════════════════════════════════════`);
    return stopIsolation(deviceId);
  }
};

/**
 * Get currently active isolations (for status reporting).
 */
const getActiveIsolations = () => {
  const result = [];
  for (const [deviceId, info] of activeIsolators.entries()) {
    result.push({ deviceId, ip: info.ip, mac: info.mac });
  }
  return result;
};

module.exports = {
  enforceBlockDevice,
  getActiveIsolations
};
