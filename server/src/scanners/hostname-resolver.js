const dns = require('dns');
const dgram = require('dgram');
const http = require('http');
const https = require('https');
const snmp = require('net-snmp');
const config = require('../config');
const dbHelper = require('../database/db');
const { getVendor } = require('./arp-scanner');

// Retrieve current router gateway IP from persistent configurations
const getRouterIp = () => {
  try {
    const row = dbHelper.db.prepare("SELECT value FROM settings WHERE key = 'router_ip'").get();
    return row ? row.value : '192.168.1.1';
  } catch (_) {
    return '192.168.1.1';
  }
};

/**
 * Perform a NetBIOS Node Status request (UDP port 137)
 */
const getNetBIOSName = (ip) => {
  return new Promise((resolve) => {
    const client = dgram.createSocket('udp4');
    
    // NetBIOS Node Status request payload
    const query = Buffer.from([
      0xa2, 0x48, // Transaction ID
      0x00, 0x00, // Flags (Query)
      0x00, 0x01, // Questions (1)
      0x00, 0x00, // Answer RRs (0)
      0x00, 0x00, // Authority RRs (0)
      0x00, 0x00, // Additional RRs (0)
      0x20,       // Name length (32)
      // "CKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" (NetBIOS wildcard representation)
      0x43, 0x4b, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41,
      0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41,
      0x00,       // Null byte
      0x00, 0x21, // Type (NBSTAT)
      0x00, 0x01  // Class (IN)
    ]);

    client.send(query, 0, query.length, 137, ip, (err) => {
      if (err) {
        try { client.close(); } catch (_) {}
        resolve(null);
      }
    });

    const timer = setTimeout(() => {
      try { client.close(); } catch (_) {}
      resolve(null);
    }, 1200);

    client.on('message', (msg) => {
      clearTimeout(timer);
      try { client.close(); } catch (_) {}
      try {
        if (msg.length > 56) {
          const numNames = msg.readUInt8(56);
          if (numNames > 0 && msg.length >= 57 + numNames * 18) {
            const nameBytes = msg.subarray(57, 57 + 15);
            const name = nameBytes.toString('ascii').trim();
            if (name && !name.startsWith('IS~') && !name.includes('\u0000')) {
              // Strip trailing spaces and non-printable chars
              const cleanName = name.replace(/[^a-zA-Z0-9\-_]/g, '').trim();
              if (cleanName) {
                return resolve(cleanName);
              }
            }
          }
        }
      } catch (e) {
        // Fail silently
      }
      resolve(null);
    });
  });
};

// Helper to wrap promises in a timeout race to prevent indefinite socket hangs
const queryWithTimeout = (promise, timeoutMs = 1200) => {
  return Promise.race([
    promise,
    new Promise((resolve, reject) => setTimeout(() => resolve(null), timeoutMs))
  ]);
};

/**
 * Perform a Reverse DNS PTR query targeting local router DNS server first
 */
const getReverseDNS = async (ip) => {
  const routerIp = getRouterIp();
  try {
    const resolver = new dns.promises.Resolver();
    resolver.setServers([routerIp]);
    const hostnames = await queryWithTimeout(resolver.reverse(ip), 1200);
    if (hostnames && hostnames.length > 0) {
      const name = hostnames[0].replace(/\.local\.?$/, '').replace(/\.$/, '');
      if (name !== ip) {
        return name;
      }
    }
  } catch (err) {
    // Fall back to standard DNS query configuration
    try {
      const hostnames = await queryWithTimeout(dns.promises.reverse(ip), 1200);
      if (hostnames && hostnames.length > 0) {
        const name = hostnames[0].replace(/\.local\.?$/, '').replace(/\.$/, '');
        if (name !== ip) {
          return name;
        }
      }
    } catch (_) {}
  }
  return null;
};

/**
 * Fetch HTML Title from web servers if open (ports 80 & 443)
 */
const fetchHttpTitle = (ip, port = 80, secure = false) => {
  return new Promise((resolve) => {
    const protocol = secure ? https : http;
    const options = {
      hostname: ip,
      port: port,
      path: '/',
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Sentinel/1.0'
      },
      // B37: TLS verification disabled intentionally for LAN device probing
      // Local network devices typically use self-signed certificates
      rejectUnauthorized: false
    };

    let resolved = false;
    const done = (val) => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timer);
      resolve(val);
    };

    const req = protocol.request(options, (res) => {
      let data = '';
      res.setEncoding('utf8');
      
      res.on('data', (chunk) => {
        data += chunk;
        if (data.length > 4096) {
          req.destroy();
          done(null);
        }
      });

      res.on('end', () => {
        const titleMatch = data.match(/<title[^>]*>([^<]+)<\/title>/i);
        if (titleMatch && titleMatch[1]) {
          const titleText = titleMatch[1].replace(/\s+/g, ' ').trim();
          if (titleText && titleText.length > 2 && titleText.length < 100) {
            done(titleText);
            return;
          }
        }
        done(null);
      });
    });

    req.on('error', () => done(null));

    // Strict 1.5s global connection/read timeout
    const timer = setTimeout(() => {
      try { req.destroy(); } catch (_) {}
      done(null);
    }, 1500);

    req.end();
  });
};

/**
 * Query SNMP sysName (port 161)
 */
const getSNMPhostname = (ip) => {
  return new Promise((resolve) => {
    try {
      // B36: Use configurable SNMP community string (env: SNMP_COMMUNITY)
      const session = snmp.createSession(ip, config.SNMP_COMMUNITY, {
        port: 161,
        timeout: 1000,
        retries: 0
      });
      session.get(['1.3.6.1.2.1.1.5.0'], (error, varbinds) => {
        session.close();
        if (error || !varbinds || varbinds.length === 0) {
          return resolve(null);
        }
        const name = varbinds[0].value.toString().trim();
        resolve(name || null);
      });
    } catch (_) {
      resolve(null);
    }
  });
};

/**
 * Master resolver trying NetBIOS, Reverse DNS, HTTP Title, and SNMP
 */
const resolveName = async (ip, mac = null) => {
  // 1. Try NetBIOS Name Service (very user-friendly computer names)
  const netbios = await getNetBIOSName(ip);
  if (netbios) return netbios;

  // 2. Try Reverse DNS Lookup targeting local gateway leases
  const reverseDns = await getReverseDNS(ip);
  if (reverseDns) return reverseDns;

  // 3. Try HTTP Web Title scraping
  const httpTitle = await fetchHttpTitle(ip, 80, false);
  if (httpTitle) return httpTitle;

  const httpsTitle = await fetchHttpTitle(ip, 443, true);
  if (httpsTitle) return httpsTitle;

  // 4. Try SNMP Community string query
  const snmpName = await getSNMPhostname(ip);
  if (snmpName) return snmpName;

  // 5. Fall back to MAC Vendor Friendly naming block
  if (mac) {
    const vendor = getVendor(mac);
    if (vendor && vendor !== 'Unknown' && vendor !== 'Unknown Manufacturer') {
      // e.g. "Huawei Technologies Client" or "Apple Device"
      return `${vendor} Client`;
    }
  }

  // Final fallback is a formatted generic IP label
  return null;
};

module.exports = {
  resolveName,
  getNetBIOSName,
  getReverseDNS,
  fetchHttpTitle,
  getSNMPhostname
};
