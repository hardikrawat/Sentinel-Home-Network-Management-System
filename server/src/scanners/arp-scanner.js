const { exec, spawn } = require('child_process');
const dbHelper = require('../database/db');
const pingScanner = require('./ping-scanner');
const path = require('path');

// Rich OUI vendor lookup mapping (first 3 octets, lowercased, colons stripped)
const OUI_MAP = {
  '00000c': 'Cisco',
  '000142': 'Cisco',
  '0003ff': 'Microsoft',
  '0005b9': 'Keenetic',
  '000c29': 'VMware',
  '000e3b': 'Linksys',
  '000f60': 'Giga-Byte',
  '001122': 'Generic',
  '001132': 'Synology',
  '00155d': 'Microsoft',
  '001788': 'Philips Hue',
  '001a11': 'Google',
  '001c25': 'Intel',
  '001e06': 'Wintel',
  '00212f': 'Epson',
  '002207': 'Rockchip',
  '0024e8': 'Dell',
  '002590': 'Supermicro',
  '0026e2': 'GE',
  '0026e8': 'Belkin',
  '005056': 'VMware',
  '00602f': 'Cisco',
  '008076': 'Microsoft',
  '0090a6': 'Casio',
  '00a0d2': 'Intel',
  '00a0de': 'Yamaha',
  '040cce': 'Huawei',
  '0418d6': 'Ubiquiti',
  '041fb5': 'Amazon',
  '04d6aa': 'Xiaomi',
  '080027': 'VirtualBox',
  '08606e': 'Google',
  '086698': 'Apple',
  '102b41': 'Samsung',
  '107b44': 'LG',
  '10d07a': 'TP-Link',
  '10da43': 'Netgear',
  '14201b': 'Apple',
  '147dda': 'Apple',
  '149182': 'Sony',
  '18742e': 'Amazon',
  '18b430': 'Nest Labs',
  '1c1adf': 'Sonos',
  '1c3b7f': 'ZTE',
  '203233': 'Apple',
  '244bfe': 'Apple',
  '248a07': 'Hewlett Packard',
  '24a074': 'Apple',
  '28c68e': 'Netgear',
  '2c5491': 'Sony',
  '2cf0a2': 'Synology',
  '30074d': 'Sony',
  '300ed5': 'Apple',
  '3010b3': 'Sony',
  '3052cb': 'Apple',
  '34159e': 'Apple',
  '34298f': 'Apple',
  '34363b': 'Apple',
  '344262': 'Apple',
  '346895': 'TP-Link',
  '382c4a': 'Google',
  '38f73d': 'Apple',
  '3c5c94': 'Samsung',
  '3c843f': 'Sonos',
  '3ca9f4': 'Apple',
  '3cd0f5': 'Apple',
  '3ce1a1': 'Xiaomi',
  '404d7f': 'Apple',
  '408bf6': 'Apple',
  '40cb30': 'Apple',
  '40d32d': 'TP-Link',
  '44650d': 'Amazon',
  '482c6a': 'Apple',
  '48a195': 'Apple',
  '4c7c5f': 'Apple',
  '506028': 'Cisco',
  '50a4c8': 'Sony',
  '50d4f7': 'Apple',
  '542a1b': 'Apple',
  '543a6c': 'Apple',
  '544a16': 'Apple',
  '54af97': 'Apple',
  '58e6ba': 'Xiaomi',
  '600194': 'Espressif (IoT)',
  '6038e0': 'Apple',
  '60830a': 'Apple',
  '60a44c': 'Apple',
  '60eed5': 'ZTE',
  '641666': 'Apple',
  '645106': 'Apple',
  '64b9e8': 'Apple',
  '68545a': 'Apple',
  '687251': 'Apple',
  '6c1c71': 'Apple',
  '6c4008': 'Apple',
  '6c709f': 'Apple',
  '6c8d30': 'Apple',
  '6c96cf': 'Apple',
  '701124': 'Apple',
  '70188b': 'Apple',
  '7085c2': 'Apple',
  '708a09': 'Apple',
  '70f395': 'Apple',
  '7467f0': 'Apple',
  '7467f1': 'Apple',
  '74ac5f': 'Apple',
  '74c63b': 'Apple',
  '74d7ca': 'Apple',
  '7828ca': 'Apple',
  '78471d': 'Apple',
  '784f43': 'Apple',
  '787b8a': 'Apple',
  '7c1114': 'Apple',
  '7c5079': 'Xiaomi',
  '7cdd90': 'Apple',
  '80a1d6': 'Apple',
  '80b32a': 'Apple',
  '80d21d': 'Apple',
  '842999': 'Apple',
  '843835': 'Apple',
  '84b153': 'Apple',
  '84c78f': 'Apple',
  '84d680': 'Google',
  '84fcfe': 'Apple',
  '8866a5': 'Apple',
  '886ae5': 'Apple',
  '889e24': 'Apple',
  '88b496': 'Linksys',
  '8c6422': 'Apple',
  '8c8590': 'Apple',
  '8c861e': 'Apple',
  '8ce2a1': 'Apple',
  '902b34': 'Apple',
  '903c73': 'Apple',
  '907240': 'Apple',
  '908d6c': 'Apple',
  '90b11c': 'Xiaomi',
  '90c1c6': 'Apple',
  '90dd64': 'Apple',
  '90e2cf': 'Apple',
  '90fd7f': 'Apple',
  '94103e': 'Apple',
  '94652d': 'Apple',
  '949426': 'Apple',
  '94bf2d': 'Xiaomi',
  '94e96d': 'Apple',
  '9801a7': 'Apple',
  '98460a': 'Apple',
  '985aeb': 'Apple',
  '98ca33': 'Apple',
  '98d6bb': 'Apple',
  '98e20a': 'Apple',
  '98f199': 'Apple',
  '9c04eb': 'Apple',
  '9c207b': 'Apple',
  '9c35eb': 'Apple',
  '9c3dcf': 'Apple',
  '9c4fda': 'Apple',
  '9c8b7f': 'Apple',
  '9cf4f4': 'Apple',
  'a43135': 'Apple',
  'a45e60': 'Apple',
  'a47733': 'Apple',
  'a4b805': 'Apple',
  'a4c111': 'Apple',
  'a4d18c': 'Apple',
  'a4e975': 'Apple',
  'a82066': 'Apple',
  'a85b78': 'Apple',
  'a8667f': 'Apple',
  'a8817e': 'Apple',
  'a886dd': 'Apple',
  'a88808': 'Apple',
  'a8968a': 'Apple',
  'a8bbcf': 'Apple',
  'a8fa00': 'Apple',
  'ac1f74': 'Apple',
  'ac3c0b': 'Apple',
  'ac7f3e': 'Apple',
  'acbc32': 'Apple',
  'b019c6': 'Apple',
  'b0359f': 'Apple',
  'b0487a': 'Apple',
  'b065bd': 'Apple',
  'b0702d': 'Apple',
  'b0c090': 'Apple',
  'b418d1': 'Apple',
  'b479a7': 'Apple',
  'b48b19': 'Apple',
  'b4f61c': 'Apple',
  'b8098a': 'Apple',
  'b827eb': 'Raspberry Pi Foundation',
  'b853ac': 'Apple',
  'b863bc': 'Apple',
  'b8782e': 'Apple',
  'b88198': 'Apple',
  'b8c75d': 'Apple',
  'b8e856': 'Apple',
  'b8f6b1': 'Apple',
  'c01a24': 'Apple',
  'c03896': 'Apple',
  'c0847a': 'Apple',
  'c0a53e': 'Apple',
  'c0a600': 'Apple',
  'c0ccd6': 'Apple',
  'c0d012': 'Apple',
  'c0e862': 'Apple',
  'c42c03': 'Apple',
  'c47d46': 'Apple',
  'c48508': 'Apple',
  'c4b301': 'Apple',
  'c4d655': 'Apple',
  'c4e90a': 'Apple',
  'c81f66': 'Apple',
  'c82a14': 'Apple',
  'c8334b': 'Apple',
  'c83c85': 'Apple',
  'c869cd': 'Apple',
  'c86f1d': 'Apple',
  'c88550': 'Apple',
  'c8b5b7': 'Apple',
  'c8d7b0': 'Apple',
  'cc08e0': 'Apple',
  'cc20e8': 'Apple',
  'cc25ef': 'Apple',
  'cc29f5': 'Apple',
  'cc785f': 'Apple',
  'ccc42a': 'Apple',
  'd0034b': 'Apple',
  'd023db': 'Apple',
  'd02598': 'Apple',
  'd04f7e': 'Apple',
  'd0817a': 'Apple',
  'd0c5f3': 'Apple',
  'd0d2b0': 'Apple',
  'd4619d': 'Apple',
  'd49073': 'Apple',
  'd4a3b7': 'Apple',
  'd4dc0c': 'Apple',
  'd80f99': 'Apple',
  'd81c58': 'Apple',
  'd83062': 'Apple',
  'd88f76': 'Apple',
  'd8a25e': 'Apple',
  'd8c467': 'Apple',
  'd8c7c8': 'Apple',
  'd8d17f': 'Apple',
  'dc0856': 'Apple',
  'dc2b61': 'Apple',
  'dc3714': 'Apple',
  'dc415f': 'Apple',
  'dc5285': 'Apple',
  'dc8c37': 'Apple',
  'dca904': 'Apple',
  'dcd2fc': 'Apple',
  'e0286d': 'Apple',
  'e03f49': 'Apple',
  'e05163': 'Apple',
  'e06678': 'Apple',
  'e0c936': 'Apple',
  'e0cb4e': 'Apple',
  'e0db55': 'Apple',
  'e0f5c6': 'Apple',
  'e0f847': 'Apple',
  'e42502': 'Apple',
  'e45006': 'Apple',
  'e48b7f': 'Apple',
  'e4907e': 'Apple',
  'e49a79': 'Apple',
  'e4b2fb': 'Apple',
  'e4e0a6': 'Apple',
  'e8040b': 'Apple',
  'e80688': 'Apple',
  'e8802e': 'Apple',
  'e88d28': 'Apple',
  'e8b2ac': 'Apple',
  'ece09b': 'Apple',
  'f01898': 'Apple',
  'f02475': 'Apple',
  'f0761c': 'Apple',
  'f099bf': 'Apple',
  'f0a225': 'Apple',
  'f0c111': 'Apple',
  'f0dbf2': 'Apple',
  'f0f612': 'Apple',
  'f40f24': 'Apple',
  'f41b5e': 'Apple',
  'f431c3': 'Apple',
  'f45c89': 'Apple',
  'f4f5d8': 'Apple',
  'f80377': 'Apple',
  'f81e3a': 'Apple',
  'f82793': 'Apple',
  'f83880': 'Apple',
  'f84f50': 'Apple',
  'f86214': 'Apple',
  'f88f9e': 'Apple',
  'f8a45f': 'Apple',
  'f8b156': 'Apple',
  'f8cab7': 'Apple',
  'f8e903': 'Apple',
  'fc1807': 'Apple',
  'fc2575': 'Apple',
  'fc2a9c': 'Apple',
  'fc7796': 'Apple',
  'fcbbec': 'Apple',
  'fce998': 'Apple',
  'fcf8ae': 'Apple',
  '544617': 'Huawei Technologies',
  '80c5f2': 'Huawei / Honor',
  '4e7f6d': 'Locally Administered (Randomized MAC)'
};

const getVendor = (mac) => {
  if (!mac) return 'Unknown';
  // Normalize MAC address: lower case, strip colons
  const cleanMac = mac.replace(/[:.-]/g, '').toLowerCase().substring(0, 6);
  return OUI_MAP[cleanMac] || 'Unknown Manufacturer';
};

// Normalize single-digit MAC blocks (e.g. "a:b:c:d:e:f" to "0a:0b:0c:0d:0e:0f")
const normalizeMacAddress = (mac) => {
  if (!mac) return '';
  return mac
    .split(':')
    .map((part) => (part.length === 1 ? '0' + part : part))
    .join(':')
    .toLowerCase();
};

// Retrieve current subnet range from configurations
const getSubnetRange = () => {
  try {
    const row = dbHelper.db.prepare("SELECT value FROM settings WHERE key = 'subnet_range'").get();
    return row ? row.value : '192.168.1.0/24';
  } catch (_) {
    return '192.168.1.0/24';
  }
};

// Generate all target IP addresses in a CIDR range
const generateIPs = (cidr) => {
  const ips = [];
  const match = cidr.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)\/(\d+)$/);
  if (!match) return ips;
  
  const ipNum = ((parseInt(match[1]) << 24) >>> 0) + (parseInt(match[2]) << 16) + (parseInt(match[3]) << 8) + parseInt(match[4]);
  const maskLength = parseInt(match[5]);
  const totalHosts = Math.pow(2, 32 - maskLength);
  
  const startIp = (ipNum & (0xffffffff << (32 - maskLength))) >>> 0;
  
  for (let i = 1; i < totalHosts - 1; i++) {
    const nextIp = (startIp + i) >>> 0;
    const ipStr = [
      (nextIp >>> 24) & 0xff,
      (nextIp >>> 16) & 0xff,
      (nextIp >>> 8) & 0xff,
      nextIp & 0xff
    ].join('.');
    ips.push(ipStr);
  }
  return ips;
};

const getInterface = () => {
  return new Promise((resolve) => {
    exec('route -n get default 2>/dev/null | grep interface', (err, stdout) => {
      if (err || !stdout) return resolve('en0');
      const match = stdout.match(/interface:\s*(\S+)/);
      resolve(match ? match[1] : 'en0');
    });
  });
};

const runIsolatedScan = (iface, gwMac, subnetStr, pwd) => {
  return new Promise((resVal) => {
    const scriptPath = path.join(__dirname, '../../scripts/isolated_scanner.py');
    // B01: Use spawn with stdin instead of exec with shell interpolation — prevents command injection
    const child = spawn('sudo', ['-S', 'python3', scriptPath, iface, gwMac, subnetStr], {
      stdio: ['pipe', 'pipe', 'pipe']
    });

    // Write password to stdin (never exposed to shell)
    child.stdin.write(pwd + '\n');
    child.stdin.end();

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data) => { stdout += data.toString(); });
    child.stderr.on('data', (data) => { stderr += data.toString(); });

    child.on('close', (code) => {
      if (code !== 0) {
        console.error('[ISOLATED SCAN ERROR]', stderr.substring(0, 500));
        return resVal([]);
      }
      try {
        const lines = stdout.split('\n');
        const jsonStr = lines.find(l => l.startsWith('[') || l.startsWith('{'));
        if (jsonStr) {
          resVal(JSON.parse(jsonStr));
        } else {
          resVal([]);
        }
      } catch (parseErr) {
        console.error('[ISOLATED SCAN PARSE ERROR]', parseErr.message, stdout.substring(0, 200));
        resVal([]);
      }
    });

    child.on('error', (err) => {
      console.error('[ISOLATED SCAN ERROR]', err.message);
      resVal([]);
    });
  });
};

const scan = async () => {
  // 1. Fetch current configured subnet CIDR range
  const subnet = getSubnetRange();
  const ips = generateIPs(subnet);
  
  // 2. Perform a fast ping sweep to refresh the system's local ARP table cache
  if (ips.length > 0) {
    try {
      await pingScanner.sweepSubnet(ips, 45);
    } catch (_) {
      // Fail silently and proceed with standard lookup
    }
  }

  const iface = await getInterface();

  return new Promise((resolve, reject) => {
    // Cross-platform command
    let cmd = 'arp -a';
    if (process.platform === 'win32') {
      cmd = 'arp -a';
    }

    exec(cmd, async (error, stdout, stderr) => {
      if (error) {
        return reject(error);
      }

      const devices = [];
      const lines = stdout.split('\n');

      const macRegex = /([0-9a-fA-F]{1,2}[:.-]){5}[0-9a-fA-F]{1,2}/;
      const ipRegex = /((25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)/;

      for (const line of lines) {
        const macMatch = line.match(macRegex);
        const ipMatch = line.match(ipRegex);

        if (macMatch && ipMatch) {
          const rawMac = macMatch[0].replace(/-/g, ':');
          const cleanMac = normalizeMacAddress(rawMac);
          const ip = ipMatch[0];
          
          // Ignore multicast/broadcast MAC addresses
          if (cleanMac === 'ff:ff:ff:ff:ff:ff' || cleanMac.startsWith('33:33')) {
            continue;
          }

          // Ignore self/localhost IPs if they are not external IPs
          if (ip === '127.0.0.1' || ip === '0.0.0.0') {
            continue;
          }

          devices.push({
            ip_address: ip,
            mac_address: cleanMac,
            vendor: getVendor(cleanMac),
            hostname: line.includes('(') ? line.split('(')[0].trim() : 'Unknown Host'
          });
        }
      }

      // Locate the gateway MAC address
      const gatewayIp = dbHelper.db.prepare("SELECT value FROM settings WHERE key = 'router_ip'").get()?.value || '192.168.1.1';
      const gatewayDevice = devices.find(d => d.ip_address === gatewayIp);
      const gatewayMac = gatewayDevice ? gatewayDevice.mac_address : null;

      // If gateway MAC is resolved and sudo password is configured, run the isolated sweep
      const sudoPassword = dbHelper.db.prepare("SELECT value FROM settings WHERE key = 'sudo_password'").get()?.value;
      if (gatewayMac && sudoPassword) {
        try {
          const isolatedDevices = await runIsolatedScan(iface, gatewayMac, subnet, sudoPassword);
          for (const isodev of isolatedDevices) {
            // Only add if not already in the parsed devices list to prevent duplicates
            if (!devices.some(d => d.ip_address === isodev.ip_address)) {
              devices.push(isodev);
            }
          }
        } catch (scanErr) {
          console.error('Failed to run isolated scanner:', scanErr.message);
        }
      }

      // Deduplicate: primary key is MAC, but if MAC is N/A (unavailable), use IP as key
      // Skip any device whose MAC could not be resolved (prevents 'N/A (ip)' junk entries)
      const uniqueDevicesMap = new Map();
      for (const d of devices) {
        // If an isolated client's MAC matches the gateway MAC, it means ARP didn't resolve properly
        // — skip these devices entirely to prevent garbage entries in the DB
        if (gatewayMac && d.mac_address === gatewayMac && d.ip_address !== gatewayIp) {
          console.log(`[ARP] Skipping unresolved ARP entry: IP=${d.ip_address} (MAC matched gateway — not a real device)`);
          continue;
        }

        // Skip multicast / broadcast MACs (01:xx, ff:ff:ff:ff:ff:ff)
        if (d.mac_address && (d.mac_address.startsWith('01:') || d.mac_address === 'ff:ff:ff:ff:ff:ff')) {
          console.log(`[ARP] Skipping multicast/broadcast MAC: ${d.mac_address}`);
          continue;
        }

        // Normalize hostname fallbacks
        if (d.hostname === '?' || d.hostname === 'Unknown Host') {
          d.hostname = `device-${d.ip_address.replace(/\./g, '-')}`;
        }

        // Use MAC as primary key; if MAC is absent/invalid fall back to IP (prevents duplicate rows)
        const key = (d.mac_address && d.mac_address.length >= 17) ? d.mac_address : d.ip_address;
        uniqueDevicesMap.set(key, d);
      }

      resolve(Array.from(uniqueDevicesMap.values()));
    });
  });
};

module.exports = {
  scan,
  getVendor,
  normalizeMacAddress
};
