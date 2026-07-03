"use client"

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, PieChart, Pie, Legend,
} from "recharts"
import type { AbcChartDataPoint } from "@/lib/inventory/abc-analysis"

interface AbcDistributionChartProps {
  data: AbcChartDataPoint[]
  formatCurrency?: (value: number) => string
}

const CLASS_COLORS: Record<string, string> = {
  A: "#ef4444",
  B: "#eab308",
  C: "#22c55e",
}

const CLASS_LABELS: Record<string, string> = {
  A: "Class A — High Value",
  B: "Class B — Moderate",
  C: "Class C — Low Value",
}

// ─── Bar chart tooltip ────────────────────────────────────────────────────────
function BarTooltip({ active, payload, label, formatCurrency }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border bg-white p-3 shadow-md text-xs space-y-1">
      <p className="font-semibold text-sm">Class {label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.fill }}>
          {p.dataKey === "itemCount"
            ? `Items: ${p.value}`
            : `Value: ${formatCurrency ? formatCurrency(p.value) : p.value}`}
        </p>
      ))}
    </div>
  )
}

// ─── Pie chart custom label ───────────────────────────────────────────────────
function PieLabel({ cx, cy, midAngle, innerRadius, outerRadius, percent, name }: any) {
  if (percent < 0.04) return null
  const RADIAN = Math.PI / 180
  const radius = innerRadius + (outerRadius - innerRadius) * 0.55
  const x = cx + radius * Math.cos(-midAngle * RADIAN)
  const y = cy + radius * Math.sin(-midAngle * RADIAN)
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight="bold">
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  )
}

// ─── Pie tooltip ──────────────────────────────────────────────────────────────
function PieTooltip({ active, payload, formatCurrency }: any) {
  if (!active || !payload?.length) return null
  const d = payload[0]
  return (
    <div className="rounded-lg border bg-white p-3 shadow-md text-xs space-y-1">
      <p className="font-semibold text-sm" style={{ color: d.payload.fill }}>{CLASS_LABELS[d.name]}</p>
      <p>Items: <span className="font-medium">{d.payload.itemCount}</span></p>
      <p>Value: <span className="font-medium">{formatCurrency ? formatCurrency(d.value) : d.value}</span></p>
      <p>Share: <span className="font-medium">{d.payload.valuePercent.toFixed(1)}%</span></p>
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────
export function AbcDistributionChart({ data, formatCurrency }: AbcDistributionChartProps) {
  const isEmpty = !data || data.length === 0 || data.every(d => d.itemCount === 0 && d.totalValue === 0)

  if (isEmpty) {
    return (
      <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
        No data to display
      </div>
    )
  }

  const pieData = data.map(d => ({
    ...d,
    name: d.class,
    value: d.totalValue,
    fill: CLASS_COLORS[d.class],
  }))

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">

      {/* ── Bar Chart ── */}
      <div className="rounded-lg border bg-white p-4">
        <p className="text-sm font-semibold text-muted-foreground mb-3">Item Count by Class</p>
        <div style={{ width: "100%", height: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="class" tickFormatter={v => `Class ${v}`} tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip content={<BarTooltip formatCurrency={formatCurrency} />} />
              <Bar dataKey="itemCount" name="Items" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                {data.map(entry => (
                  <Cell key={entry.class} fill={CLASS_COLORS[entry.class]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Pie Chart ── */}
      <div className="rounded-lg border bg-white p-4">
        <p className="text-sm font-semibold text-muted-foreground mb-3">Value Distribution by Class</p>
        <div style={{ width: "100%", height: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="45%"
                outerRadius={80}
                labelLine={false}
                label={PieLabel}
                isAnimationActive={false}
              >
                {pieData.map(entry => (
                  <Cell key={entry.class} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip content={<PieTooltip formatCurrency={formatCurrency} />} />
              <Legend
                formatter={(value) => (
                  <span className="text-xs text-gray-700">{CLASS_LABELS[value] ?? value}</span>
                )}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

    </div>
  )
}
