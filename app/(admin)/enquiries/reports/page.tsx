"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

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
  Percent,
  Clock,
  DollarSign,
  Inbox,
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
import { toast } from "sonner"
import { formatStatusText } from "@/lib/utils"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { ScrollableTable } from "@/components/ui/scrollable-table"

import { DatePicker } from "@/components/ui/date-picker"
import { PageInfoTooltip } from "@/components/page-info-tooltip"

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
    convertedAll: number
    convertedInRange: number
    cancelledInRange: number
    conversionRate: number
    avgDaysToConvert: number | null
    pipelineBudget: number
    wonBudget: number
  }
  byStatus: { key: string; count: number }[]
  byPriority: { key: string; count: number }[]
  bySource: { key: string; count: number }[]
  byProjectType: { key: string; count: number }[]
  trend: { date: string; count: number }[]
  topAssignees: {
    assigneeId: string | null
    name: string
    total: number
    converted: number
    conversionRate: number
  }[]
  recentConversions: {
    id: string
    enquiryNumber: string
    clientName: string
    budget: number | null
    convertedAt: string
    project: { id: string; name: string } | null
  }[]
}

const STATUS_COLORS: Record<string, string> = {
  new: "#3b82f6",
  in_progress: "#0ea5e9",
  quoted: "#a855f7",
  converted: "#22c55e",
  cancelled: "#ef4444",
}

const PRIORITY_COLORS: Record<string, string> = {
  low: "#22c55e",
  medium: "#eab308",
  high: "#f97316",
  urgent: "#ef4444",
}

const PALETTE = [
  "#6366f1",
  "#06b6d4",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#14b8a6",
  "#ef4444",
  "#84cc16",
  "#3b82f6",
]


export default function EnquiryReportsPage() {
  const { formatCurrencyShort, formatDate } = useFormatting()

  const [dateFrom, setDateFrom] = useState<Date | undefined>(() => {
    const d = new Date(); d.setDate(d.getDate() - 89); d.setHours(12,0,0,0); return d
  })
  const [dateTo, setDateTo] = useState<Date | undefined>(() => {
    const d = new Date(); d.setHours(12,0,0,0); return d
  })
  const [activePreset, setActivePreset] = useState<number | null>(90)
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchAnalytics = async (from: string, to: string, signal?: AbortSignal) => {
    try {
      setLoading(true)
      const params = new URLSearchParams({ dateFrom: from, dateTo: to })
      const response = await api.get(`/api/enquiries/analytics?${params.toString()}`, {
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
    if (!dateFrom || !dateTo) return
    const controller = new AbortController()
    const fromStr = dateFrom.getFullYear()+"-"+String(dateFrom.getMonth()+1).padStart(2,"0")+"-"+String(dateFrom.getDate()).padStart(2,"0")
    const toStr = dateTo.getFullYear()+"-"+String(dateTo.getMonth()+1).padStart(2,"0")+"-"+String(dateTo.getDate()).padStart(2,"0")
    fetchAnalytics(fromStr, toStr, controller.signal)
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateFrom, dateTo])

  const applyPreset = (days: number) => {
    const from = new Date(); from.setDate(from.getDate() - (days - 1)); from.setHours(12,0,0,0)
    const to = new Date(); to.setHours(12,0,0,0)
    setDateFrom(from)
    setDateTo(to)
    setActivePreset(days)
  }

  const statusChartData = useMemo(
    () =>
      (data?.byStatus ?? []).map((d) => ({
        ...d,
        label: formatStatusText(d.key),
        fill: STATUS_COLORS[d.key] ?? "#94a3b8",
      })),
    [data],
  )

  const priorityChartData = useMemo(
    () =>
      (data?.byPriority ?? []).map((d) => ({
        ...d,
        label: d.key.charAt(0).toUpperCase() + d.key.slice(1),
        fill: PRIORITY_COLORS[d.key] ?? "#94a3b8",
      })),
    [data],
  )

  const sourceChartData = useMemo(
    () =>
      (data?.bySource ?? [])
        .map((d, i) => ({
          ...d,
          label: d.key.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" "),
          fill: PALETTE[i % PALETTE.length],
        }))
        .sort((a, b) => b.count - a.count),
    [data],
  )

  const projectTypeChartData = useMemo(
    () =>
      (data?.byProjectType ?? [])
        .map((d, i) => ({
          ...d,
          label: d.key,
          fill: PALETTE[(i + 3) % PALETTE.length],
        }))
        .sort((a, b) => b.count - a.count),
    [data],
  )

  const trendChartData = useMemo(
    () =>
      (data?.trend ?? []).map((d) => ({
        date: d.date,
        label: formatDate(d.date),
        count: d.count,
      })),
    [data],
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/enquiries">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-bold tracking-tight">
                CRM Reports & Analytics
              </h1>
              <PageInfoTooltip pageKey="enquiries-reports" />
            </div>
            <p className="text-muted-foreground">
              Track pipeline, conversion, and demand patterns for your enquiries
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
                value={dateFrom}
                onChange={(d) => { setDateFrom(d); setActivePreset(null) }}
                disabled={(d) => dateTo ? d > dateTo : false}
                buttonClassName="w-[160px] h-9 text-sm"
                fullWidth={false}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-xs text-muted-foreground">To</Label>
              <DatePicker
                value={dateTo}
                onChange={(d) => { setDateTo(d); setActivePreset(null) }}
                disabled={(d) => { const t = new Date(); t.setHours(0,0,0,0); return (dateFrom ? d < dateFrom : false) || d > t }}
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
          {/* ── Summary Cards ── */}
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Inbox className="h-4 w-4 text-blue-600" />
                  Enquiries (in range)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{data.summary.totalRange}</div>
                <p className="text-xs text-muted-foreground">
                  Lifetime: {data.summary.totalAll}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-sky-600" />
                  Today / Week / Month
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {data.summary.today}
                  <span className="text-sm font-normal text-muted-foreground"> / {data.summary.week} / {data.summary.month}</span>
                </div>
                <p className="text-xs text-muted-foreground">New enquiries received</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  Converted
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">
                  {data.summary.convertedInRange}
                </div>
                <p className="text-xs text-muted-foreground">
                  Lifetime: {data.summary.convertedAll}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Percent className="h-4 w-4 text-purple-600" />
                  Conversion Rate
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{data.summary.conversionRate}%</div>
                <p className="text-xs text-muted-foreground">
                  {data.summary.cancelledInRange} cancelled in range
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Clock className="h-4 w-4 text-orange-600" />
                  Avg Days to Convert
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {data.summary.avgDaysToConvert ?? "—"}
                </div>
                <p className="text-xs text-muted-foreground">
                  From enquiry to project
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-emerald-600" />
                  Pipeline Value
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-emerald-600">
                  {formatCurrencyShort(data.summary.pipelineBudget)}
                </div>
                <p className="text-xs text-muted-foreground">
                  Won: {formatCurrencyShort(data.summary.wonBudget)}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* ── Trend ── */}
          <Card>
            <CardHeader>
              <CardTitle>Enquiries Trend</CardTitle>
              <CardDescription>
                Daily new enquiries from {formatDate(new Date(data.range.from))} to{" "}
                {formatDate(new Date(data.range.to))}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {trendChartData.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
                  No enquiries in this date range
                </div>
              ) : (
                <div style={{ width: "100%", height: 280 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendChartData} margin={{ top: 10, right: 24, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11 }}
                        interval="preserveStartEnd"
                      />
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
                        name="Enquiries"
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

          {/* ── Status & Priority side-by-side ── */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>By Status</CardTitle>
                <CardDescription>Distribution of enquiries by current status</CardDescription>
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
                <CardDescription>How urgent are the enquiries in this range?</CardDescription>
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

          {/* ── Source & Project Type ── */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>By Source</CardTitle>
                <CardDescription>Where the enquiries are coming from</CardDescription>
              </CardHeader>
              <CardContent>
                {sourceChartData.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">No data</div>
                ) : (
                  <div style={{ width: "100%", height: 260 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={sourceChartData}
                        layout="vertical"
                        margin={{ top: 4, right: 24, left: 12, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                        <YAxis dataKey="label" type="category" tick={{ fontSize: 11 }} width={100} />
                        <Tooltip content={(props: any) => <ChartTooltip {...props} />} />
                        <Bar dataKey="count" name="Count" radius={[0, 6, 6, 0]} isAnimationActive={false}>
                          {sourceChartData.map((entry) => (
                            <Cell key={entry.key} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>By Project Type</CardTitle>
                <CardDescription>Which kinds of projects are clients asking about</CardDescription>
              </CardHeader>
              <CardContent>
                {projectTypeChartData.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">No data</div>
                ) : (
                  <div style={{ width: "100%", height: 260 }}>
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
          </div>

          {/* ── Top Assignees ── */}
          <Card>
            <CardHeader>
              <CardTitle>Team Performance</CardTitle>
              <CardDescription>Top assignees ranked by enquiries handled in this range</CardDescription>
            </CardHeader>
            <CardContent>
              {data.topAssignees.length === 0 ? (
                <div className="text-sm text-muted-foreground py-8 text-center">No assignment data</div>
              ) : (
                <ScrollableTable>
                <Table className="min-w-[900px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Assignee</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Converted</TableHead>
                      <TableHead className="text-right">Conversion Rate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.topAssignees.map((a) => (
                      <TableRow key={a.assigneeId ?? "unassigned"}>
                        <TableCell className="font-medium">
                          {a.assigneeId ? a.name : (
                            <span className="text-muted-foreground italic text-sm">Unassigned</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">{a.total}</TableCell>
                        <TableCell className="text-right">{a.converted}</TableCell>
                        <TableCell className="text-right font-medium">
                          {a.conversionRate}%
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                </ScrollableTable>
              )}
            </CardContent>
          </Card>

          {/* ── Recent Conversions ── */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Conversions</CardTitle>
              <CardDescription>Last 5 enquiries that became projects</CardDescription>
            </CardHeader>
            <CardContent>
              {data.recentConversions.length === 0 ? (
                <div className="text-sm text-muted-foreground py-8 text-center">
                  No conversions yet
                </div>
              ) : (
                <ScrollableTable>
                <Table className="min-w-[900px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Enquiry</TableHead>
                      <TableHead>Client</TableHead>
                      <TableHead>Project</TableHead>
                      <TableHead className="text-right">Budget</TableHead>
                      <TableHead className="text-right">Converted</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.recentConversions.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell>
                          <Link href={`/enquiries/${c.id}`} className="font-medium text-blue-600 hover:underline">
                            {c.enquiryNumber}
                          </Link>
                        </TableCell>
                        <TableCell>{c.clientName}</TableCell>
                        <TableCell>
                          {c.project ? (
                            <Link href={`/projects/${c.project.id}`} className="text-blue-600 hover:underline">
                              {c.project.name}
                            </Link>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {c.budget != null ? formatCurrencyShort(c.budget) : "—"}
                        </TableCell>
                        <TableCell className="text-right text-sm">
                          {formatDate(new Date(c.convertedAt))}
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
