import sys
import json
import re
import subprocess
from scapy.all import srp, Ether, IP, TCP

def get_resolved_ips():
    """Retrieve IPs that already have resolved MACs from OS arp cache."""
    resolved = set()
    try:
        output = subprocess.check_output(["arp", "-a"], text=True)
        for line in output.splitlines():
            if "at" in line and "incomplete" not in line:
                match = re.search(r"\((\d+\.\d+\.\d+\.\d+)\)", line)
                if match:
                    resolved.add(match.group(1))
    except Exception:
        pass
    return resolved

def generate_subnet_ips(cidr):
    """Generate all IP addresses in the given CIDR range."""
    # Simple CIDR parser for /24 subnets (since home networks are almost always /24)
    match = re.match(r"^(\d+\.\d+\.\d+)\.\d+/24$", cidr)
    if match:
        base = match.group(1)
        return [f"{base}.{i}" for i in range(1, 255)]
    return []

def main():
    if len(sys.argv) < 4:
        print(json.dumps({"error": "Usage: isolated_scanner.py <interface> <gateway_mac> <subnet_cidr>"}))
        return

    interface = sys.argv[1]
    gateway_mac = sys.argv[2]
    subnet_cidr = sys.argv[3]

    resolved_ips = get_resolved_ips()
    all_ips = generate_subnet_ips(subnet_cidr)
    
    gateway_ip = None
    try:
        output = subprocess.check_output(["route", "-n", "get", "default"], text=True)
        match = re.search(r"gateway:\s*(\S+)", output)
        if match:
            gateway_ip = match.group(1)
    except Exception:
        pass

    sweep_ips = [ip for ip in all_ips if ip not in resolved_ips and ip != gateway_ip]

    if not sweep_ips:
        print(json.dumps([]))
        return

    # Ports to check: 80, 443 (common HTTP/HTTPS management ports)
    # We send TCP SYN packets force-routed via the gateway's MAC address
    packets = []
    for ip in sweep_ips:
        for port in [80, 443]:
            pkt = Ether(dst=gateway_mac) / IP(dst=ip) / TCP(dport=port, flags="S")
            packets.append(pkt)

    discovered = []
    try:
        ans, unans = srp(packets, iface=interface, timeout=1.5, verbose=False)
        
        responded_ips = set()
        for snd, rcv in ans:
            src_ip = rcv[IP].src
            responded_ips.add(src_ip)
            
        for ip in responded_ips:
            discovered.append({
                "ip_address": ip,
                "mac_address": f"N/A ({ip})",
                "vendor": "Isolated Client",
                "hostname": f"device-{ip.replace('.', '-')}"
            })
    except Exception as e:
        print(json.dumps({"error": str(e)}))
        return

    print(json.dumps(discovered))

if __name__ == "__main__":
    main()
