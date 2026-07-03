"use client"

import { useMemo } from "react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts"
import { BarChart3, LineChart as LineIcon, PieChart as PieIcon } from "lucide-react"

// Convert a value to a finite number, or null if not numeric.
function asNumber(value: any): number | null {
  if (value === null || value === undefined || value === "") return null
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (typeof value === "bigint") return Number(value)
  if (typeof value === "string") {
    const s = value.trim().replace(/n$/, "")
    if (!/^-?\d+(\.\d+)?$/.test(s)) return null
    const n = Number(s)
    return Number.isFinite(n) ? n : null
  }
  return null
}

// Cheap heuristic — does this string look like a date?
function looksLikeDate(value: any): boolean {
  if (value instanceof Date) return true
  if (typeof value !== "string") return false
  const v = value.trim()
  if (v.length < 6) return false
  // Match common formats: 2024-05-12, 2024/05/12, 2024-05-12T..., May 12 2024
  return (
    /^\d{4}[-/]\d{1,2}([-/]\d{1,2})?(T\d{2}:\d{2})?/.test(v) ||
    /^\d{1,2}[-/]\d{1,2}[-/]\d{4}/.test(v)
  )
}

// Convert a string/Date to a sortable epoch ms, or null.
function toEpochMs(value: any): number | null {
  if (value instanceof Date) return value.getTime()
  if (typeof value !== "string") return null
  const t = new Date(value).getTime()
  return Number.isFinite(t) ? t : null
}

function humanize(name: string): string {
  if (!name) return ""
  return name
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim()
}

// shortDate moved inside ResultChart to use formatDate from useFormatting

// Color palette — accessible, easy to distinguish.
const PALETTE = [
  "#3b82f6", // blue
  "#10b981", // emerald
  "#f59e0b", // amber
  "#8b5cf6", // violet
  "#ef4444", // red
  "#06b6d4", // cyan
  "#ec4899", // pink
  "#84cc16", // lime
  "#f97316", // orange
  "#14b8a6", // teal
]

interface ChartPlan {
  type: "bar" | "line" | "pie"
  xColumn: string
  yColumns: string[]
}

function detectChart(
  rows: any[],
  columns: string[]
): ChartPlan | null {
  // Avoid pathological cases.
  if (!rows || rows.length < 2 || rows.length > 100) return null
  if (!columns || columns.length < 2) return null

  // Sample first ~12 values per column to classify.
  const sample = rows.slice(0, 12)
  const numericCols: string[] = []
  const dateCols: string[] = []
  const categoricalCols: string[] = []

  for (const col of columns) {
    const values = sample.map((r) => r?.[col]).filter((v) => v !== null && v !== undefined && v !== "")
    if (values.length === 0) continue

    const allNumeric = values.every((v) => asNumber(v) !== null)
    if (allNumeric) {
      numericCols.push(col)
      continue
    }
    const allDate = values.every((v) => looksLikeDate(v))
    if (allDate) {
      dateCols.push(col)
      continue
    }
    categoricalCols.push(col)
  }

  if (numericCols.length === 0) return null

  // Prefer a date axis when present → line chart over time.
  if (dateCols.length > 0) {
    return { type: "line", xColumn: dateCols[0], yColumns: numericCols.slice(0, 3) }
  }

  // Otherwise need a categorical axis.
  if (categoricalCols.length === 0) return null

  // Small composition (2–8 rows, single numeric column) → pie. More rows → bar.
  if (rows.length <= 8 && numericCols.length === 1) {
    return { type: "pie", xColumn: categoricalCols[0], yColumns: numericCols.slice(0, 1) }
  }
  return { type: "bar", xColumn: categoricalCols[0], yColumns: numericCols.slice(0, 3) }
}

interface ResultChartProps {
  rows: any[]
  columns: string[]
}

export function ResultChart({ rows, columns }: ResultChartProps) {
  const { formatDate } = useFormatting()
  function shortDate(value: any): string {
    const d = new Date(value)
    if (!Number.isFinite(d.getTime())) return String(value)
    return formatDate(d.toISOString())
  }
  const plan = useMemo(() => detectChart(rows, columns), [rows, columns])

  // Build chart-friendly data once we have a plan.
  const data = useMemo(() => {
    if (!plan) return [] as any[]
    if (plan.type === "line") {
      return [...rows]
        .map((r) => {
          const epoch = toEpochMs(r?.[plan.xColumn])
          const out: any = { __epoch: epoch ?? 0, label: shortDate(r?.[plan.xColumn]) }
          for (const y of plan.yColumns) out[y] = asNumber(r?.[y]) ?? 0
          return out
        })
        .sort((a, b) => a.__epoch - b.__epoch)
    }
    return rows.map((r) => {
      const out: any = { label: String(r?.[plan.xColumn] ?? "") }
      for (const y of plan.yColumns) out[y] = asNumber(r?.[y]) ?? 0
      return out
    })
  }, [plan, rows])

  if (!plan) return null

  const ChartIcon = plan.type === "bar" ? BarChart3 : plan.type === "line" ? LineIcon : PieIcon
  const title =
    plan.type === "bar"
      ? "Comparison"
      : plan.type === "line"
        ? "Trend over time"
        : "Composition"

  return (
    <div className="bg-white border rounded-lg p-3 md:p-4 mb-4 shadow-sm">
      <div className="flex items-center gap-2 mb-2">
        <ChartIcon className="h-4 w-4 text-blue-600" />
        <h3 className="text-sm font-semibold text-gray-700">{title}</h3>
        <span className="text-xs text-muted-foreground">
          ({humanize(plan.xColumn)} × {plan.yColumns.map(humanize).join(", ")})
        </span>
      </div>
      <div style={{ width: "100%", height: 260 }}>
        <ResponsiveContainer width="100%" height="100%">
          {plan.type === "line" ? (
            <LineChart data={data} margin={{ top: 8, right: 24, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ fontSize: 12 }} />
              {plan.yColumns.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
              {plan.yColumns.map((y, i) => (
                <Line
                  key={y}
                  type="monotone"
                  dataKey={y}
                  name={humanize(y)}
                  stroke={PALETTE[i % PALETTE.length]}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          ) : plan.type === "bar" ? (
            <BarChart data={data} margin={{ top: 8, right: 24, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={0} angle={data.length > 8 ? -25 : 0} textAnchor={data.length > 8 ? "end" : "middle"} height={data.length > 8 ? 60 : 30} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ fontSize: 12 }} />
              {plan.yColumns.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
              {plan.yColumns.map((y, i) => (
                <Bar
                  key={y}
                  dataKey={y}
                  name={humanize(y)}
                  fill={PALETTE[i % PALETTE.length]}
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          ) : (
            <PieChart>
              <Pie
                data={data}
                dataKey={plan.yColumns[0]}
                nameKey="label"
                cx="50%"
                cy="50%"
                outerRadius={90}
                label={(e: any) => `${e.label}: ${Number(e[plan.yColumns[0]]).toLocaleString()}`}
                labelLine={false}
                isAnimationActive={false}
              >
                {data.map((_, i) => (
                  <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ fontSize: 12 }} />
            </PieChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  )
}
