const mdns = require('multicast-dns');

// Initialize mDNS listener
const discover = (timeoutSeconds = 5) => {
  return new Promise((resolve) => {
    const mdnsInstance = mdns();
    const discoveredDevices = new Map();

    mdnsInstance.on('response', (response) => {
      const answers = [...response.answers, ...response.additionals];
      
      let ip = null;
      let hostname = null;
      let services = [];

      for (const record of answers) {
        if (record.type === 'A') {
          ip = record.data;
          hostname = record.name;
        } else if (record.type === 'PTR') {
          services.push(record.data);
        } else if (record.type === 'SRV') {
          hostname = record.data.target;
        }
      }

      if (ip && hostname) {
        const existing = discoveredDevices.get(ip) || { ip, hostname, services: [] };
        // Clean hostname
        let cleanHost = hostname.replace(/\.local\.?$/, '');
        
        // Merge services
        const mergedServices = Array.from(new Set([...existing.services, ...services]));
        
        discoveredDevices.set(ip, {
          ip_address: ip,
          hostname: cleanHost,
          services: mergedServices
        });
      }
    });

    // Send query for local HTTP/printer/airplay/googlecast services
    mdnsInstance.query([
      { name: '_http._tcp.local', type: 'PTR' },
      { name: '_printer._tcp.local', type: 'PTR' },
      { name: '_airplay._tcp.local', type: 'PTR' },
      { name: '_googlecast._tcp.local', type: 'PTR' },
      { name: '_services._dns-sd._udp.local', type: 'PTR' }
    ]);

    setTimeout(() => {
      mdnsInstance.destroy();
      resolve(Array.from(discoveredDevices.values()));
    }, timeoutSeconds * 1000);
  });
};

module.exports = {
  discover
};
