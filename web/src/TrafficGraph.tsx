import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';

interface TrafficData {
  nodes: Array<{ id: string; type: string }>;
  edges: Array<{ 
    from: string; 
    to: string; 
    protocol: string; 
    latency_ms: number; 
    is_secure: boolean;
    is_failed: boolean;
  }>;
}

export const TrafficGraph = ({ data }: { data: TrafficData }) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!data || !data.nodes || !data.edges || !svgRef.current) return;

    // 1. Prepare Data (Deep Clone)
    const nodeIds = new Set(data.nodes.map(n => n.id));
    const nodes = data.nodes.map((d) => ({ ...d }));
    const links = data.edges
      .filter(d => nodeIds.has(d.from) && nodeIds.has(d.to)) 
      .map((d) => ({ 
        source: d.from, 
        target: d.to, 
        ...d 
      }));

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const width = svgRef.current.clientWidth || 800;
    const height = 500;

    // 2. Setup Container for Zoom/Pan
    const container = svg.append("g");

    const zoom = d3.zoom()
      .scaleExtent([0.1, 5])
      .on("zoom", (event) => {
        container.attr("transform", event.transform);
      });

    svg.call(zoom as any);

    // 3. Setup Simulation Forces
    const simulation = d3.forceSimulation(nodes as any)
      .force("link", d3.forceLink(links).id((d: any) => d.id).distance(180))
      .force("charge", d3.forceManyBody().strength(-1200)) // Stronger repulsion for long traces
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collide", d3.forceCollide().radius(60));

    // 4. Define Arrowheads
    svg.append("defs").append("marker")
      .attr("id", "arrowhead")
      .attr("viewBox", "-0 -5 10 10")
      .attr("refX", 28)
      .attr("refY", 0)
      .attr("orient", "auto")
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .append("path")
      .attr("d", "M 0,-5 L 10,0 L 0,5")
      .attr("fill", "#999");

    // 5. Drag Behavior Logic
    const drag = d3.drag<any, any>()
      .on("start", (event, d) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on("drag", (event, d) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on("end", (event, d) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    // 6. Draw Links
    const link = container.append("g")
      .selectAll("line")
      .data(links)
      .enter().append("line")
      .attr("stroke-width", 3)
      .attr("stroke", (d: any) => d.is_failed ? "#ff4757" : "#2ed573")
      .attr("stroke-dasharray", (d: any) => d.is_failed ? "5,5" : "0")
      .attr("marker-end", "url(#arrowhead)");

    // Animation for failed lines
    link.filter((d: any) => d.is_failed)
      .append("animate")
      .attr("attributeName", "stroke-dashoffset")
      .attr("from", "20")
      .attr("to", "0")
      .attr("dur", "1s")
      .attr("repeatCount", "indefinite");

    // 7. Draw Nodes
    const node = container.append("g")
      .selectAll("circle")
      .data(nodes)
      .enter().append("circle")
      .attr("r", 15)
      .attr("fill", (d: any) => {
        if (d.type === 'client') return '#3498db';
        if (d.id === "unknown-destination" || d.type === 'error') return '#ff4757';
        return '#2ecc71';
      })
      .attr("stroke", "#fff")
      .attr("stroke-width", 2)
      .style("cursor", "grab")
      .call(drag as any);

    // 8. Draw Labels
    const labels = container.append("g")
      .selectAll("text")
      .data(nodes)
      .enter().append("text")
      .text((d: any) => d.id)
      .attr("font-size", "11px")
      .attr("font-weight", "600")
      .attr("dx", 20)
      .attr("dy", 5)
      .attr("fill", "#2c3e50")
      .style("pointer-events", "none");

    // 9. Tick Handler
    simulation.on("tick", () => {
      link
        .attr("x1", (d: any) => d.source.x)
        .attr("y1", (d: any) => d.source.y)
        .attr("x2", (d: any) => d.target.x)
        .attr("y2", (d: any) => d.target.y);

      node
        .attr("cx", (d: any) => d.x)
        .attr("cy", (d: any) => d.y);

      labels
        .attr("x", (d: any) => d.x)
        .attr("y", (d: any) => d.y);
    });

    // Optional: Initial zoom out to fit long traces
    svg.call(zoom.transform as any, d3.zoomIdentity.translate(50, height / 2).scale(0.6));

    return () => simulation.stop();
  }, [data]);

  return (
    <div style={{ width: '100%', overflow: 'hidden', cursor: 'move' }}>
      <div style={{ fontSize: '12px', color: '#666', marginBottom: '4px' }}>
        🖱️ Scroll to Zoom | Drag Background to Pan | Drag Nodes to Move
      </div>
      <svg 
        ref={svgRef} 
        width="100%" 
        height="500" 
        style={{ 
          border: '1px solid #ddd', 
          borderRadius: '8px', 
          background: '#fafafa' 
        }} 
      />
    </div>
  );
};