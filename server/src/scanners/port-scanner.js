const net = require('net');
const config = require('../config');

// Dictionary of common TCP ports and corresponding standard services
const PORT_SERVICES = {
  22: 'SSH',
  23: 'Telnet',
  25: 'SMTP',
  53: 'DNS',
  80: 'HTTP',
  110: 'POP3',
  139: 'NetBIOS',
  143: 'IMAP',
  443: 'HTTPS',
  445: 'SMB/CIFS',
  548: 'AFP (Apple File Protocol)',
  554: 'RTSP (Real Time Streaming)',
  1433: 'MSSQL',
  1521: 'Oracle',
  3306: 'MySQL',
  3389: 'RDP (Remote Desktop)',
  5000: 'Synology Web Portal',
  5001: 'Synology Web Portal (SSL)',
  5353: 'mDNS',
  5900: 'VNC',
  8080: 'HTTP-Alt',
  8443: 'HTTPS-Alt',
  9090: 'Cockpit Admin Console',
  32400: 'Plex Media Server'
};

const scanPort = (ip, port, timeout = config.PORT_TIMEOUT) => {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let status = 'closed';

    socket.setTimeout(timeout);

    socket.on('connect', () => {
      status = 'open';
      socket.destroy();
    });

    socket.on('timeout', () => {
      socket.destroy();
    });

    socket.on('error', () => {
      socket.destroy();
    });

    socket.on('close', () => {
      resolve({
        port,
        service: PORT_SERVICES[port] || 'Unknown Service',
        status
      });
    });

    socket.connect(port, ip);
  });
};

const scanDevicePorts = async (ip, ports = config.COMMON_PORTS) => {
  try {
    const scanPromises = ports.map((port) => scanPort(ip, port));
    const results = await Promise.all(scanPromises);
    // Filter and return only the open ports
    return results.filter((res) => res.status === 'open');
  } catch (err) {
    console.error(`Error scanning ports on IP ${ip}:`, err.message);
    return [];
  }
};

module.exports = {
  scanDevicePorts,
  scanPort,
  PORT_SERVICES
};
