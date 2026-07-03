"use client";

import React, { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  BarChart3,
  Download,
  TrendingUp,
  DollarSign,
  Users,
  Building2,
  Loader2,
  FileText,
  AlertCircle,
  CheckCircle,
  Clock,
  PieChart as PieChartIcon,
  Receipt,
  Calculator,
  Calendar,
  Target,
  Activity,
  Package,
  ArrowRight,
  RefreshCw,
  Star,
} from "lucide-react";
import { useFormatting } from "@/lib/hooks/use-formatting";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Line,
  LineChart,
  Bar,
  BarChart,
  Pie,
  PieChart,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import api from "@/lib/axios";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

interface DashboardData {
  revenueStats: {
    totalRevenue: number;
    revenueThisMonth: number;
    revenueLastMonth: number;
    averageInvoice: number;
    totalInvoices: number;
    paidInvoices: number;
    pendingInvoices: number;
    overdueInvoices: number;
    pendingAmount: number;
    overdueAmount: number;
  };
  projectStats: {
    totalProjects: number;
    activeProjects: number;
    completedProjects: number;
    onHoldProjects: number;
    averageProjectValue: number;
  };
  workerStats: {
    totalWorkers: number;
    activeWorkers: number;
    workersOnline: number;
  };
  financialStats: {
    totalExpenses: number;
    expensesThisMonth: number;
    grossProfit: number;
    profitMargin: number;
  };
  revenueTrends: Array<{
    month: string;
    revenue: number;
    expenses: number;
    projects: number;
  }>;
  projectStatusDistribution: Array<{
    status: string;
    count: number;
  }>;
  invoiceStatusDistribution: Array<{
    status: string;
    count: number;
    amount: number;
  }>;
}

const COLORS = {
  revenue: "#10b981", // green
  expense: "#ef4444", // red
  pending: "#f59e0b", // orange
  overdue: "#dc2626", // red
  active: "#3b82f6", // blue
  completed: "#10b981", // green
  onHold: "#6b7280", // gray
};

export default function ReportsPage() {
  const { formatCurrency, formatDate } = useFormatting();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardData | null>(null);
  const [exporting, setExporting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // Favorites state (localStorage)
  const [favorites, setFavorites] = useState<string[]>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("report-favorites");
      return saved ? JSON.parse(saved) : [];
    }
    return [];
  });

  const reportCategories = [
    {
      title: "Invoice Reports",
      description: "Revenue, expenses, and invoice analysis",
      icon: Receipt,
      color: "text-green-600",
      bgColor: "bg-green-50",
      reports: [
        {
          name: "Monthly Revenue Report",
          description: "Revenue breakdown by projects and services",
          status: "Available",
          icon: TrendingUp,
          slug: "monthly-revenue",
        },
        {
          name: "Expense Analysis",
          description: "Cost analysis and budget tracking",
          status: "Available",
          icon: Calculator,
          slug: "expense-analysis",
        },
        {
          name: "Profit & Loss Statement",
          description: "Comprehensive P&L for selected period",
          status: "Available",
          icon: BarChart3,
          slug: "profit-loss",
        },
        {
          name: "Invoice Aging Report",
          description: "Outstanding invoices and payment status",
          status: "Available",
          icon: Clock,
          slug: "invoice-aging",
        },
      ],
    },
    {
      title: "Project Reports",
      description: "Project performance and completion metrics",
      icon: Building2,
      color: "text-blue-600",
      bgColor: "bg-blue-50",
      reports: [
        {
          name: "Project Status Overview",
          description: "Current status of all active projects",
          status: "Available",
          icon: Target,
          slug: "project-status",
        },
      ],
    },
    {
      title: "Inventory Reports",
      description: "Material consumption and inventory analytics",
      icon: Package,
      color: "text-purple-600",
      bgColor: "bg-purple-50",
      reports: [
        {
          name: "Inventory Usage Report",
          description: "Material consumption and stock levels",
          status: "Available",
          icon: Package,
          slug: "inventory-usage",
        },
      ],
    },
  ];

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const response = await api.get("/api/reports/dashboard");
      if (response.data.success) {
        setData(response.data.data);
        setLastUpdated(new Date());
      }
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    fetchDashboardData(true);
    toast.info("Refreshing data...");
  };

  const toggleFavorite = (reportName: string) => {
    setFavorites((prev) => {
      const newFavorites = prev.includes(reportName)
        ? prev.filter((name) => name !== reportName)
        : [...prev, reportName];
      if (typeof window !== "undefined") {
        localStorage.setItem("report-favorites", JSON.stringify(newFavorites));
      }
      return newFavorites;
    });
  };

  const handleReportClick = (slug: string) => {
    router.push(`/reports/${slug}`);
  };

  const handleExportAllReports = async () => {
    setExporting(true);
    toast.loading("Preparing export...", { id: "export-all" });

    try {
      // Dynamically import ExcelJS
      const ExcelJS = await import("exceljs");
      const workbook = new ExcelJS.Workbook();

      // Add Dashboard Charts sheet with pie charts if data is available
      if (data) {
        // Compute chart data
        const projectStatusData =
          data.projectStatusDistribution?.map((item: any) => ({
            name: item.status,
            value: item.count,
          })) || [];

        const invoiceStatusData =
          data.invoiceStatusDistribution?.map((item: any) => ({
            name: item.status,
            value: item.count,
            amount: item.amount,
          })) || [];

        if (projectStatusData.length > 0 || invoiceStatusData.length > 0) {
          const chartsSheet = workbook.addWorksheet("Dashboard Charts");

          // Project Status Distribution Chart
          if (projectStatusData.length > 0) {
            chartsSheet.addRow(["Project Status Distribution"]);
            chartsSheet.getRow(1).font = { bold: true, size: 14 };
            chartsSheet.addRow([]);

            // Add chart data
            chartsSheet.addRow(["Status", "Count"]);
            chartsSheet.getRow(chartsSheet.rowCount).font = { bold: true };

            const projectChartStartRow = chartsSheet.rowCount + 1;
            projectStatusData.forEach((item) => {
              chartsSheet.addRow([item.name, item.value]);
            });

            // Note: Chart data is ready for creating pie chart in Excel
            // Select the data range and insert a pie chart from Excel's Insert > Charts menu

            chartsSheet.addRow([]);
            chartsSheet.addRow([]);
          }

          // Invoice Status Distribution Chart
          if (invoiceStatusData.length > 0) {
            const invoiceChartStartRow = chartsSheet.rowCount + 1;

            chartsSheet.addRow(["Invoice Status Distribution"]);
            chartsSheet.getRow(chartsSheet.rowCount).font = {
              bold: true,
              size: 14,
            };
            chartsSheet.addRow([]);

            // Add chart data
            chartsSheet.addRow(["Status", "Count", "Amount"]);
            chartsSheet.getRow(chartsSheet.rowCount).font = { bold: true };

            const invoiceDataStartRow = chartsSheet.rowCount + 1;
            invoiceStatusData.forEach((item) => {
              chartsSheet.addRow([item.name, item.value, item.amount || 0]);
            });

            // Note: Chart data is ready for creating pie chart in Excel
            // Select the data range and insert a pie chart from Excel's Insert > Charts menu
          }

          // Set column widths
          chartsSheet.columns = [{ width: 20 }, { width: 15 }, { width: 20 }];
        }
      }

      // Get all available reports
      const allReports = reportCategories.flatMap((category) =>
        category.reports.filter((report) => report.status === "Available"),
      );

      // Fetch and add each report as a sheet
      for (const report of allReports) {
        try {
          const reportTypeMap: Record<string, string> = {
            "Monthly Revenue Report": "monthly-revenue",
            "Expense Analysis": "expense-analysis",
            "Profit & Loss Statement": "profit-loss",
            "Invoice Aging Report": "invoice-aging",
            "Project Status Overview": "project-status",
            "Project Timeline Analysis": "project-timeline",
            "Resource Utilization": "resource-utilization",
            "Associate Performance": "worker-performance",
            "Inventory Usage Report": "inventory-usage",
          };

          const apiEndpoint =
            reportTypeMap[report.name] ||
            report.name.toLowerCase().replace(/\s+/g, "-");
          const response = await api.get(`/api/reports/${apiEndpoint}`);

          if (response.data.success) {
            const reportData = response.data.data;
            const sheetName =
              report.name.length > 31
                ? report.name.substring(0, 31)
                : report.name;

            // Create worksheet
            const worksheet = workbook.addWorksheet(sheetName);

            // Format data based on report type
            if (reportData.summary) {
              // Add summary section
              worksheet.addRow([report.name]);
              worksheet.getRow(1).font = { bold: true, size: 14 };
              worksheet.addRow([]);

              // Summary metrics
              worksheet.addRow(["Summary"]);
              worksheet.getRow(worksheet.rowCount).font = { bold: true };

              if (typeof reportData.summary === "object") {
                Object.entries(reportData.summary).forEach(([key, value]) => {
                  const label = key
                    .replace(/([A-Z])/g, " $1")
                    .replace(/^./, (str) => str.toUpperCase());
                  const displayValue =
                    typeof value === "number" && value > 1000
                      ? formatCurrency(value as number)
                      : typeof value === "number" && value <= 1 && value > 0
                        ? `${((value as number) * 100).toFixed(1)}%`
                        : String(value);
                  worksheet.addRow([label, displayValue]);
                });
              }
              worksheet.addRow([]);
            }

            // Add detailed data
            if (reportData.projects && Array.isArray(reportData.projects)) {
              // Project Timeline Analysis or Project Status
              worksheet.addRow(["Project Details"]);
              worksheet.getRow(worksheet.rowCount).font = { bold: true };

              if (reportData.projects.length > 0) {
                const headers = Object.keys(reportData.projects[0]);
                worksheet.addRow(
                  headers.map((h) =>
                    h
                      .replace(/([A-Z])/g, " $1")
                      .replace(/^./, (str) => str.toUpperCase()),
                  ),
                );
                worksheet.getRow(worksheet.rowCount).font = { bold: true };

                reportData.projects.forEach((project: any) => {
                  const row = headers.map((header) => {
                    const value = project[header];
                    if (
                      value instanceof Date ||
                      (typeof value === "string" && value.includes("T"))
                    ) {
                      return formatDate(new Date(value));
                    }
                    return value ?? "";
                  });
                  worksheet.addRow(row);
                });
              }
            } else if (
              reportData.byProject &&
              Array.isArray(reportData.byProject)
            ) {
              // Monthly Revenue Report
              worksheet.addRow(["Revenue by Project"]);
              worksheet.getRow(worksheet.rowCount).font = { bold: true };
              worksheet.addRow(["Project", "Revenue", "Invoice Count"]);
              worksheet.getRow(worksheet.rowCount).font = { bold: true };

              reportData.byProject.forEach((item: any) => {
                worksheet.addRow([
                  item.projectName || "",
                  formatCurrency(item.revenue || 0),
                  item.invoiceCount || 0,
                ]);
              });
            } else if (
              reportData.bySupplier &&
              Array.isArray(reportData.bySupplier)
            ) {
              // Expense Analysis
              worksheet.addRow(["Expenses by Supplier"]);
              worksheet.getRow(worksheet.rowCount).font = { bold: true };
              worksheet.addRow(["Supplier", "Total", "Order Count"]);
              worksheet.getRow(worksheet.rowCount).font = { bold: true };

              reportData.bySupplier.forEach((item: any) => {
                worksheet.addRow([
                  item.supplierName || "",
                  formatCurrency(item.total || 0),
                  item.orderCount || 0,
                ]);
              });
            } else if (reportData.agingBuckets) {
              // Invoice Aging Report
              worksheet.addRow(["Aging Buckets"]);
              worksheet.getRow(worksheet.rowCount).font = { bold: true };
              worksheet.addRow(["Period", "Amount", "Invoice Count"]);
              worksheet.getRow(worksheet.rowCount).font = { bold: true };

              Object.values(reportData.agingBuckets).forEach((bucket: any) => {
                worksheet.addRow([
                  bucket.label || "",
                  formatCurrency(bucket.amount || 0),
                  bucket.count || 0,
                ]);
              });
            } else if (reportData.items && Array.isArray(reportData.items)) {
              // Generic items array
              worksheet.addRow(["Details"]);
              worksheet.getRow(worksheet.rowCount).font = { bold: true };

              if (reportData.items.length > 0) {
                const headers = Object.keys(reportData.items[0]);
                worksheet.addRow(
                  headers.map((h) =>
                    h
                      .replace(/([A-Z])/g, " $1")
                      .replace(/^./, (str) => str.toUpperCase()),
                  ),
                );
                worksheet.getRow(worksheet.rowCount).font = { bold: true };

                reportData.items.slice(0, 1000).forEach((item: any) => {
                  const row = headers.map((header) => {
                    const value = item[header];
                    if (typeof value === "number" && value > 1000) {
                      return formatCurrency(value);
                    }
                    if (typeof value === "number" && value <= 1 && value > 0) {
                      return `${(value * 100).toFixed(1)}%`;
                    }
                    return value?.toString() || "";
                  });
                  worksheet.addRow(row);
                });
              }
            }

            // Style the worksheet
            worksheet.columns.forEach((column: any) => {
              column.width = 20;
            });
          }
        } catch (error) {
          console.error(`Error fetching ${report.name}:`, error);
          // Continue with other reports even if one fails
        }
      }

      // Generate Excel buffer
      const buffer = await workbook.xlsx.writeBuffer();

      // Create download
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `All_Reports_${new Date().toISOString().split("T")[0]}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success("All reports exported successfully!", { id: "export-all" });
    } catch (error) {
      console.error("Error exporting reports:", error);
      toast.error("Failed to export reports. Please try again.", {
        id: "export-all",
      });
    } finally {
      setExporting(false);
    }
  };

  const calculateChange = (current: number, previous: number): string => {
    if (previous === 0) return current > 0 ? "+100%" : "0%";
    const change = ((current - previous) / previous) * 100;
    return `${change >= 0 ? "+" : ""}${Math.round(change)}%`;
  };

  // Prepare stats cards
  const statsCards = data
    ? [
        {
          title: "Total Revenue",
          value: formatCurrency(data.revenueStats.totalRevenue),
          subtitle: "From paid invoices",
          icon: DollarSign,
          color: "text-green-600",
          bgColor: "bg-green-50",
          change: calculateChange(
            data.revenueStats.revenueThisMonth,
            data.revenueStats.revenueLastMonth,
          ),
        },
        {
          title: "Revenue This Month",
          value: formatCurrency(data.revenueStats.revenueThisMonth),
          subtitle: "Current month",
          icon: TrendingUp,
          color: "text-blue-600",
          bgColor: "bg-blue-50",
          change: calculateChange(
            data.revenueStats.revenueThisMonth,
            data.revenueStats.revenueLastMonth,
          ),
        },
        {
          title: "Total Projects",
          value: data.projectStats.totalProjects.toString(),
          subtitle: "All projects",
          icon: Building2,
          color: "text-purple-600",
          bgColor: "bg-purple-50",
        },
        {
          title: "Active Projects",
          value: data.projectStats.activeProjects.toString(),
          subtitle: "In progress",
          icon: Building2,
          color: "text-blue-600",
          bgColor: "bg-blue-50",
        },
        {
          title: "Completed Projects",
          value: data.projectStats.completedProjects.toString(),
          subtitle: "Finished",
          icon: CheckCircle,
          color: "text-green-600",
          bgColor: "bg-green-50",
        },
        {
          title: "Total Invoices",
          value: data.revenueStats.totalInvoices.toString(),
          subtitle: "All invoices",
          icon: FileText,
          color: "text-indigo-600",
          bgColor: "bg-indigo-50",
        },
        {
          title: "Paid Invoices",
          value: data.revenueStats.paidInvoices.toString(),
          subtitle: formatCurrency(data.revenueStats.totalRevenue),
          icon: CheckCircle,
          color: "text-green-600",
          bgColor: "bg-green-50",
        },
        {
          title: "Pending Payments",
          value: formatCurrency(data.revenueStats.pendingAmount),
          subtitle: `${data.revenueStats.pendingInvoices} invoices`,
          icon: Clock,
          color: "text-orange-600",
          bgColor: "bg-orange-50",
        },
        {
          title: "Overdue Amount",
          value: formatCurrency(data.revenueStats.overdueAmount),
          subtitle: `${data.revenueStats.overdueInvoices} invoices`,
          icon: AlertCircle,
          color: "text-red-600",
          bgColor: "bg-red-50",
        },
        {
          title: "Active Workers",
          value: data.workerStats.totalWorkers.toString(),
          subtitle: `${data.workerStats.workersOnline} online`,
          icon: Users,
          color: "text-purple-600",
          bgColor: "bg-purple-50",
        },
      ]
    : [];

  // Prepare chart data
  const projectStatusChartData =
    data?.projectStatusDistribution.map((item) => ({
      name: item.status,
      value: item.count,
    })) || [];

  const invoiceStatusChartData =
    data?.invoiceStatusDistribution.map((item) => ({
      name: item.status,
      value: item.count,
      amount: item.amount,
    })) || [];

  const PIE_COLORS = [
    "#3b82f6",
    "#10b981",
    "#f59e0b",
    "#6b7280",
    "#ef4444",
    "#8b5cf6",
    "#06b6d4",
  ];

  // Status-specific colors for invoice and project pie charts
  const INVOICE_STATUS_COLORS: Record<string, string> = {
    Paid: "#10b981", // green
    Pending: "#f59e0b", // amber
    Overdue: "#ef4444", // red
    Draft: "#9ca3af", // gray
    Cancelled: "#6b7280", // dark gray
    "Partially Paid": "#3b82f6", // blue
  };

  const PROJECT_STATUS_COLORS: Record<string, string> = {
    Pending: "#f59e0b", // amber
    Active: "#3b82f6", // blue
    Completed: "#10b981", // green
    "On Hold": "#6b7280", // gray
    Draft: "#9ca3af", // light gray
    Cancelled: "#ef4444", // red
    Paused: "#8b5cf6", // purple
  };

  // Filter out "Coming Soon" reports
  const filteredCategories = reportCategories
    .map((category) => ({
      ...category,
      reports: category.reports.filter(
        (report) => report.status !== "Coming Soon",
      ),
    }))
    .filter((category) => category.reports.length > 0);

  // Separate favorites
  const favoriteReports = filteredCategories
    .flatMap((cat) => cat.reports.filter((r) => favorites.includes(r.name)))
    .map((report) => {
      const category = reportCategories.find((cat) =>
        cat.reports.includes(report),
      );
      return { ...report, categoryTitle: category?.title || "" };
    });

  return (
    <div className="space-y-8 relative min-h-screen">
      {loading && (
        <div className="absolute inset-0 bg-background/60 z-40 flex items-center justify-center">
          <div className="text-center space-y-4">
            <Loader2 className="h-16 w-16 animate-spin text-primary mx-auto" />
            <p className="text-lg font-medium">
              Loading Reports & Analytics...
            </p>
            <p className="text-sm text-muted-foreground">
              Please wait while we fetch your data
            </p>
          </div>
        </div>
      )}
      {/* Header */}
      <div className="flex flex-col gap-4">
        <div className="flex justify-between items-center flex-wrap gap-4">
          <DashboardHeader
            title="Reports & Analytics"
            description="Comprehensive business intelligence and performance analytics for your HVAC operations."
            pageKey="reports"
          />
          <div className="flex items-center gap-2">
            <Button
              onClick={handleExportAllReports}
              variant="outline"
              className="shrink-0"
              disabled={exporting || loading}
            >
              {exporting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <Download className="mr-2 h-4 w-4" />
                  Export All
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Stats Cards Grid */}
      {!loading && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {statsCards.map((stat) => (
            <Card
              key={stat.title}
              className="hover:shadow-lg hover:scale-[1.02] transition-all duration-200 border-border/50 cursor-pointer group"
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {stat.title}
                </CardTitle>
                <div className={`p-2 rounded-lg ${stat.bgColor}`}>
                  <stat.icon className={`h-4 w-4 ${stat.color}`} />
                </div>
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${stat.color}`}>
                  {stat.value}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {stat.subtitle}
                </p>
                {stat.change && (
                  <p
                    className={`text-xs mt-1 ${
                      stat.change.startsWith("+")
                        ? "text-green-600"
                        : stat.change.startsWith("-")
                          ? "text-red-600"
                          : "text-muted-foreground"
                    }`}
                  >
                    {stat.change} from last month
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Charts Section */}
      {!loading && data && (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Revenue Trends Chart */}
          <Card className="hover:shadow-md transition-shadow">
            <CardHeader>
              <CardTitle>Revenue Trends</CardTitle>
              <CardDescription>
                Monthly revenue and expenses over the last 12 months
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data?.revenueTrends && data.revenueTrends.length > 0 ? (
                <ChartContainer
                  config={{
                    revenue: {
                      label: "Revenue",
                      color: COLORS.revenue,
                    },
                    expenses: {
                      label: "Expenses",
                      color: COLORS.expense,
                    },
                  }}
                  className="h-[300px]"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.revenueTrends}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="revenue"
                        stroke={COLORS.revenue}
                        strokeWidth={2}
                        dot={{ fill: COLORS.revenue }}
                        name="Revenue"
                      />
                      <Line
                        type="monotone"
                        dataKey="expenses"
                        stroke={COLORS.expense}
                        strokeWidth={2}
                        dot={{ fill: COLORS.expense }}
                        name="Expenses"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartContainer>
              ) : (
                <div className="h-64 bg-gradient-to-br from-muted/50 to-muted rounded-lg flex items-center justify-center border-2 border-dashed border-muted-foreground/20">
                  <div className="text-center space-y-2">
                    <BarChart3 className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
                    <p className="text-sm font-medium text-muted-foreground">
                      No data available
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Revenue and expense trends will appear here once available
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Revenue vs Expenses Bar Chart */}
          <Card className="hover:shadow-md transition-shadow">
            <CardHeader>
              <CardTitle>Revenue vs Expenses</CardTitle>
              <CardDescription>
                Monthly comparison of revenue and expenses
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data?.revenueTrends && data.revenueTrends.length > 0 ? (
                <ChartContainer
                  config={{
                    revenue: {
                      label: "Revenue",
                      color: COLORS.revenue,
                    },
                    expenses: {
                      label: "Expenses",
                      color: COLORS.expense,
                    },
                  }}
                  className="h-[300px]"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.revenueTrends}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Legend />
                      <Bar
                        dataKey="revenue"
                        fill={COLORS.revenue}
                        name="Revenue"
                      />
                      <Bar
                        dataKey="expenses"
                        fill={COLORS.expense}
                        name="Expenses"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartContainer>
              ) : (
                <div className="h-64 bg-gradient-to-br from-muted/50 to-muted rounded-lg flex items-center justify-center border-2 border-dashed border-muted-foreground/20">
                  <div className="text-center space-y-2">
                    <BarChart3 className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
                    <p className="text-sm font-medium text-muted-foreground">
                      No data available
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Revenue and expense data will appear here once available
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Project Status Distribution */}
          <Card className="hover:shadow-md transition-shadow">
            <CardHeader>
              <CardTitle>Project Status Distribution</CardTitle>
              <CardDescription>Breakdown of projects by status</CardDescription>
            </CardHeader>
            <CardContent>
              {projectStatusChartData.length > 0 ? (
                <ChartContainer
                  config={{
                    Active: { label: "Active", color: COLORS.active },
                    Completed: { label: "Completed", color: COLORS.completed },
                    "On Hold": { label: "On Hold", color: COLORS.onHold },
                    Draft: { label: "Draft", color: "#9ca3af" },
                  }}
                  className="h-[300px]"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={projectStatusChartData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }: any) =>
                          `${name} ${(percent * 100).toFixed(0)}%`
                        }
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {projectStatusChartData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={
                              PROJECT_STATUS_COLORS[entry.name] ??
                              PIE_COLORS[index % PIE_COLORS.length]
                            }
                          />
                        ))}
                      </Pie>
                      <ChartTooltip content={<ChartTooltipContent />} />
                    </PieChart>
                  </ResponsiveContainer>
                </ChartContainer>
              ) : (
                <div className="h-64 bg-gradient-to-br from-muted/50 to-muted rounded-lg flex items-center justify-center border-2 border-dashed border-muted-foreground/20">
                  <div className="text-center space-y-2">
                    <PieChartIcon className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
                    <p className="text-sm font-medium text-muted-foreground">
                      No project data
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Project status information will appear here
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Invoice Status Distribution */}
          <Card className="hover:shadow-md transition-shadow">
            <CardHeader>
              <CardTitle>Invoice Status Distribution</CardTitle>
              <CardDescription>Breakdown of invoices by status</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="h-64 flex items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : invoiceStatusChartData.length > 0 ? (
                <ChartContainer
                  config={{
                    Paid: { label: "Paid", color: COLORS.revenue },
                    Pending: { label: "Pending", color: COLORS.pending },
                    Overdue: { label: "Overdue", color: COLORS.overdue },
                    Draft: { label: "Draft", color: "#9ca3af" },
                  }}
                  className="h-[300px]"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={invoiceStatusChartData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }: any) =>
                          `${name} ${(percent * 100).toFixed(0)}%`
                        }
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {invoiceStatusChartData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={
                              INVOICE_STATUS_COLORS[entry.name] ??
                              PIE_COLORS[index % PIE_COLORS.length]
                            }
                          />
                        ))}
                      </Pie>
                      <ChartTooltip
                        content={(props: any) => {
                          if (props.active && props.payload) {
                            const data = props.payload[0].payload;
                            return (
                              <div className="bg-background border rounded-lg p-3 shadow-lg">
                                <p className="font-medium">{data.name}</p>
                                <p className="text-sm text-muted-foreground">
                                  Count: {data.value}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                  Amount: {formatCurrency(data.amount)}
                                </p>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </ChartContainer>
              ) : (
                <div className="h-64 bg-gradient-to-br from-muted/50 to-muted rounded-lg flex items-center justify-center border-2 border-dashed border-muted-foreground/20">
                  <div className="text-center space-y-2">
                    <PieChartIcon className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
                    <p className="text-sm font-medium text-muted-foreground">
                      No invoice data
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Invoice status information will appear here
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Favorites Section */}
      {!loading && favoriteReports.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Star className="h-5 w-5 text-yellow-500 fill-yellow-500" />
            <h2 className="text-2xl font-bold tracking-tight">
              Favorite Reports
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {favoriteReports.map((report) => {
              const ReportIcon = report.icon;
              const category = reportCategories.find(
                (cat) => cat.title === report.categoryTitle,
              );
              const reportSlug =
                (report as any).slug ||
                report.name.toLowerCase().replace(/\s+/g, "-");
              return (
                <Card
                  key={report.name}
                  className="group relative overflow-hidden border-2 border-yellow-200 hover:border-yellow-400 hover:shadow-lg transition-all duration-300 cursor-pointer bg-gradient-to-br from-yellow-50/50 to-background"
                  onClick={() =>
                    report.status === "Available" &&
                    handleReportClick(reportSlug)
                  }
                >
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between mb-4">
                      <div
                        className={`p-3 rounded-lg bg-primary/5 group-hover:bg-primary/10 transition-colors`}
                      >
                        <ReportIcon className="h-5 w-5 text-primary" />
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(report.name);
                          }}
                        >
                          <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                        </Button>
                        <Badge
                          variant="secondary"
                          className="bg-green-50 text-green-700 border-green-200 hover:bg-green-100"
                        >
                          {report.status}
                        </Badge>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-semibold text-lg group-hover:text-primary transition-colors">
                        {report.name}
                      </h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {report.description}
                      </p>
                    </div>
                    {report.status === "Available" && (
                      <div className="mt-6 flex items-center text-primary font-medium text-sm group-hover:gap-2 transition-all">
                        <span>View Report</span>
                        <ArrowRight className="h-4 w-4 ml-1 group-hover:translate-x-1 transition-transform" />
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Report Categories */}
      {!loading && filteredCategories.length > 0 && (
        <div className="space-y-8">
          {filteredCategories.map((category) => {
            // Filter out "Coming Soon" reports
            const availableReports = category.reports.filter(
              (report) => report.status !== "Coming Soon",
            );
            const CategoryIcon = category.icon;

            if (availableReports.length === 0) return null;

            return (
              <div key={category.title} className="space-y-4">
                <div className="flex items-center gap-3 p-4 rounded-lg bg-gradient-to-r from-background via-muted/30 to-background border border-border/50">
                  <div
                    className={`p-3 rounded-lg ${category.bgColor} shadow-sm`}
                  >
                    <CategoryIcon className={`h-6 w-6 ${category.color}`} />
                  </div>
                  <div className="flex-1">
                    <h2 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
                      {category.title}
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      {category.description}
                    </p>
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {availableReports.map((report) => {
                    const ReportIcon = report.icon;
                    const reportSlug =
                      (report as any).slug ||
                      report.name.toLowerCase().replace(/\s+/g, "-");
                    return (
                      <Card
                        key={report.name}
                        className="group relative overflow-hidden border-2 hover:border-primary/50 hover:shadow-lg transition-all duration-300 cursor-pointer bg-gradient-to-br from-background to-muted/20"
                        onClick={() =>
                          report.status === "Available" &&
                          handleReportClick(reportSlug)
                        }
                      >
                        <CardContent className="p-6">
                          <div className="flex items-start justify-between mb-4">
                            <div
                              className={`p-3 rounded-lg bg-primary/5 group-hover:bg-primary/10 transition-colors shadow-sm`}
                            >
                              <ReportIcon className="h-5 w-5 text-primary" />
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 w-6 p-0"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleFavorite(report.name);
                                }}
                              >
                                <Star
                                  className={`h-4 w-4 transition-colors ${
                                    favorites.includes(report.name)
                                      ? "text-yellow-500 fill-yellow-500"
                                      : "text-muted-foreground hover:text-yellow-500"
                                  }`}
                                />
                              </Button>
                              <Badge
                                variant="secondary"
                                className="bg-green-50 text-green-700 border-green-200 hover:bg-green-100"
                              >
                                {report.status}
                              </Badge>
                            </div>
                          </div>
                          <div className="space-y-2">
                            <h3 className="font-semibold text-lg group-hover:text-primary transition-colors">
                              {report.name}
                            </h3>
                            <p className="text-sm text-muted-foreground leading-relaxed">
                              {report.description}
                            </p>
                          </div>
                          {report.status === "Available" && (
                            <div className="mt-6 flex items-center text-primary font-medium text-sm group-hover:gap-2 transition-all">
                              <span>View Report</span>
                              <ArrowRight className="h-4 w-4 ml-1 group-hover:translate-x-1 transition-transform" />
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
