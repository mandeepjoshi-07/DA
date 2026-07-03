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
}

interface DuctTreeProps {
  ductData: DuctData[]
}

const DuctTree: React.FC<DuctTreeProps> = ({ ductData }) => {
  const svgRef = useRef<SVGSVGElement>(null)
  const [zoomLevel, setZoomLevel] = useState(1)

  useEffect(() => {
    if (!ductData || ductData.length === 0 || !svgRef.current) return

    const width = window.innerWidth - 80
    const height = 600

    // Clear previous SVG content
    d3.select(svgRef.current).selectAll("*").remove()

    // Create SVG with zoom behavior
    const svg = d3
      .select(svgRef.current)
      .attr("width", width)
      .attr("height", height)
      .style("border", "none")

    // Create a group for the zoom container
    const g = svg.append("g")

    // Create zoom behavior
    const zoom = d3.zoom()
      .scaleExtent([0.1, 3]) // Min and max zoom levels
      .on("zoom", (event) => {
        g.attr("transform", event.transform)
        setZoomLevel(event.transform.k)
      })

    // Apply zoom to SVG
    svg.call(zoom as any)

    // Create a combined hierarchy for all ductData
    // If there's only one duct system, don't add a root wrapper
    const combinedData = ductData.length === 1 
      ? ductData[0]
      : {
          id: "root",
          name: "Duct Systems",
          children: ductData
        }
    
    const root = d3.hierarchy(combinedData, (d: any) => d.children)
    const treeLayout = d3
      .tree()
      .separation(function (a, b) {
        return a.parent == b.parent ? 1 : 1.25
      })
      .size([height - 100, width - 160]) // Swap width and height for horizontal layout

    treeLayout(root as any)

    // Links as pipes with airflow text
    g.selectAll(".link")
      .data(root.links())
      .enter()
      .append("path")
      .attr("class", "link")
      .attr(
        "d",
        (d: any) =>
          `M${d.source.y + 15},${d.source.x + 25} C${d.source.y + 100},${
            d.source.x + 25
          } ${d.target.y - 100},${d.target.x + 25} ${d.target.y + 15},${
            d.target.x + 25
          }`
      )
      .style("fill", "none")
      .style("margin", "10")
      .style("stroke", "#8da0cb")
      .style("stroke-width", 20)
      .style("stroke-linecap", "round")
      .style("stroke-opacity", 0.6)
      .attr("id", (d: any, i: number) => `link-path-${i}`)

    // Airflow text along the path
    g.selectAll(".airflow-text")
      .data(root.links())
      .enter()
      .append("text")
      .append("textPath")
      .attr("class", "airflow-text")
      .attr("href", (d: any, i: number) => `#link-path-${i}`)
      .attr("startOffset", "50%")
      .style("fill", "black")
      .style("font-size", "12px")
      .style("margin", "10")
      .text((d: any) => {
        if (d.target.data.id === "root") {
          return `System Root`
        }
        return `${d.target.data.airQuantity || 'N/A'} CFM ---->`
      })

    // Nodes
    const nodes = g
      .selectAll(".node")
      .data(root.descendants())
      .enter()
      .append("g")
      .attr("class", "node")
      .attr("transform", (d: any) => `translate(${d.y},${d.x})`) // Swap x and y for horizontal

    nodes
      .append("rect")
      .attr("width", (d: any) => d.data.id === "root" ? 120 : 75)
      .attr("height", (d: any) => d.data.id === "root" ? 40 : 30)
      .style("fill", (d: any) => d.data.id === "root" ? "#2c3e50" : "steelblue")
      .style("stroke", "#333")
      .style("stroke-width", 2)
      .style("margin-left", "10px")
      .style("margin-right", "10px")
      .on("mouseover", (event: any, d: any) => {
        if (d.data.id === "root") {
          d3.select("#tooltip")
            .style("left", `${event.pageX + 10}px`)
            .style("top", `${event.pageY + 10}px`)
            .style("opacity", 1)
            .style("cursor", "pointer")
            .html(`Duct System Root<br/>Total Branches: ${d.children?.length || 0}`)
        } else {
          d3.select("#tooltip")
            .style("left", `${event.pageX + 10}px`)
            .style("top", `${event.pageY + 10}px`)
            .style("opacity", 1)
            .style("cursor", "pointer")
            .html(
              `Name: ${d.data.name}<br>Diameter: ${d.data.diaMeter || 'N/A'}<br>Height: ${d.data.height || 'N/A'}<br>Airflow: ${d.data.airQuantity || 'N/A'}<br>Friction Loss: ${d.data.frictionLoss || 'N/A'}`
            )
        }
      })
      .on("mouseout", () => {
        d3.select("#tooltip").style("opacity", 0)
      })

    nodes
      .style("margin", "10px")
      .append("text")
      .attr("dy", (d: any) => d.data.id === "root" ? 20 : 15)
      .attr("dx", 5)
      .style("fill", "white")
      .style("font-size", (d: any) => d.data.id === "root" ? "14px" : "12px")
      .style("font-weight", (d: any) => d.data.id === "root" ? "bold" : "normal")
      .style("margin", "10px")
      .text((d: any) => d.data.name)

    // Add zoom controls
    const zoomControls = svg.append("g").attr("class", "zoom-controls")

    // Zoom in button
    zoomControls
      .append("circle")
      .attr("cx", width - 50)
      .attr("cy", 50)
      .attr("r", 20)
      .style("fill", "#4a90e2")
      .style("stroke", "#333")
      .style("stroke-width", 2)
      .style("cursor", "pointer")
      .on("click", () => {
        svg.transition().call(zoom.scaleBy as any, 1.5)
      })

    zoomControls
      .append("text")
      .attr("x", width - 50)
      .attr("y", 55)
      .attr("text-anchor", "middle")
      .style("fill", "white")
      .style("font-size", "16px")
      .style("font-weight", "bold")
      .style("pointer-events", "none")
      .text("+")

    // Zoom out button
    zoomControls
      .append("circle")
      .attr("cx", width - 50)
      .attr("cy", 90)
      .attr("r", 20)
      .style("fill", "#e74c3c")
      .style("stroke", "#333")
      .style("stroke-width", 2)
      .style("cursor", "pointer")
      .on("click", () => {
        svg.transition().call(zoom.scaleBy as any, 0.75)
      })

    zoomControls
      .append("text")
      .attr("x", width - 50)
      .attr("y", 95)
      .attr("text-anchor", "middle")
      .style("fill", "white")
      .style("font-size", "16px")
      .style("font-weight", "bold")
      .style("pointer-events", "none")
      .text("-")

    // Reset zoom button
    zoomControls
      .append("circle")
      .attr("cx", width - 50)
      .attr("cy", 130)
      .attr("r", 20)
      .style("fill", "#27ae60")
      .style("stroke", "#333")
      .style("stroke-width", 2)
      .style("cursor", "pointer")
      .on("click", () => {
        svg.transition().call(zoom.transform as any, d3.zoomIdentity)
      })

    zoomControls
      .append("text")
      .attr("x", width - 50)
      .attr("y", 135)
      .attr("text-anchor", "middle")
      .style("fill", "white")
      .style("font-size", "12px")
      .style("font-weight", "bold")
      .style("pointer-events", "none")
      .text("R")

    // Zoom level indicator
    zoomControls
      .append("rect")
      .attr("x", width - 80)
      .attr("y", 170)
      .attr("width", 60)
      .attr("height", 30)
      .style("fill", "rgba(0,0,0,0.7)")
      .style("stroke", "#333")
      .style("stroke-width", 1)

    zoomControls
      .append("text")
      .attr("x", width - 50)
      .attr("y", 190)
      .attr("text-anchor", "middle")
      .style("fill", "white")
      .style("font-size", "12px")
      .style("pointer-events", "none")
      .text(`${Math.round(zoomLevel * 100)}%`)

    // Update zoom level indicator
    const updateZoomIndicator = () => {
      zoomControls.select("text:last-child").text(`${Math.round(zoomLevel * 100)}%`)
    }

    // Override the zoom callback to update indicator
    zoom.on("zoom", (event) => {
      g.attr("transform", event.transform)
      setZoomLevel(event.transform.k)
      updateZoomIndicator()
    })

  }, [ductData])

  return (
    <div className="relative">
      <svg ref={svgRef}></svg>
      <div
        id="tooltip"
        style={{
          position: "absolute",
          padding: "10px",
          backgroundColor: "rgba(0, 0, 0, 0.7)",
          color: "white",
          borderRadius: "5px",
          pointerEvents: "none",
          opacity: 0,
          zIndex: 1000,
        }}
      ></div>
      <div className="absolute top-4 left-4 bg-white bg-opacity-90 p-2 rounded-lg shadow-md">
        <p className="text-sm text-gray-700">
          <strong>Duct Tree Visualization</strong><br/>
          <span className="text-xs text-gray-600">
            Showing {ductData.length} duct system{ductData.length !== 1 ? 's' : ''}
          </span><br/><br/>
          <strong>Controls:</strong><br/>
          • Mouse wheel: Zoom in/out<br/>
          • Drag: Pan around<br/>
          • Right side buttons: Zoom controls<br/>
          • Hover over nodes for details
        </p>
      </div>
    </div>
  )
}

export default DuctTree
