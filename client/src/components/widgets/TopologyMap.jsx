import React, { useEffect, useRef, useState } from 'react';

const TopologyMap = ({ devices = [], onSelectDevice }) => {
  const canvasRef = useRef(null);
  const [hoveredNode, setHoveredNode] = useState(null);
  const animationFrameRef = useRef(null);

  // Parse devices for topology
  const onlineDevices = devices.filter((d) => d.is_online);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    
    // Set fixed canvas size matching card container width
    const rect = canvas.parentNode.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = 400;

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    // Define device nodes coordinates
    const nodes = [];

    // 1. Internet Cloud Node
    nodes.push({
      id: 'internet',
      label: 'INTERNET',
      x: centerX,
      y: 60,
      radius: 25,
      color: 'var(--nb-blue)',
      type: 'cloud'
    });

    // 2. Airtel Router Node (Gateway)
    nodes.push({
      id: 'gateway',
      label: 'AIRTEL ROUTER',
      x: centerX,
      y: 170,
      radius: 30,
      color: 'var(--nb-yellow)',
      type: 'router'
    });

    // 3. Client Devices positioned in a bottom arc
    const startAngle = Math.PI * 0.15;
    const endAngle = Math.PI * 0.85;
    const radiusDist = 140;

    onlineDevices.forEach((dev, idx) => {
      const angle = startAngle + (idx / (onlineDevices.length - 1 || 1)) * (endAngle - startAngle);
      nodes.push({
        id: dev.id,
        label: dev.custom_name || dev.hostname || dev.ip_address,
        x: centerX + Math.cos(angle + Math.PI / 2) * radiusDist,
        y: 170 + Math.sin(angle + Math.PI / 2) * radiusDist,
        radius: 20,
        color: 'var(--nb-purple)',
        type: dev.device_type,
        device: dev
      });
    });

    let particleOffset = 0;

    // Canvas render animation loop
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particleOffset += 0.5;

      // ═══ DRAW LINKS ═══
      ctx.strokeStyle = '#1A1A2E';
      ctx.lineWidth = 3;

      // Link: Internet -> Router
      ctx.beginPath();
      ctx.moveTo(centerX, 60);
      ctx.lineTo(centerX, 170);
      ctx.stroke();

      // Draw connection lines from router to client devices
      nodes.slice(2).forEach((node) => {
        ctx.beginPath();
        ctx.moveTo(centerX, 170);
        ctx.lineTo(node.x, node.y);
        ctx.stroke();
      });

      // ═══ DRAW FLOW PARTICLES ═══
      // Drawing tiny neubrutalism offset boxes sliding on connection links
      ctx.fillStyle = 'var(--nb-pink)';
      
      // Particle: Internet -> Router
      const flowY = 60 + ((particleOffset % 30) / 30) * 110;
      ctx.fillRect(centerX - 4, flowY - 4, 8, 8);
      ctx.strokeRect(centerX - 4, flowY - 4, 8, 8);

      // Particles: Router -> Clients
      nodes.slice(2).forEach((node) => {
        const progress = (particleOffset % 40) / 40;
        const pX = centerX + (node.x - centerX) * progress;
        const pY = 170 + (node.y - 170) * progress;
        ctx.fillStyle = 'var(--nb-cyan)';
        ctx.fillRect(pX - 4, pY - 4, 8, 8);
        ctx.strokeRect(pX - 4, pY - 4, 8, 8);
      });

      // ═══ DRAW NODES ═══
      nodes.forEach((node) => {
        const isHovered = hoveredNode && hoveredNode.id === node.id;
        
        ctx.fillStyle = node.color;
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#1A1A2E';

        // Draw shadow offset for neubrutalism feel
        ctx.beginPath();
        ctx.arc(node.x + 4, node.y + 4, node.radius, 0, 2 * Math.PI);
        ctx.fillStyle = 'var(--nb-border)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius, 0, 2 * Math.PI);
        ctx.fillStyle = node.color;
        ctx.fill();
        ctx.stroke();

        // Node Label
        ctx.fillStyle = 'var(--nb-border)';
        ctx.font = 'bold 10px Space Grotesk';
        ctx.textAlign = 'center';
        
        // Truncate labels for formatting if too long
        let label = node.label.substring(0, 12);
        if (node.label.length > 12) label += '...';

        ctx.fillText(label, node.x, node.y + node.radius + 14);

        if (isHovered && node.device) {
          // Render miniature stats popup card above hovered node
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(node.x - 70, node.y - 65, 140, 45);
          ctx.strokeRect(node.x - 70, node.y - 65, 140, 45);
          ctx.fillStyle = 'var(--nb-border)';
          ctx.font = 'bold 9px Space Grotesk';
          ctx.textAlign = 'left';
          ctx.fillText(`IP: ${node.device.ip_address}`, node.x - 62, node.y - 52);
          ctx.fillText(`MAC: ${node.device.mac_address}`, node.x - 62, node.y - 40);
          ctx.fillText(`VENDOR: ${node.device.vendor.substring(0, 15)}`, node.x - 62, node.y - 28);
        }
      });

      animationFrameRef.current = requestAnimationFrame(render);
    };

    render();

    // Mouse interactive handlers
    const handleMouseMove = (e) => {
      const rectBound = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rectBound.left;
      const mouseY = e.clientY - rectBound.top;

      let found = null;
      for (const node of nodes) {
        const dist = Math.sqrt((mouseX - node.x) ** 2 + (mouseY - node.y) ** 2);
        if (dist <= node.radius) {
          found = node;
          break;
        }
      }
      setHoveredNode(found);
    };

    const handleMouseClick = () => {
      if (hoveredNode && hoveredNode.device) {
        onSelectDevice(hoveredNode.device.id);
      }
    };

    canvas.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('click', handleMouseClick);

    return () => {
      cancelAnimationFrame(animationFrameRef.current);
      canvas.removeEventListener('mousemove', handleMouseMove);
      canvas.removeEventListener('click', handleMouseClick);
    };

  }, [onlineDevices, hoveredNode]);

  return (
    <div style={{ background: '#FFFFFF', border: '3px solid var(--nb-border)', borderRadius: '12px', boxShadow: '6px 6px 0 var(--nb-border)', overflow: 'hidden' }}>
      <canvas ref={canvasRef} style={{ display: 'block', cursor: hoveredNode ? 'pointer' : 'default' }} />
    </div>
  );
};

export default TopologyMap;
export { TopologyMap };
