const snmp = require('net-snmp');
const config = require('../config');

// Standard MIB OIDs
const OIDS = {
  sysDescr: '1.3.6.1.2.1.1.1.0',
  sysUpTime: '1.3.6.1.2.1.1.3.0',
  sysName: '1.3.6.1.2.1.1.5.0',
  ifNumber: '1.3.6.1.2.1.2.1.0',
  ifIndex: '1.3.6.1.2.1.2.2.1.1',
  ifDescr: '1.3.6.1.2.1.2.2.1.2',
  ifSpeed: '1.3.6.1.2.1.2.2.1.5',
  ifInOctets: '1.3.6.1.2.1.2.2.1.10',
  ifOutOctets: '1.3.6.1.2.1.2.2.1.16',
  ifOperStatus: '1.3.6.1.2.1.2.2.1.8'
};

const getSNMPSession = (ip, community = config.SNMP_COMMUNITY) => {
  return snmp.createSession(ip, community, {
    port: 161,
    version: config.SNMP_VERSION === 2 ? snmp.Version2c : snmp.Version1,
    timeout: 2000,
    retries: 1
  });
};

const pollSystemInfo = (ip, community = config.SNMP_COMMUNITY) => {
  return new Promise((resolve) => {
    const session = getSNMPSession(ip, community);
    const oids = [OIDS.sysDescr, OIDS.sysUpTime, OIDS.sysName];

    session.get(oids, (error, varbinds) => {
      if (error) {
        session.close();
        return resolve({ snmp_enabled: false, error: error.message });
      }

      const sysInfo = {
        snmp_enabled: true,
        sysDescr: varbinds[0].value.toString(),
        sysUpTime: varbinds[1].value,
        sysName: varbinds[2].value.toString()
      };

      session.close();
      resolve(sysInfo);
    });
  });
};

const pollInterfaces = (ip, community = config.SNMP_COMMUNITY) => {
  return new Promise((resolve) => {
    const session = getSNMPSession(ip, community);
    const result = { snmp_enabled: true, interfaces: [] };

    // Walk interface descriptors
    session.walk(OIDS.ifDescr, 20, (error, varbinds) => {
      if (error) {
        session.close();
        return resolve({ snmp_enabled: false, error: error.message });
      }

      const interfaces = varbinds.map((vb) => {
        const oidParts = vb.oid.split('.');
        const index = parseInt(oidParts[oidParts.length - 1], 10);
        return {
          index,
          descr: vb.value.toString()
        };
      });

      // Now query details for each interface index
      // To keep it simple, we'll perform individual queries or list index variables
      if (interfaces.length === 0) {
        session.close();
        return resolve(result);
      }

      // Fetch status, in/out octets for discovered indices
      const detailOids = [];
      for (const iface of interfaces) {
        detailOids.push(`${OIDS.ifOperStatus}.${iface.index}`);
        detailOids.push(`${OIDS.ifInOctets}.${iface.index}`);
        detailOids.push(`${OIDS.ifOutOctets}.${iface.index}`);
      }

      // Split detail OIDs into smaller batches of max 20 variables due to SNMP packet size limits
      const batches = [];
      for (let i = 0; i < detailOids.length; i += 18) {
        batches.push(detailOids.slice(i, i + 18));
      }

      const queryBatch = (batchIndex) => {
        if (batchIndex >= batches.length) {
          session.close();
          return resolve(result);
        }

        session.get(batches[batchIndex], (err, detailVbs) => {
          if (!err && detailVbs) {
            for (let j = 0; j < detailVbs.length; j += 3) {
              const statusVb = detailVbs[j];
              const inVb = detailVbs[j + 1];
              const outVb = detailVbs[j + 2];

              if (statusVb && inVb && outVb) {
                const oidParts = statusVb.oid.split('.');
                const index = parseInt(oidParts[oidParts.length - 1], 10);
                const matchingIface = interfaces.find((i) => i.index === index);

                if (matchingIface) {
                  matchingIface.status = statusVb.value; // 1 = up, 2 = down, etc.
                  matchingIface.rx_bytes = inVb.value;
                  matchingIface.tx_bytes = outVb.value;
                }
              }
            }
          }
          queryBatch(batchIndex + 1);
        });
      };

      result.interfaces = interfaces;
      queryBatch(0);
    });
  });
};

module.exports = {
  pollSystemInfo,
  pollInterfaces,
  OIDS
};
