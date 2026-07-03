"use client"

import { useEffect, useMemo, useState } from "react"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import Link from "next/link"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  ArrowLeft,
  TrendingUp,
  CheckCircle,
  Clock,
  AlertTriangle,
  DollarSign,
  FolderKanban,
  Trophy,
} from "lucide-react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts"
import api from "@/lib/axios"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { toast } from "sonner"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { DatePicker } from "@/components/ui/date-picker"

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-border bg-popover text-popover-foreground shadow-md px-3 py-2 text-xs">
      {label && <p className="font-semibold text-foreground mb-1">{label}</p>}
      {payload.map((entry: any, i: number) => (
        <p key={i} className="flex items-center gap-1.5 text-muted-foreground">
          <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: entry.color ?? entry.fill }} />
          <span>{entry.name}:</span>
          <span className="font-semibold text-foreground">{entry.value}</span>
        </p>
      ))}
    </div>
  )
}

interface AnalyticsData {
  range: { from: string; to: string }
  summary: {
    totalAll: number
    totalRange: number
    today: number
    week: number
    month: number
    activeInRange: number
    completedAll: number
    completedInRange: number
    cancelledInRange: number
    overdue: number
    avgCompletionDays: number | null
    pipelineBudget: number
    completedBudget: number
  }
  byStatus: { key: string; count: number }[]
  byPriority: { key: string; count: number }[]
  byProjectType: { key: string; count: number }[]
  trend: { date: string; count: number }[]
  topManagers: {
    managerId: string | null
    name: string
    total: number
    completed: number
    completionRate: number
  }[]
  largest: {
    id: string
    name: string
    clientName: string
    budget: number | null
    status: string
  } | null
  recentCompletions: {
    id: string
    name: string
    clientName: string
    budget: number | null
    completedAt: string
    startDate: string | null
    endDate: string | null
  }[]
}

const STATUS_COLORS: Record<string, string> = {
  pending: "#94a3b8",
  Pending: "#94a3b8",
  "in progress": "#3b82f6",
  "In Progress": "#3b82f6",
  in_progress: "#3b82f6",
  completed: "#22c55e",
  Completed: "#22c55e",
  "on hold": "#eab308",
  "On Hold": "#eab308",
  on_hold: "#eab308",
  cancelled: "#ef4444",
  Cancelled: "#ef4444",
}

const PRIORITY_COLORS: Record<string, string> = {
  low: "#22c55e",
  medium: "#eab308",
  high: "#f97316",
  urgent: "#ef4444",
}

const PALETTE = [
  "#6366f1", "#06b6d4", "#10b981", "#f59e0b", "#ec4899",
  "#8b5cf6", "#14b8a6", "#ef4444", "#84cc16", "#3b82f6",
]

function todayISO() {
  return new Date().toISOString().slice(0, 10)
}
function daysAgoISO(days: number) {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toISOString().slice(0, 10)
}

function titleize(s: string) {
  if (!s) return ""
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
}

export default function ProjectReportsPage() {
  const { formatCurrencyShort, formatDate } = useFormatting()

  const [dateFrom, setDateFrom] = useState(daysAgoISO(89))
  const [dateTo, setDateTo] = useState(todayISO())
  const [activePreset, setActivePreset] = useState<number | null>(90)
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchAnalytics = async (from: string, to: string, signal?: AbortSignal) => {
    try {
      setLoading(true)
      const params = new URLSearchParams({ dateFrom: from, dateTo: to })
      const response = await api.get(`/api/projects/analytics?${params.toString()}`, {
        signal,
      } as any)
      if (response.data?.success) {
        setData(response.data.data)
      } else {
        toast.error(response.data?.error || "Failed to load analytics")
      }
    } catch (error: any) {
      if (error?.name === "CanceledError" || error?.code === "ERR_CANCELED") return
      toast.error(error?.response?.data?.error || "Failed to load analytics")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    fetchAnalytics(dateFrom, dateTo, controller.signal)
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateFrom, dateTo])

  const applyPreset = (days: number) => {
    setDateFrom(daysAgoISO(days - 1))
    setDateTo(todayISO())
    setActivePreset(days)
  }

  const statusChartData = useMemo(
    () =>
      (data?.byStatus ?? []).map((d, i) => ({
        ...d,
        label: titleize(d.key),
        fill: STATUS_COLORS[d.key] ?? PALETTE[i % PALETTE.length],
      })),
    [data]
  )
  const priorityChartData = useMemo(
    () =>
      (data?.byPriority ?? []).map((d) => ({
        ...d,
        label: titleize(d.key),
        fill: PRIORITY_COLORS[d.key] ?? "#94a3b8",
      })),
    [data]
  )
  const projectTypeChartData = useMemo(
    () =>
      (data?.byProjectType ?? [])
        .map((d, i) => ({ ...d, label: d.key, fill: PALETTE[(i + 3) % PALETTE.length] }))
        .sort((a, b) => b.count - a.count),
    [data]
  )
  const trendChartData = useMemo(
    () =>
      (data?.trend ?? []).map((d) => ({
        date: d.date,
        label: formatDate(d.date),
        count: d.count,
      })),
    [data]
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/projects">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-bold tracking-tight">Reports & Analytics</h1>
              <PageInfoTooltip pageKey="projects-reports" />
            </div>
            <p className="text-muted-foreground">
              Track delivery health, completion velocity, and project pipeline value.
            </p>
          </div>
        </div>
      </div>

      {/* Date Range */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1">
              <Label className="text-xs text-muted-foreground">From</Label>
              <DatePicker
                value={dateFrom ? new Date(dateFrom + "T12:00:00") : undefined}
                onChange={(d) => { setDateFrom(d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : ""); setActivePreset(null) }}
                disabled={dateTo ? (d) => d > new Date(dateTo + "T23:59:59") : undefined}
                buttonClassName="w-[160px] h-9 text-sm"
                fullWidth={false}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-xs text-muted-foreground">To</Label>
              <DatePicker
                value={dateTo ? new Date(dateTo + "T12:00:00") : undefined}
                onChange={(d) => { setDateTo(d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : ""); setActivePreset(null) }}
                disabled={(d) => { const t = new Date(); t.setHours(23, 59, 59, 999); return (dateFrom ? d < new Date(dateFrom + "T00:00:00") : false) || d > t }}
                buttonClassName="w-[160px] h-9 text-sm"
                fullWidth={false}
              />
            </div>
            <div className="flex items-center gap-2 ml-1">
              {([7, 30, 90, 365] as const).map((days) => (
                <Button
                  key={days}
                  size="sm"
                  onClick={() => applyPreset(days)}
                  variant={activePreset === days ? "default" : "outline"}
                  className={activePreset === days
                    ? "bg-primary text-primary-foreground shadow-md font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                  }
                >
                  {days === 365 ? "1 year" : `${days} days`}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      ) : !data ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No analytics data available.
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Summary */}
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <Card className="flex flex-col">
              <CardHeader className="pb-2 flex-1">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <FolderKanban className="h-4 w-4 text-blue-600 shrink-0" />
                  Projects (in range)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{data.summary.totalRange}</div>
                <p className="text-xs text-muted-foreground">Lifetime: {data.summary.totalAll}</p>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader className="pb-2 flex-1">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-sky-600 shrink-0" />
                  Today / Week / Month
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {data.summary.today}
                  <span className="text-sm font-normal text-muted-foreground"> / {data.summary.week} / {data.summary.month}</span>
                </div>
                <p className="text-xs text-muted-foreground">New projects created</p>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader className="pb-2 flex-1">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-600 shrink-0" />
                  Completed
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{data.summary.completedInRange}</div>
                <p className="text-xs text-muted-foreground">Lifetime: {data.summary.completedAll}</p>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader className="pb-2 flex-1">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-orange-600 shrink-0" />
                  Overdue
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-orange-600">{data.summary.overdue}</div>
                <p className="text-xs text-muted-foreground">Past planned end date</p>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader className="pb-2 flex-1">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Clock className="h-4 w-4 text-purple-600 shrink-0" />
                  Avg Days to Complete
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {data.summary.avgCompletionDays ?? "—"}
                </div>
                <p className="text-xs text-muted-foreground">From start to end</p>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader className="pb-2 flex-1">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-emerald-600 shrink-0" />
                  Pipeline Value
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-emerald-600">
                  {formatCurrencyShort(data.summary.pipelineBudget)}
                </div>
                <p className="text-xs text-muted-foreground">
                  Won: {formatCurrencyShort(data.summary.completedBudget)}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Trend */}
          <Card>
            <CardHeader>
              <CardTitle>Projects Trend</CardTitle>
              <CardDescription>
                Daily new projects from {formatDate(new Date(data.range.from))} to{" "}
                {formatDate(new Date(data.range.to))}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {trendChartData.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
                  No projects in this date range
                </div>
              ) : (
                <div style={{ width: "100%", height: 280 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendChartData} margin={{ top: 10, right: 24, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip
                        content={(props: any) => {
                          const date = props.payload?.[0]?.payload?.date
                          return <ChartTooltip {...props} label={date ? formatDate(new Date(date)) : props.label} />
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="count"
                        name="Projects"
                        stroke="#3b82f6"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>By Status</CardTitle>
                <CardDescription>Where each project sits in its lifecycle</CardDescription>
              </CardHeader>
              <CardContent>
                {statusChartData.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">No data</div>
                ) : (
                  <div style={{ width: "100%", height: 260 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={statusChartData}
                          dataKey="count"
                          nameKey="label"
                          cx="50%"
                          cy="50%"
                          outerRadius={90}
                          label={(e: any) => `${e.label}: ${e.count}`}
                          labelLine={false}
                          isAnimationActive={false}
                        >
                          {statusChartData.map((s) => (
                            <Cell key={s.key} fill={s.fill} />
                          ))}
                        </Pie>
                        <Tooltip content={(props: any) => <ChartTooltip {...props} />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>By Priority</CardTitle>
                <CardDescription>How urgent the projects in this range are</CardDescription>
              </CardHeader>
              <CardContent>
                {priorityChartData.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">No data</div>
                ) : (
                  <div style={{ width: "100%", height: 260 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={priorityChartData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip content={(props: any) => <ChartTooltip {...props} />} />
                        <Bar dataKey="count" name="Count" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                          {priorityChartData.map((entry) => (
                            <Cell key={entry.key} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>By Project Type</CardTitle>
              <CardDescription>Where the work is concentrated</CardDescription>
            </CardHeader>
            <CardContent>
              {projectTypeChartData.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">No data</div>
              ) : (
                <div style={{ width: "100%", height: 280 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={projectTypeChartData}
                      layout="vertical"
                      margin={{ top: 4, right: 24, left: 12, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                      <YAxis dataKey="label" type="category" tick={{ fontSize: 11 }} width={140} />
                      <Tooltip content={(props: any) => <ChartTooltip {...props} />} />
                      <Bar dataKey="count" name="Count" radius={[0, 6, 6, 0]} isAnimationActive={false}>
                        {projectTypeChartData.map((entry) => (
                          <Cell key={entry.key} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Largest project highlight */}
          {data.largest && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  Biggest Project
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <Link href={`/projects/${data.largest.id}`} className="text-lg font-semibold text-blue-600 hover:underline">
                      {data.largest.name}
                    </Link>
                    <p className="text-sm text-muted-foreground">{data.largest.clientName}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-emerald-600">
                      {data.largest.budget != null ? formatCurrencyShort(data.largest.budget) : "—"}
                    </div>
                    <Badge variant="outline">{titleize(data.largest.status)}</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Top managers */}
          <Card>
            <CardHeader>
              <CardTitle>Team Performance</CardTitle>
              <CardDescription>Top project managers ranked by projects in this range</CardDescription>
            </CardHeader>
            <CardContent>
              {data.topManagers.length === 0 ? (
                <div className="text-sm text-muted-foreground py-8 text-center">No assignment data</div>
              ) : (
                <ScrollableTable>
                  <Table className="min-w-[900px]">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Manager</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead className="text-right">Completed</TableHead>
                        <TableHead className="text-right">Completion Rate</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.topManagers.map((m) => (
                        <TableRow key={m.managerId ?? "unassigned"}>
                          <TableCell className="font-medium">
                            {m.name}
                            {!m.managerId && (
                              <Badge variant="outline" className="ml-2 text-xs">unassigned</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">{m.total}</TableCell>
                          <TableCell className="text-right">{m.completed}</TableCell>
                          <TableCell className="text-right font-medium">{m.completionRate}%</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollableTable>
              )}
            </CardContent>
          </Card>

          {/* Recent completions */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Completions</CardTitle>
              <CardDescription>Last 5 projects marked complete</CardDescription>
            </CardHeader>
            <CardContent>
              {data.recentCompletions.length === 0 ? (
                <div className="text-sm text-muted-foreground py-8 text-center">No completed projects yet</div>
              ) : (
                <ScrollableTable>
                  <Table className="min-w-[900px]">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Project</TableHead>
                        <TableHead>Client</TableHead>
                        <TableHead className="text-right">Budget</TableHead>
                        <TableHead className="text-right">Completed</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.recentCompletions.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell>
                            <Link
                              href={`/projects/${p.id}`}
                              className="font-medium text-blue-600 hover:underline"
                            >
                              {p.name}
                            </Link>
                          </TableCell>
                          <TableCell>{p.clientName}</TableCell>
                          <TableCell className="text-right">
                            {p.budget != null ? formatCurrencyShort(p.budget) : "—"}
                          </TableCell>
                          <TableCell className="text-right text-sm">
                            {formatDate(new Date(p.completedAt))}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollableTable>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
