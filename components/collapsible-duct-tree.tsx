"use client"
import React, { useEffect, useRef, useState } from "react"
import * as d3 from "d3"

interface DuctData {
  id: string
  name: string
  children?: DuctData[]
  airQuantity?: number
  diaMeter?: number
  height?: number
  frictionLoss?: number
  velocity?: number
  width?: number
  flowArea?: number
}

interface CollapsibleDuctTreeProps {
  ductData: DuctData[]
  onNodeClick?: (node: DuctData) => void
}

const CollapsibleDuctTree: React.FC<CollapsibleDuctTreeProps> = ({ ductData, onNodeClick }) => {
  const svgRef = useRef<SVGSVGElement>(null)
  const [zoomLevel, setZoomLevel] = useState(1)
  const [collapsedNodes, setCollapsedNodes] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!ductData || ductData.length === 0 || !svgRef.current) return

    const width = window.innerWidth - 100
    const height = 900

    // Clear previous SVG content
    d3.select(svgRef.current).selectAll("*").remove()

    // Create SVG with zoom behavior
    const svg = d3
      .select(svgRef.current)
      .attr("width", width)
      .attr("height", height)
      .style("border", "1px solid #e0e0e0")
      .style("border-radius", "8px")

    // Create a group for the zoom container
    const g = svg.append("g")

    // Create zoom behavior
    const zoom = d3.zoom()
      .scaleExtent([0.1, 3])
      .on("zoom", (event) => {
        g.attr("transform", event.transform)
        setZoomLevel(event.transform.k)
      })

    // Apply zoom to SVG
    svg.call(zoom as any)

    // Create a combined hierarchy for all ductData
    const combinedData = ductData.length === 1 
      ? ductData[0]
      : {
          id: "root",
          name: "Duct Systems",
          children: ductData
        }

    const root = d3.hierarchy(combinedData, (d: any) => d.children)
    
    // Add collapsed state to nodes
    root.each((d: any) => {
      d._children = d.children
      if (collapsedNodes.has(d.data.id)) {
        d.children = null
      }
    })

    const treeLayout = d3
      .tree()
      .separation(function (a, b) {
        return a.parent == b.parent ? 2.5 : 4.0
      })
      .size([height - 200, width - 300])

    treeLayout(root as any)

    // Update function for transitions
    const update = (source: any) => {
      const treeData = treeLayout(root as any)
      const nodes = treeData.descendants()
      const links = treeData.links()

      // Update links
      const link = g.selectAll(".link")
        .data(links, (d: any) => d.target.data.id)

      // Remove old links
      link.exit().remove()

      // Add new links
      const linkEnter = link.enter()
        .append("path")
        .attr("class", "link")
        .style("fill", "none")
        .style("stroke", "#8da0cb")
        .style("stroke-width", 3)
        .style("stroke-linecap", "round")
        .style("stroke-opacity", 0.6)

       // Update all links
       link.merge(linkEnter as any)
         .attr("d", (d: any) => {
           const sourceX = d.source.y + 40
           const sourceY = d.source.x + 15
           const targetX = d.target.y + 40
           const targetY = d.target.x + 15
           
           return `M${sourceX},${sourceY} C${sourceX + 60},${sourceY} ${targetX - 60},${targetY} ${targetX},${targetY}`
         })

      // Update nodes
      const node = g.selectAll(".node")
        .data(nodes, (d: any) => d.data.id)

      // Remove old nodes
      node.exit().remove()

      // Add new nodes
      const nodeEnter = node.enter()
        .append("g")
        .attr("class", "node")
        .attr("transform", (d: any) => `translate(${d.y},${d.x})`)
        .style("cursor", "pointer")

       // Add rectangles
       nodeEnter.append("rect")
         .attr("width", (d: any) => d.data.id === "root" ? 160 : 120)
         .attr("height", (d: any) => d.data.id === "root" ? 60 : 50)
         .attr("rx", 10)
         .attr("ry", 10)
         .attr("x", -10)
         .attr("y", -10)
         .style("fill", (d: any) => {
           if (d.data.id === "root") return "#2c3e50"
           return d.children ? "#3498db" : "#e74c3c"
         })
         .style("stroke", "#333")
         .style("stroke-width", 2)
         .style("margin", "15px")
        .on("click", (event: any, d: any) => {
          if (d.children) {
            d._children = d.children
            d.children = null
            setCollapsedNodes(prev => new Set([...prev, d.data.id]))
          } else if (d._children) {
            d.children = d._children
            d._children = null
            setCollapsedNodes(prev => {
              const newSet = new Set(prev)
              newSet.delete(d.data.id)
              return newSet
            })
          }
          
          if (onNodeClick) {
            onNodeClick(d.data)
          }
          
          update(d)
        })
        .on("mouseover", (event: any, d: any) => {
          d3.select(event.currentTarget)
            .style("fill", d.data.id === "root" ? "#34495e" : d.children ? "#2980b9" : "#c0392b")
          
          // Show tooltip
          d3.select("#collapsible-tooltip")
            .style("left", `${event.pageX + 10}px`)
            .style("top", `${event.pageY + 10}px`)
            .style("opacity", 1)
            .html(`
              <div style="font-weight: bold; margin-bottom: 5px;">${d.data.name}</div>
              ${d.data.airQuantity ? `<div>Air Flow: ${d.data.airQuantity} CFM</div>` : ''}
              ${d.data.diaMeter ? `<div>Diameter: ${d.data.diaMeter} in</div>` : ''}
              ${d.data.height ? `<div>Height: ${d.data.height} in</div>` : ''}
              ${d.data.width ? `<div>Width: ${d.data.width} in</div>` : ''}
              ${d.data.frictionLoss ? `<div>Friction Loss: ${d.data.frictionLoss}</div>` : ''}
              ${d.data.velocity ? `<div>Velocity: ${d.data.velocity} FPM</div>` : ''}
              ${d.data.flowArea ? `<div>Flow Area: ${d.data.flowArea} sq ft</div>` : ''}
              ${d.children ? '<div style="margin-top: 5px; font-style: italic;">Click to collapse</div>' : ''}
              ${d._children ? '<div style="margin-top: 5px; font-style: italic;">Click to expand</div>' : ''}
            `)
        })
        .on("mouseout", (event: any, d: any) => {
          d3.select(event.currentTarget)
            .style("fill", d.data.id === "root" ? "#2c3e50" : d.children ? "#3498db" : "#e74c3c")
          
          d3.select("#collapsible-tooltip").style("opacity", 0)
        })

       // Add text
       nodeEnter.append("text")
         .attr("dy", (d: any) => d.data.id === "root" ? 30 : 25)
         .attr("dx", 3)
         .style("fill", "white")
         .style("font-size", (d: any) => d.data.id === "root" ? "15px" : "12px")
         .style("font-weight", (d: any) => d.data.id === "root" ? "bold" : "normal")
         .text((d: any) => d.data.name)

       // Add expand/collapse indicators
       nodeEnter.append("text")
         .attr("dy", (d: any) => d.data.id === "root" ? 30 : 25)
         .attr("dx", (d: any) => d.data.id === "root" ? 135 : 95)
         .style("fill", "white")
         .style("font-size", "14px")
         .style("font-weight", "bold")
         .text((d: any) => {
           if (d.children) return "−"
           if (d._children) return "+"
           return ""
         })

      // Update all nodes
      node.merge(nodeEnter as any)
        .transition()
        .duration(750)
        .attr("transform", (d: any) => `translate(${d.y},${d.x})`)

       // Update links
       link.merge(linkEnter as any) 
         .transition()
         .duration(750)
         .attr("d", (d: any) => {
           const sourceX = d.source.y + 40
           const sourceY = d.source.x + 15
           const targetX = d.target.y + 40
           const targetY = d.target.x + 15
           
           return `M${sourceX},${sourceY} C${sourceX + 60},${sourceY} ${targetX - 60},${targetY} ${targetX},${targetY}`
         })
    }

    // Initial render
    update(root)

     // Add zoom controls
     const zoomControls = svg.append("g").attr("class", "zoom-controls")

     // Zoom in button
     zoomControls
       .append("circle")
       .attr("cx", width - 70)
       .attr("cy", 60)
       .attr("r", 22)
      .style("fill", "#4a90e2")
      .style("stroke", "#333")
      .style("stroke-width", 2)
      .style("cursor", "pointer")
      .on("click", () => {
        svg.transition().call(zoom.scaleBy as any, 1.5)
      })

     zoomControls
       .append("text")
       .attr("x", width - 70)
       .attr("y", 67)
       .attr("text-anchor", "middle")
       .style("fill", "white")
       .style("font-size", "18px")
       .style("font-weight", "bold")
       .style("pointer-events", "none")
       .text("+")

     // Zoom out button
     zoomControls
       .append("circle")
       .attr("cx", width - 70)
       .attr("cy", 100)
       .attr("r", 22)
      .style("fill", "#e74c3c")
      .style("stroke", "#333")
      .style("stroke-width", 2)
      .style("cursor", "pointer")
      .on("click", () => {
        svg.transition().call(zoom.scaleBy as any, 0.75)
      })

     zoomControls
       .append("text")
       .attr("x", width - 70)
       .attr("y", 107)
       .attr("text-anchor", "middle")
       .style("fill", "white")
       .style("font-size", "18px")
       .style("font-weight", "bold")
       .style("pointer-events", "none")
       .text("−")

     // Reset zoom button
     zoomControls
       .append("circle")
       .attr("cx", width - 70)
       .attr("cy", 140)
       .attr("r", 22)
      .style("fill", "#27ae60")
      .style("stroke", "#333")
      .style("stroke-width", 2)
      .style("cursor", "pointer")
      .on("click", () => {
        svg.transition().call(zoom.transform as any, d3.zoomIdentity)
      })

     zoomControls
       .append("text")
       .attr("x", width - 70)
       .attr("y", 147)
       .attr("text-anchor", "middle")
       .style("fill", "white")
       .style("font-size", "14px")
       .style("font-weight", "bold")
       .style("pointer-events", "none")
       .text("R")

     // Zoom level indicator
     zoomControls
       .append("rect")
       .attr("x", width - 100)
       .attr("y", 180)
       .attr("width", 70)
       .attr("height", 35)
      .style("fill", "rgba(0,0,0,0.7)")
      .style("stroke", "#333")
      .style("stroke-width", 1)

     zoomControls
       .append("text")
       .attr("x", width - 65)
       .attr("y", 200)
       .attr("text-anchor", "middle")
       .style("fill", "white")
       .style("font-size", "13px")
       .style("pointer-events", "none")
       .text(`${Math.round(zoomLevel * 100)}%`)

  }, [ductData, collapsedNodes, onNodeClick])

  return (
    <div className="relative">
      <svg ref={svgRef}></svg>
      <div
        id="collapsible-tooltip"
        style={{
          position: "absolute",
          padding: "10px",
          backgroundColor: "rgba(0, 0, 0, 0.8)",
          color: "white",
          borderRadius: "8px",
          pointerEvents: "none",
          opacity: 0,
          zIndex: 1000,
          fontSize: "12px",
          maxWidth: "200px",
          boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)"
        }}
      ></div>
       <div className="absolute top-6 left-6 bg-white bg-opacity-95 p-4 rounded-lg shadow-lg">
         <p className="text-sm text-gray-700">
           <strong>Collapsible Duct Tree</strong><br/>
           <span className="text-xs text-gray-600">
             Showing {ductData.length} duct system{ductData.length !== 1 ? 's' : ''}
           </span><br/><br/>
           <strong>Controls:</strong><br/>
           • Click nodes to expand/collapse<br/>
           • Mouse wheel: Zoom in/out<br/>
           • Drag: Pan around<br/>
           • Right side buttons: Zoom controls<br/>
           • Hover over nodes for details
         </p>
       </div>
    </div>
  )
}

export default CollapsibleDuctTree
