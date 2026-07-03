"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Download, FileText, Loader2, ArrowLeft } from "lucide-react";
import { useFormatting } from "@/lib/hooks/use-formatting";
import { usePreferences } from "@/lib/contexts/preferences-context";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import api from "@/lib/axios";
import { toast } from "sonner";
import { DatePicker } from "@/components/ui/date-picker";

const strToDate = (s: string | null | undefined) => s ? new Date(s + "T12:00:00") : undefined;
const dateToStr = (d: Date | undefined) => d ? d.toISOString().split("T")[0] : "";

const reportTypeMap: Record<string, string> = {
  "monthly-revenue": "monthly-revenue",
  "expense-analysis": "expense-analysis",
  "profit-loss": "profit-loss",
  "invoice-aging": "invoice-aging",
  "project-status": "project-status",
  "inventory-usage": "inventory-usage",
};

const reportNameMap: Record<string, string> = {
  "monthly-revenue": "Monthly Revenue Report",
  "expense-analysis": "Expense Analysis",
  "profit-loss": "Profit & Loss Statement",
  "invoice-aging": "Invoice Aging Report",
  "project-status": "Project Status Overview",
  "inventory-usage": "Inventory Usage Report",
};

export default function ReportDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { formatCurrency, formatDate } = useFormatting();
  const { getDatePlaceholder } = usePreferences();
  const slug = params.slug as string;
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingPDF, setExportingPDF] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);

  const reportType = reportTypeMap[slug] || slug;
  const reportName =
    reportNameMap[slug] ||
    slug.replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());

  // Validate date range
  const validateDateRange = (start: string, end: string): boolean => {
    if (start && end) {
      const startDateObj = new Date(start);
      const endDateObj = new Date(end);
      if (endDateObj < startDateObj) {
        setDateError("End date cannot be earlier than start date");
        return false;
      }
    }
    setDateError(null);
    return true;
  };

  // Fetch on initial load / slug change only — date filter is applied via the Apply button
  useEffect(() => {
    fetchReportData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const fetchReportData = async () => {
    if (!validateDateRange(startDate, endDate)) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const apiEndpoint = reportType;
      const params = new URLSearchParams();
      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);

      const response = await api.get(
        `/api/reports/${apiEndpoint}?${params.toString()}`,
      );
      if (response.data.success) {
        setData(response.data.data);
      } else {
        setError(response.data.error || "Failed to load report data");
      }
    } catch (err: any) {
      console.error("Error fetching report data:", err);
      setError(err.response?.data?.error || "Failed to load report data");
    } finally {
      setLoading(false);
    }
  };

  const handleExportExcel = async () => {
    if (!data) {
      toast.error("No data available to export");
      return;
    }

    setExportingExcel(true);
    toast.loading("Preparing Excel export...", { id: "export-excel" });

    try {
      const ExcelJS = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      const sheetName =
        reportName.length > 31 ? reportName.substring(0, 31) : reportName;
      const worksheet = workbook.addWorksheet(sheetName);

      worksheet.addRow([reportName]);
      worksheet.getRow(1).font = { bold: true, size: 16 };
      worksheet.mergeCells(1, 1, 1, 5);

      if (startDate || endDate) {
        worksheet.addRow([
          `Date Range: ${startDate ? formatDate(new Date(startDate)) : "All"} - ${endDate ? formatDate(new Date(endDate)) : "All"}`,
        ]);
        worksheet.mergeCells(2, 1, 2, 5);
      }

      worksheet.addRow([]);

      if (data.summary) {
        worksheet.addRow(["Summary"]);
        worksheet.getRow(worksheet.rowCount).font = { bold: true, size: 14 };
        worksheet.mergeCells(worksheet.rowCount, 1, worksheet.rowCount, 5);

        if (typeof data.summary === "object") {
          Object.entries(data.summary).forEach(([key, value]) => {
            const label = key
              .replace(/([A-Z])/g, " $1")
              .replace(/^./, (str) => str.toUpperCase());
            const displayValue =
              typeof value === "number" && value > 1000
                ? formatCurrency(value as number)
                : typeof value === "number" && value < 1 && value > 0
                  ? `${((value as number) * 100).toFixed(1)}%`
                  : String(value);
            worksheet.addRow([label, displayValue]);
          });
        }
        worksheet.addRow([]);
      }

      if (data.projects && Array.isArray(data.projects)) {
        worksheet.addRow(["Project Details"]);
        worksheet.getRow(worksheet.rowCount).font = { bold: true, size: 14 };

        if (data.projects.length > 0) {
          const headers = Object.keys(data.projects[0]).filter(
            (h) => h !== "stages" && h !== "projectId" && h !== "id",
          );
          worksheet.addRow(
            headers.map((h) =>
              h
                .replace(/([A-Z])/g, " $1")
                .replace(/^./, (str) => str.toUpperCase()),
            ),
          );
          worksheet.getRow(worksheet.rowCount).font = { bold: true };

          data.projects.forEach((project: any) => {
            const row = headers.map((header) => {
              const value = project[header];

              // Check if value is a date - more specific check
              const isDateValue =
                value instanceof Date ||
                (typeof value === "string" &&
                  (/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2})?/.test(value) ||
                    (!isNaN(Date.parse(value)) && value.length > 10)));

              if (isDateValue) {
                return formatDate(new Date(value));
              }
              if (typeof value === "boolean") {
                return value ? "Yes" : "No";
              }
              if (typeof value === "number" && value > 1000) {
                return formatCurrency(value);
              }
              if (
                typeof value === "number" &&
                value <= 100 &&
                value >= 0 &&
                header === "progress"
              ) {
                return `${value}%`;
              }
              return value ?? "";
            });
            worksheet.addRow(row);
          });
        }
      } else if (data.byProject && Array.isArray(data.byProject)) {
        worksheet.addRow(["Revenue by Project"]);
        worksheet.getRow(worksheet.rowCount).font = { bold: true };
        worksheet.addRow(["Project", "Revenue", "Invoice Count"]);
        worksheet.getRow(worksheet.rowCount).font = { bold: true };

        data.byProject.forEach((item: any) => {
          worksheet.addRow([
            item.projectName || "",
            formatCurrency(item.revenue || 0),
            item.invoiceCount || 0,
          ]);
        });
      } else if (data.bySupplier && Array.isArray(data.bySupplier)) {
        worksheet.addRow(["Expenses by Supplier"]);
        worksheet.getRow(worksheet.rowCount).font = { bold: true };
        worksheet.addRow(["Supplier", "Total", "Order Count"]);
        worksheet.getRow(worksheet.rowCount).font = { bold: true };

        data.bySupplier.forEach((item: any) => {
          worksheet.addRow([
            item.supplierName || "",
            formatCurrency(item.total || 0),
            item.orderCount || 0,
          ]);
        });
      } else if (data.agingBuckets) {
        // Invoice Aging Report
        worksheet.addRow(["Aging Buckets Summary"]);
        worksheet.getRow(worksheet.rowCount).font = { bold: true, size: 14 };
        worksheet.addRow(["Period", "Amount", "Invoice Count"]);
        worksheet.getRow(worksheet.rowCount).font = { bold: true };

        Object.values(data.agingBuckets).forEach((bucket: any) => {
          worksheet.addRow([
            bucket.label || "",
            bucket.amount || 0,
            bucket.count || 0,
          ]);
        });

        worksheet.addRow([]);

        // Add detailed invoices by bucket
        Object.entries(data.agingBuckets).forEach(
          ([key, bucket]: [string, any]) => {
            if (bucket.invoices && bucket.invoices.length > 0) {
              worksheet.addRow([`${bucket.label} - Detailed Invoices`]);
              worksheet.getRow(worksheet.rowCount).font = {
                bold: true,
                size: 14,
              };
              worksheet.addRow([
                "Invoice Number",
                "Client",
                "Project",
                "Issue Date",
                "Due Date",
                "Total Amount",
                "Outstanding",
                "Days Overdue",
                "Status",
              ]);
              worksheet.getRow(worksheet.rowCount).font = { bold: true };

              bucket.invoices
                .sort((a: any, b: any) => b.daysOverdue - a.daysOverdue)
                .forEach((invoice: any) => {
                  worksheet.addRow([
                    invoice.invoiceNumber || `#${invoice.id}`,
                    invoice.clientName || "N/A",
                    invoice.projectName || "N/A",
                    formatDate(new Date(invoice.issueDate)),
                    formatDate(new Date(invoice.dueDate)),
                    invoice.total || 0,
                    invoice.outstanding || 0,
                    invoice.daysOverdue || 0,
                    invoice.status || "N/A",
                  ]);
                });

              worksheet.addRow([]);
            }
          },
        );

        // Add all invoices summary
        if (
          data.invoices &&
          Array.isArray(data.invoices) &&
          data.invoices.length > 0
        ) {
          worksheet.addRow(["All Outstanding Invoices Summary"]);
          worksheet.getRow(worksheet.rowCount).font = { bold: true, size: 14 };
          worksheet.addRow([
            "Invoice Number",
            "Client",
            "Project",
            "Due Date",
            "Outstanding",
            "Days Overdue",
          ]);
          worksheet.getRow(worksheet.rowCount).font = { bold: true };

          data.invoices.forEach((invoice: any) => {
            worksheet.addRow([
              invoice.invoiceNumber || `#${invoice.id}`,
              invoice.clientName || "N/A",
              invoice.projectName || "N/A",
              formatDate(new Date(invoice.dueDate)),
              invoice.outstanding || 0,
              invoice.daysOverdue || 0,
            ]);
          });
        }
      } else if (
        data.categoryUsage ||
        data.itemUsage ||
        data.stockLevels ||
        data.detailedUsage
      ) {
        // Inventory Usage Report
        if (
          data.categoryUsage &&
          Array.isArray(data.categoryUsage) &&
          data.categoryUsage.length > 0
        ) {
          worksheet.addRow(["Usage by Category"]);
          worksheet.getRow(worksheet.rowCount).font = { bold: true, size: 14 };
          worksheet.addRow([
            "Category",
            "Total Quantity",
            "Total Value",
            "Items Used",
            "Projects",
          ]);
          worksheet.getRow(worksheet.rowCount).font = { bold: true };

          data.categoryUsage.forEach((cat: any) => {
            worksheet.addRow([
              cat.category || "Uncategorized",
              cat.totalQuantity || 0,
              cat.totalValue || 0,
              cat.itemCount || 0,
              cat.projects || 0,
            ]);
          });
          worksheet.addRow([]);
        }

        if (
          data.itemUsage &&
          Array.isArray(data.itemUsage) &&
          data.itemUsage.length > 0
        ) {
          worksheet.addRow(["Usage by Item"]);
          worksheet.getRow(worksheet.rowCount).font = { bold: true, size: 14 };
          worksheet.addRow([
            "Item Name",
            "Category",
            "Unit",
            "Total Quantity",
            "Total Value",
            "Usage Count",
            "Projects",
          ]);
          worksheet.getRow(worksheet.rowCount).font = { bold: true };

          data.itemUsage
            .sort((a: any, b: any) => b.totalQuantity - a.totalQuantity)
            .forEach((item: any) => {
              worksheet.addRow([
                item.itemName || "Unknown",
                item.category || "Uncategorized",
                item.unit || "unit",
                item.totalQuantity || 0,
                item.totalValue || 0,
                item.usageCount || 0,
                item.projects || 0,
              ]);
            });
          worksheet.addRow([]);
        }

        if (
          data.stockLevels &&
          Array.isArray(data.stockLevels) &&
          data.stockLevels.length > 0
        ) {
          worksheet.addRow(["Stock Levels"]);
          worksheet.getRow(worksheet.rowCount).font = { bold: true, size: 14 };
          worksheet.addRow([
            "Item Name",
            "Category",
            "Unit",
            "Current Stock",
            "Available Stock",
            "Status",
          ]);
          worksheet.getRow(worksheet.rowCount).font = { bold: true };

          data.stockLevels
            .sort((a: any, b: any) => a.availableStock - b.availableStock)
            .forEach((stock: any) => {
              worksheet.addRow([
                stock.itemName || "Unknown",
                stock.category || "Uncategorized",
                stock.unit || "unit",
                stock.currentStock || 0,
                stock.availableStock || 0,
                stock.lowStock
                  ? "Low Stock"
                  : stock.availableStock < stock.currentStock * 0.2
                    ? "Warning"
                    : "In Stock",
              ]);
            });
          worksheet.addRow([]);
        }

        if (
          data.detailedUsage &&
          Array.isArray(data.detailedUsage) &&
          data.detailedUsage.length > 0
        ) {
          worksheet.addRow(["Detailed Usage Records"]);
          worksheet.getRow(worksheet.rowCount).font = { bold: true, size: 14 };
          worksheet.addRow([
            "Item Name",
            "SKU",
            "Category",
            "Project",
            "Client",
            "Supplier",
            "Quantity",
            "Unit Price",
            "Total Value",
            "Usage Date",
          ]);
          worksheet.getRow(worksheet.rowCount).font = { bold: true };

          data.detailedUsage.forEach((usage: any) => {
            worksheet.addRow([
              usage.itemName || "Unknown",
              usage.itemSku || "N/A",
              usage.category || "Uncategorized",
              usage.projectName || "Unknown Project",
              usage.projectClient || "N/A",
              usage.supplierName || "N/A",
              usage.quantity || 0,
              usage.unitPrice || 0,
              usage.totalValue || 0,
              formatDate(new Date(usage.usageDate)),
            ]);
          });
        }
      } else if (data.items && Array.isArray(data.items)) {
        worksheet.addRow(["Details"]);
        worksheet.getRow(worksheet.rowCount).font = { bold: true };

        if (data.items.length > 0) {
          const headers = Object.keys(data.items[0]);
          worksheet.addRow(
            headers.map((h) =>
              h
                .replace(/([A-Z])/g, " $1")
                .replace(/^./, (str) => str.toUpperCase()),
            ),
          );
          worksheet.getRow(worksheet.rowCount).font = { bold: true };

          data.items.forEach((item: any) => {
            const row = headers.map((header) => {
              const value = item[header];
              if (typeof value === "number" && value > 1000) {
                return formatCurrency(value);
              }
              if (typeof value === "number" && value <= 1 && value > 0) {
                return `${(value * 100).toFixed(1)}%`;
              }

              // Check if value is a date - more specific check
              const isDateValue =
                value instanceof Date ||
                (typeof value === "string" &&
                  (/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2})?/.test(value) ||
                    (!isNaN(Date.parse(value)) && value.length > 10)));

              if (isDateValue) {
                return formatDate(new Date(value));
              }
              return value?.toString() || "";
            });
            worksheet.addRow(row);
          });
        }
      } else if (data.monthly && Array.isArray(data.monthly)) {
        // Profit & Loss Statement - Monthly breakdown
        worksheet.addRow(["Monthly Profit & Loss Breakdown"]);
        worksheet.getRow(worksheet.rowCount).font = { bold: true, size: 14 };
        worksheet.addRow([
          "Month",
          "Revenue",
          "Expenses",
          "Profit/Loss",
          "Margin (%)",
        ]);
        worksheet.getRow(worksheet.rowCount).font = { bold: true };

        data.monthly
          .sort((a: any, b: any) => {
            return new Date(b.month).getTime() - new Date(a.month).getTime();
          })
          .forEach((month: any) => {
            worksheet.addRow([
              month.month || "",
              month.revenue || 0,
              month.expenses || 0,
              month.profit || 0,
              (month.margin || 0).toFixed(2) + "%",
            ]);
          });

        worksheet.addRow([]);

        // Add revenue details (invoices)
        if (
          data.invoices &&
          Array.isArray(data.invoices) &&
          data.invoices.length > 0
        ) {
          worksheet.addRow(["Revenue Details - Paid Invoices"]);
          worksheet.getRow(worksheet.rowCount).font = { bold: true, size: 14 };
          worksheet.addRow(["Invoice Number", "Project", "Amount", "Date"]);
          worksheet.getRow(worksheet.rowCount).font = { bold: true };

          data.invoices.forEach((invoice: any) => {
            worksheet.addRow([
              invoice.invoiceNumber || `#${invoice.id}`,
              invoice.projectName || "N/A",
              invoice.amount || 0,
              formatDate(new Date(invoice.date)),
            ]);
          });

          worksheet.addRow([]);
        }

        // Add expense details (purchase orders)
        if (
          data.expenses &&
          Array.isArray(data.expenses) &&
          data.expenses.length > 0
        ) {
          worksheet.addRow(["Expense Details - Purchase Orders"]);
          worksheet.getRow(worksheet.rowCount).font = { bold: true, size: 14 };
          worksheet.addRow([
            "Order Number",
            "Supplier",
            "Amount",
            "Item Count",
            "Date",
          ]);
          worksheet.getRow(worksheet.rowCount).font = { bold: true };

          data.expenses.forEach((expense: any) => {
            worksheet.addRow([
              expense.orderNumber || `#${expense.id}`,
              expense.supplierName || "N/A",
              expense.amount || 0,
              expense.itemCount || 0,
              formatDate(new Date(expense.date)),
            ]);
          });
        }
      }

      worksheet.columns.forEach((column: any) => {
        column.width = 20;
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const sanitizedReportName = reportName.replace(/[^a-zA-Z0-9]/g, "_");
      link.download = `${sanitizedReportName}_${new Date().toISOString().split("T")[0]}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success("Excel export completed!", { id: "export-excel" });
    } catch (error) {
      console.error("Error exporting report:", error);
      toast.error("Failed to export report. Please try again.", {
        id: "export-excel",
      });
    } finally {
      setExportingExcel(false);
    }
  };

  const handleExportPDF = async () => {
    if (!data) {
      toast.error("No data available to export");
      return;
    }

    setExportingPDF(true);
    toast.loading("Preparing PDF export...", { id: "export-pdf" });

    try {
      const response = await api.post(
        `/api/reports/${reportType}/export-pdf`,
        {
          reportName,
          data,
          startDate,
          endDate,
        },
        {
          responseType: "blob",
        },
      );

      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const sanitizedReportName = reportName.replace(/[^a-zA-Z0-9]/g, "_");
      link.download = `${sanitizedReportName}_${new Date().toISOString().split("T")[0]}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success("PDF export completed!", { id: "export-pdf" });
    } catch (error) {
      console.error("Error exporting PDF:", error);
      toast.error("Failed to export PDF. Please try again.", {
        id: "export-pdf",
      });
    } finally {
      setExportingPDF(false);
    }
  };

  const renderReportContent = () => {
    if (loading) {
      return (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      );
    }

    if (error) {
      return (
        <div className="py-12 text-center">
          <p className="text-red-600">{error}</p>
          <Button onClick={fetchReportData} className="mt-4" variant="outline">
            Retry
          </Button>
        </div>
      );
    }

    if (!data) {
      return (
        <div className="py-12 text-center text-muted-foreground">
          No data available
        </div>
      );
    }

    // Render based on report type
    switch (slug) {
      case "monthly-revenue":
        return (
          <div className="space-y-6">
            {data.summary && (
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 border border-border rounded-lg bg-card">
                  <p className="text-sm text-muted-foreground">Total Revenue</p>
                  <p className="text-2xl font-bold text-foreground">
                    {formatCurrency(data.summary.totalRevenue)}
                  </p>
                </div>
                <div className="p-4 border border-border rounded-lg bg-card">
                  <p className="text-sm text-muted-foreground">
                    Total Invoices
                  </p>
                  <p className="text-2xl font-bold text-foreground">
                    {data.summary.totalInvoices}
                  </p>
                </div>
                <div className="p-4 border border-border rounded-lg bg-card">
                  <p className="text-sm text-muted-foreground">
                    Average Invoice
                  </p>
                  <p className="text-2xl font-bold text-foreground">
                    {formatCurrency(data.summary.averageInvoice)}
                  </p>
                </div>
              </div>
            )}
            {data.byProject && data.byProject.length > 0 && (
              <div>
                <h3 className="font-semibold mb-3">Revenue by Project</h3>
                <div className="border rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-muted">
                        <tr>
                          <th className="p-3 text-left text-sm font-medium">
                            Project
                          </th>
                          <th className="p-3 text-right text-sm font-medium">
                            Revenue
                          </th>
                          <th className="p-3 text-right text-sm font-medium">
                            Invoices
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.byProject.map((item: any, idx: number) => (
                          <tr key={idx} className="border-t">
                            <td className="p-3">{item.projectName}</td>
                            <td className="p-3 text-right">
                              {formatCurrency(item.revenue)}
                            </td>
                            <td className="p-3 text-right">
                              {item.invoiceCount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        );

      case "expense-analysis":
        return (
          <div className="space-y-6">
            {data.summary && (
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 border border-border rounded-lg bg-card">
                  <p className="text-sm text-muted-foreground">
                    Total Expenses
                  </p>
                  <p className="text-2xl font-bold text-foreground">
                    {formatCurrency(data.summary.totalExpenses)}
                  </p>
                </div>
                <div className="p-4 border border-border rounded-lg bg-card">
                  <p className="text-sm text-muted-foreground">Total Orders</p>
                  <p className="text-2xl font-bold text-foreground">
                    {data.summary.totalOrders}
                  </p>
                </div>
                <div className="p-4 border border-border rounded-lg bg-card">
                  <p className="text-sm text-muted-foreground">Average Order</p>
                  <p className="text-2xl font-bold text-foreground">
                    {formatCurrency(data.summary.averageOrder)}
                  </p>
                </div>
              </div>
            )}
            {data.bySupplier && data.bySupplier.length > 0 && (
              <div>
                <h3 className="font-semibold mb-3">Expenses by Supplier</h3>
                <div className="border rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-muted">
                        <tr>
                          <th className="p-3 text-left text-sm font-medium">
                            Supplier
                          </th>
                          <th className="p-3 text-right text-sm font-medium">
                            Total
                          </th>
                          <th className="p-3 text-right text-sm font-medium">
                            Orders
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.bySupplier.map((item: any, idx: number) => (
                          <tr key={idx} className="border-t">
                            <td className="p-3">{item.supplierName}</td>
                            <td className="p-3 text-right">
                              {formatCurrency(item.total)}
                            </td>
                            <td className="p-3 text-right">
                              {item.orderCount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        );

      case "profit-loss":
        return (
          <div className="space-y-6">
            {data.summary && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 border border-border rounded-lg bg-card">
                  <p className="text-sm text-muted-foreground">Total Revenue</p>
                  <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                    {formatCurrency(data.summary.totalRevenue)}
                  </p>
                </div>
                <div className="p-4 border border-border rounded-lg bg-card">
                  <p className="text-sm text-muted-foreground">
                    Total Expenses
                  </p>
                  <p className="text-2xl font-bold text-red-600 dark:text-red-400">
                    {formatCurrency(data.summary.totalExpenses)}
                  </p>
                </div>
                <div className="p-4 border border-border rounded-lg bg-card">
                  <p className="text-sm text-muted-foreground">Gross Profit</p>
                  <p
                    className={`text-2xl font-bold ${data.summary.grossProfit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}
                  >
                    {formatCurrency(data.summary.grossProfit)}
                  </p>
                </div>
                <div className="p-4 border border-border rounded-lg bg-card">
                  <p className="text-sm text-muted-foreground">Profit Margin</p>
                  <p
                    className={`text-2xl font-bold ${data.summary.profitMargin >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}
                  >
                    {data.summary.profitMargin.toFixed(2)}%
                  </p>
                </div>
              </div>
            )}

            {/* Monthly Breakdown */}
            {data.monthly &&
              Array.isArray(data.monthly) &&
              data.monthly.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3 text-lg">
                    Monthly Profit & Loss Breakdown
                  </h3>
                  <div className="border rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-muted">
                          <tr>
                            <th className="p-3 text-left text-sm font-medium">
                              Month
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Revenue
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Expenses
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Profit/Loss
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Margin
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.monthly
                            .sort((a: any, b: any) => {
                              // Sort by date (most recent first) - month is in format "Jan 2024"
                              const dateA = new Date(a.month);
                              const dateB = new Date(b.month);
                              return dateB.getTime() - dateA.getTime();
                            })
                            .map((month: any, idx: number) => (
                              <tr
                                key={idx}
                                className="border-t hover:bg-muted/50"
                              >
                                <td className="p-3 font-medium text-foreground">
                                  {month.month}
                                </td>
                                <td className="p-3 text-right text-green-600 dark:text-green-400 font-medium">
                                  {formatCurrency(month.revenue || 0)}
                                </td>
                                <td className="p-3 text-right text-red-600 dark:text-red-400 font-medium">
                                  {formatCurrency(month.expenses || 0)}
                                </td>
                                <td
                                  className={`p-3 text-right font-medium ${
                                    (month.profit || 0) >= 0
                                      ? "text-green-600 dark:text-green-400"
                                      : "text-red-600 dark:text-red-400"
                                  }`}
                                >
                                  {formatCurrency(month.profit || 0)}
                                </td>
                                <td
                                  className={`p-3 text-right font-medium ${
                                    (month.margin || 0) >= 0
                                      ? "text-green-600 dark:text-green-400"
                                      : "text-red-600 dark:text-red-400"
                                  }`}
                                >
                                  {(month.margin || 0).toFixed(2)}%
                                </td>
                              </tr>
                            ))}
                        </tbody>
                        {data.summary && (
                          <tfoot className="bg-muted font-bold">
                            <tr className="border-t-2">
                              <td className="p-3 text-foreground">Total</td>
                              <td className="p-3 text-right text-green-600 dark:text-green-400">
                                {formatCurrency(data.summary.totalRevenue)}
                              </td>
                              <td className="p-3 text-right text-red-600 dark:text-red-400">
                                {formatCurrency(data.summary.totalExpenses)}
                              </td>
                              <td
                                className={`p-3 text-right ${
                                  data.summary.grossProfit >= 0
                                    ? "text-green-600 dark:text-green-400"
                                    : "text-red-600 dark:text-red-400"
                                }`}
                              >
                                {formatCurrency(data.summary.grossProfit)}
                              </td>
                              <td
                                className={`p-3 text-right ${
                                  data.summary.profitMargin >= 0
                                    ? "text-green-600 dark:text-green-400"
                                    : "text-red-600 dark:text-red-400"
                                }`}
                              >
                                {data.summary.profitMargin.toFixed(2)}%
                              </td>
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>
                  </div>
                </div>
              )}

            {/* Revenue Details - Invoices */}
            {data.invoices &&
              Array.isArray(data.invoices) &&
              data.invoices.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3 text-lg">
                    Revenue Details - Paid Invoices
                  </h3>
                  <div className="border rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-muted">
                          <tr>
                            <th className="p-3 text-left text-sm font-medium">
                              Invoice Number
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              Project
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Amount
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              Date
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.invoices.map((invoice: any, idx: number) => (
                            <tr
                              key={invoice.id || idx}
                              className="border-t hover:bg-muted/50"
                            >
                              <td className="p-3 font-medium text-foreground">
                                {invoice.invoiceNumber || `#${invoice.id}`}
                              </td>
                              <td className="p-3 text-foreground">
                                {invoice.projectName || "N/A"}
                              </td>
                              <td className="p-3 text-right text-green-600 dark:text-green-400 font-medium">
                                {formatCurrency(invoice.amount || 0)}
                              </td>
                              <td className="p-3 text-foreground">
                                {formatDate(new Date(invoice.date))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-muted font-bold">
                          <tr className="border-t-2">
                            <td colSpan={2} className="p-3 text-foreground">
                              Total Revenue
                            </td>
                            <td className="p-3 text-right text-green-600 dark:text-green-400">
                              {formatCurrency(
                                data.invoices.reduce(
                                  (sum: number, inv: any) =>
                                    sum + (inv.amount || 0),
                                  0,
                                ),
                              )}
                            </td>
                            <td className="p-3 text-foreground">
                              {data.invoices.length} invoices
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>
              )}

            {/* Expense Details - Purchase Orders */}
            {data.expenses &&
              Array.isArray(data.expenses) &&
              data.expenses.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3 text-lg">
                    Expense Details - Purchase Orders
                  </h3>
                  <div className="border rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-muted">
                          <tr>
                            <th className="p-3 text-left text-sm font-medium">
                              Order Number
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              Supplier
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Amount
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Items
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              Date
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.expenses.map((expense: any, idx: number) => (
                            <tr
                              key={expense.id || idx}
                              className="border-t hover:bg-muted/50"
                            >
                              <td className="p-3 font-medium text-foreground">
                                {expense.orderNumber || `#${expense.id}`}
                              </td>
                              <td className="p-3 text-foreground">
                                {expense.supplierName || "N/A"}
                              </td>
                              <td className="p-3 text-right text-red-600 dark:text-red-400 font-medium">
                                {formatCurrency(expense.amount || 0)}
                              </td>
                              <td className="p-3 text-right text-foreground">
                                {expense.itemCount || 0}
                              </td>
                              <td className="p-3 text-foreground">
                                {formatDate(new Date(expense.date))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-muted font-bold">
                          <tr className="border-t-2">
                            <td colSpan={2} className="p-3 text-foreground">
                              Total Expenses
                            </td>
                            <td className="p-3 text-right text-red-600 dark:text-red-400">
                              {formatCurrency(
                                data.expenses.reduce(
                                  (sum: number, exp: any) =>
                                    sum + (exp.amount || 0),
                                  0,
                                ),
                              )}
                            </td>
                            <td className="p-3 text-foreground">
                              {data.expenses.reduce(
                                (sum: number, exp: any) =>
                                  sum + (exp.itemCount || 0),
                                0,
                              )}{" "}
                              items
                            </td>
                            <td className="p-3 text-foreground">
                              {data.expenses.length} orders
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>
              )}
          </div>
        );

      case "invoice-aging":
        return (
          <div className="space-y-6">
            {data.agingBuckets && (
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                {Object.values(data.agingBuckets).map(
                  (bucket: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-4 border border-border rounded-lg bg-card"
                    >
                      <p className="text-sm text-muted-foreground">
                        {bucket.label}
                      </p>
                      <p
                        className={`text-2xl font-bold ${idx >= 3 ? "text-red-600 dark:text-red-400" : "text-foreground"}`}
                      >
                        {formatCurrency(bucket.amount)}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {bucket.count} invoices
                      </p>
                    </div>
                  ),
                )}
              </div>
            )}

            {/* Detailed Invoice List by Aging Bucket */}
            {data.agingBuckets &&
              Object.entries(data.agingBuckets)
                .filter(
                  ([_, bucket]: [string, any]) =>
                    bucket.invoices && bucket.invoices.length > 0,
                )
                .map(([key, bucket]: [string, any]) => (
                  <div key={key}>
                    <h3 className="font-semibold mb-3 text-lg">
                      {bucket.label} ({bucket.count} invoices)
                    </h3>
                    <div className="border rounded-lg overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead className="bg-muted">
                            <tr>
                              <th className="p-3 text-left text-sm font-medium">
                                Invoice Number
                              </th>
                              <th className="p-3 text-left text-sm font-medium">
                                Client
                              </th>
                              <th className="p-3 text-left text-sm font-medium">
                                Project
                              </th>
                              <th className="p-3 text-left text-sm font-medium">
                                Issue Date
                              </th>
                              <th className="p-3 text-left text-sm font-medium">
                                Due Date
                              </th>
                              <th className="p-3 text-right text-sm font-medium">
                                Total Amount
                              </th>
                              <th className="p-3 text-right text-sm font-medium">
                                Outstanding
                              </th>
                              <th className="p-3 text-right text-sm font-medium">
                                Days Overdue
                              </th>
                              <th className="p-3 text-left text-sm font-medium">
                                Status
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {bucket.invoices
                              .sort(
                                (a: any, b: any) =>
                                  b.daysOverdue - a.daysOverdue,
                              )
                              .map((invoice: any, idx: number) => (
                                <tr
                                  key={invoice.id || idx}
                                  className="border-t hover:bg-muted/50"
                                >
                                  <td className="p-3 font-medium text-foreground">
                                    {invoice.invoiceNumber || `#${invoice.id}`}
                                  </td>
                                  <td className="p-3 text-foreground">
                                    {invoice.clientName || "N/A"}
                                  </td>
                                  <td className="p-3 text-foreground">
                                    {invoice.projectName || "N/A"}
                                  </td>
                                  <td className="p-3 text-foreground">
                                    {formatDate(new Date(invoice.issueDate))}
                                  </td>
                                  <td className="p-3 text-foreground">
                                    {formatDate(new Date(invoice.dueDate))}
                                  </td>
                                  <td className="p-3 text-right text-foreground">
                                    {formatCurrency(invoice.total || 0)}
                                  </td>
                                  <td className="p-3 text-right font-medium text-red-600 dark:text-red-400">
                                    {formatCurrency(invoice.outstanding || 0)}
                                  </td>
                                  <td className="p-3 text-right">
                                    <span
                                      className={`px-2 py-1 rounded text-xs font-medium ${
                                        invoice.daysOverdue > 90
                                          ? "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-400"
                                          : invoice.daysOverdue > 60
                                            ? "bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-400"
                                            : invoice.daysOverdue > 30
                                              ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-500/15 dark:text-yellow-400"
                                              : invoice.daysOverdue > 0
                                                ? "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-400"
                                                : "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400"
                                      }`}
                                    >
                                      {invoice.daysOverdue > 0
                                        ? `${invoice.daysOverdue} days`
                                        : "Current"}
                                    </span>
                                  </td>
                                  <td className="p-3">
                                    <span
                                      className={`px-2 py-1 rounded text-xs font-medium ${
                                        invoice.status === "overdue"
                                          ? "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-400"
                                          : invoice.status === "sent"
                                            ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-500/15 dark:text-yellow-400"
                                            : "bg-gray-100 text-gray-800 dark:bg-muted dark:text-muted-foreground"
                                      }`}
                                    >
                                      {invoice.status || "N/A"}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                          </tbody>
                          <tfoot className="bg-muted font-bold">
                            <tr className="border-t-2">
                              <td colSpan={5} className="p-3 text-foreground">
                                Total for {bucket.label}
                              </td>
                              <td className="p-3 text-right text-foreground">
                                {formatCurrency(
                                  bucket.invoices.reduce(
                                    (sum: number, inv: any) =>
                                      sum + (inv.total || 0),
                                    0,
                                  ),
                                )}
                              </td>
                              <td className="p-3 text-right text-red-600 dark:text-red-400">
                                {formatCurrency(bucket.amount)}
                              </td>
                              <td colSpan={2} className="p-3 text-foreground">
                                {bucket.count} invoices
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  </div>
                ))}

            {/* All Invoices Summary Table */}
            {data.invoices &&
              Array.isArray(data.invoices) &&
              data.invoices.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3 text-lg">
                    All Outstanding Invoices Summary
                  </h3>
                  <div className="border rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-muted">
                          <tr>
                            <th className="p-3 text-left text-sm font-medium">
                              Invoice Number
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              Client
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              Project
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              Due Date
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Outstanding
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Days Overdue
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.invoices.map((invoice: any, idx: number) => (
                            <tr
                              key={invoice.id || idx}
                              className="border-t hover:bg-muted/50"
                            >
                              <td className="p-3 font-medium text-foreground">
                                {invoice.invoiceNumber || `#${invoice.id}`}
                              </td>
                              <td className="p-3 text-foreground">
                                {invoice.clientName || "N/A"}
                              </td>
                              <td className="p-3 text-foreground">
                                {invoice.projectName || "N/A"}
                              </td>
                              <td className="p-3 text-foreground">
                                {formatDate(new Date(invoice.dueDate))}
                              </td>
                              <td className="p-3 text-right font-medium text-red-600 dark:text-red-400">
                                {formatCurrency(invoice.outstanding || 0)}
                              </td>
                              <td className="p-3 text-right">
                                <span
                                  className={`px-2 py-1 rounded text-xs font-medium ${
                                    invoice.daysOverdue > 90
                                      ? "bg-red-100 text-red-800"
                                      : invoice.daysOverdue > 60
                                        ? "bg-orange-100 text-orange-800"
                                        : invoice.daysOverdue > 30
                                          ? "bg-yellow-100 text-yellow-800"
                                          : invoice.daysOverdue > 0
                                            ? "bg-blue-100 text-blue-800"
                                            : "bg-green-100 text-green-800"
                                  }`}
                                >
                                  {invoice.daysOverdue > 0
                                    ? `${invoice.daysOverdue} days`
                                    : "Current"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-muted font-bold">
                          <tr className="border-t-2">
                            <td colSpan={4} className="p-3 text-foreground">
                              Total Outstanding
                            </td>
                            <td className="p-3 text-right text-red-600 dark:text-red-400">
                              {formatCurrency(
                                data.invoices.reduce(
                                  (sum: number, inv: any) =>
                                    sum + (inv.outstanding || 0),
                                  0,
                                ),
                              )}
                            </td>
                            <td className="p-3 text-right text-foreground">
                              {data.invoices.length} invoices
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>
              )}
          </div>
        );

      case "project-status":
        return (
          <div className="space-y-6">
            {data.summary && (
              <div className="grid grid-cols-4 gap-4">
                <div className="p-4 border border-border rounded-lg bg-card">
                  <p className="text-sm text-muted-foreground">
                    Total Projects
                  </p>
                  <p className="text-2xl font-bold text-foreground">
                    {data.summary.totalProjects}
                  </p>
                </div>
                <div className="p-4 border border-border rounded-lg bg-card">
                  <p className="text-sm text-muted-foreground">Active</p>
                  <p className="text-2xl font-bold text-foreground">
                    {data.summary.activeProjects}
                  </p>
                </div>
                <div className="p-4 border border-border rounded-lg bg-card">
                  <p className="text-sm text-muted-foreground">Completed</p>
                  <p className="text-2xl font-bold text-foreground">
                    {data.summary.completedProjects}
                  </p>
                </div>
              </div>
            )}
            {data.projects && data.projects.length > 0 && (
              <div>
                <h3 className="font-semibold mb-3 text-lg">Project Details</h3>
                <div className="border rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-muted">
                        <tr>
                          {Object.keys(data.projects[0])
                            .filter(
                              (h) =>
                                h !== "stages" &&
                                h !== "projectId" &&
                                h !== "id",
                            )
                            .map((key) => (
                              <th
                                key={key}
                                className="p-3 text-left text-sm font-medium capitalize"
                              >
                                {key.replace(/([A-Z])/g, " $1").trim()}
                              </th>
                            ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.projects.map((project: any, idx: number) => (
                          <tr key={idx} className="border-t hover:bg-muted/50">
                            {Object.keys(data.projects[0])
                              .filter(
                                (h) =>
                                  h !== "stages" &&
                                  h !== "projectId" &&
                                  h !== "id",
                              )
                              .map((key) => {
                                const value = project[key];
                                let displayValue = value;

                                // Check if value is a date - more specific check
                                const isDateValue =
                                  value instanceof Date ||
                                  (typeof value === "string" &&
                                    // Check for ISO date format (YYYY-MM-DDTHH:mm:ss or YYYY-MM-DD)
                                    (/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2})?/.test(
                                      value,
                                    ) ||
                                      // Check if it's a valid date string that can be parsed
                                      (!isNaN(Date.parse(value)) &&
                                        value.length > 10)));

                                if (isDateValue) {
                                  displayValue = formatDate(new Date(value));
                                } else if (typeof value === "boolean") {
                                  displayValue = value ? "Yes" : "No";
                                } else if (
                                  typeof value === "number" &&
                                  value > 1000
                                ) {
                                  displayValue = formatCurrency(value);
                                } else if (
                                  typeof value === "number" &&
                                  value <= 100 &&
                                  value >= 0 &&
                                  key === "progress"
                                ) {
                                  displayValue = `${value}%`;
                                } else if (
                                  value === null ||
                                  value === undefined
                                ) {
                                  displayValue = "N/A";
                                }
                                return (
                                  <td key={key} className="p-3">
                                    {String(displayValue || "")}
                                  </td>
                                );
                              })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        );

      case "inventory-usage":
        return (
          <div className="space-y-6">
            {data.summary && (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="p-4 border border-border rounded-lg bg-card">
                  <p className="text-sm text-muted-foreground">Total Items</p>
                  <p className="text-2xl font-bold text-foreground">
                    {data.summary.totalItems || 0}
                  </p>
                </div>
                <div className="p-4 border border-border rounded-lg bg-card">
                  <p className="text-sm text-muted-foreground">Total Value</p>
                  <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                    {formatCurrency(data.summary.totalValue || 0)}
                  </p>
                </div>
                <div className="p-4 border border-border rounded-lg bg-card">
                  <p className="text-sm text-muted-foreground">
                    Low Stock Items
                  </p>
                  <p className="text-2xl font-bold text-red-600 dark:text-red-400">
                    {data.summary.lowStockItems || 0}
                  </p>
                </div>
              </div>
            )}

            {/* Category Usage Breakdown */}
            {data.categoryUsage &&
              Array.isArray(data.categoryUsage) &&
              data.categoryUsage.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3 text-lg">
                    Usage by Category
                  </h3>
                  <div className="border rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-muted">
                          <tr>
                            <th className="p-3 text-left text-sm font-medium">
                              Category
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Total Quantity
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Total Value
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Items Used
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Projects
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.categoryUsage.map((cat: any, idx: number) => (
                            <tr
                              key={idx}
                              className="border-t hover:bg-muted/50"
                            >
                              <td className="p-3 font-medium">
                                {cat.category || "Uncategorized"}
                              </td>
                              <td className="p-3 text-right">
                                {cat.totalQuantity || 0}
                              </td>
                              <td className="p-3 text-right text-green-600 font-medium">
                                {formatCurrency(cat.totalValue || 0)}
                              </td>
                              <td className="p-3 text-right">
                                {cat.itemCount || 0}
                              </td>
                              <td className="p-3 text-right">
                                {cat.projects || 0}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

            {/* Item Usage Breakdown */}
            {data.itemUsage &&
              Array.isArray(data.itemUsage) &&
              data.itemUsage.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3 text-lg">Usage by Item</h3>
                  <div className="border rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-muted">
                          <tr>
                            <th className="p-3 text-left text-sm font-medium">
                              Item Name
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              Category
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              Unit
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Total Quantity
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Total Value
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Usage Count
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Projects
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.itemUsage
                            .sort(
                              (a: any, b: any) =>
                                b.totalQuantity - a.totalQuantity,
                            )
                            .map((item: any, idx: number) => (
                              <tr
                                key={item.itemId || idx}
                                className="border-t hover:bg-muted/50"
                              >
                                <td className="p-3 font-medium">
                                  {item.itemName || "Unknown"}
                                </td>
                                <td className="p-3">
                                  {item.category || "Uncategorized"}
                                </td>
                                <td className="p-3">{item.unit || "unit"}</td>
                                <td className="p-3 text-right">
                                  {item.totalQuantity || 0}
                                </td>
                                <td className="p-3 text-right text-green-600 font-medium">
                                  {formatCurrency(item.totalValue || 0)}
                                </td>
                                <td className="p-3 text-right">
                                  {item.usageCount || 0}
                                </td>
                                <td className="p-3 text-right">
                                  {item.projects || 0}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

            {/* Stock Levels */}
            {data.stockLevels &&
              Array.isArray(data.stockLevels) &&
              data.stockLevels.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3 text-lg">Stock Levels</h3>
                  <div className="border rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-muted">
                          <tr>
                            <th className="p-3 text-left text-sm font-medium">
                              Item Name
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              Category
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              Unit
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Current Stock
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Available Stock
                            </th>
                            <th className="p-3 text-center text-sm font-medium">
                              Status
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.stockLevels
                            .sort(
                              (a: any, b: any) =>
                                a.availableStock - b.availableStock,
                            )
                            .map((stock: any, idx: number) => (
                              <tr
                                key={stock.itemId || idx}
                                className="border-t hover:bg-muted/50"
                              >
                                <td className="p-3 font-medium">
                                  {stock.itemName || "Unknown"}
                                </td>
                                <td className="p-3">
                                  {stock.category || "Uncategorized"}
                                </td>
                                <td className="p-3">{stock.unit || "unit"}</td>
                                <td className="p-3 text-right">
                                  {stock.currentStock || 0}
                                </td>
                                <td className="p-3 text-right font-medium">
                                  {stock.availableStock || 0}
                                </td>
                                <td className="p-3 text-center">
                                  <span
                                    className={`px-2 py-1 rounded text-xs font-medium ${
                                      stock.lowStock
                                        ? "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-400"
                                        : stock.availableStock <
                                            stock.currentStock * 0.2
                                          ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-500/15 dark:text-yellow-400"
                                          : "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400"
                                    }`}
                                  >
                                    {stock.lowStock
                                      ? "Low Stock"
                                      : stock.availableStock <
                                          stock.currentStock * 0.2
                                        ? "Warning"
                                        : "In Stock"}
                                  </span>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

            {/* Detailed Usage Records */}
            {data.detailedUsage &&
              Array.isArray(data.detailedUsage) &&
              data.detailedUsage.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3 text-lg">
                    Detailed Usage Records
                  </h3>
                  <div className="border rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-muted">
                          <tr>
                            <th className="p-3 text-left text-sm font-medium">
                              Item Name
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              SKU
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              Category
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              Project
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              Client
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              Supplier
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Quantity
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Unit Price
                            </th>
                            <th className="p-3 text-right text-sm font-medium">
                              Total Value
                            </th>
                            <th className="p-3 text-left text-sm font-medium">
                              Usage Date
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.detailedUsage.map((usage: any, idx: number) => (
                            <tr
                              key={usage.id || idx}
                              className="border-t hover:bg-muted/50"
                            >
                              <td className="p-3 font-medium">
                                {usage.itemName || "Unknown"}
                              </td>
                              <td className="p-3">{usage.itemSku || "N/A"}</td>
                              <td className="p-3">
                                {usage.category || "Uncategorized"}
                              </td>
                              <td className="p-3">
                                {usage.projectName || "Unknown Project"}
                              </td>
                              <td className="p-3">
                                {usage.projectClient || "N/A"}
                              </td>
                              <td className="p-3">
                                {usage.supplierName || "N/A"}
                              </td>
                              <td className="p-3 text-right">
                                {usage.quantity || 0}
                              </td>
                              <td className="p-3 text-right">
                                {formatCurrency(usage.unitPrice || 0)}
                              </td>
                              <td className="p-3 text-right text-green-600 font-medium">
                                {formatCurrency(usage.totalValue || 0)}
                              </td>
                              <td className="p-3">
                                {formatDate(new Date(usage.usageDate))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
          </div>
        );

      default:
        return (
          <div className="space-y-4">
            <pre className="p-4 bg-muted rounded-lg overflow-auto text-xs">
              {JSON.stringify(data, null, 2)}
            </pre>
          </div>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push("/reports")}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Reports
        </Button>
      </div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <DashboardHeader
            title={reportName}
            description={`View and export ${reportName.toLowerCase()} data`}
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Report Filters</CardTitle>
          <CardDescription>
            Filter the report data by date range
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4 items-end">
            <div className="flex-1 grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="startDate">Start Date</Label>
                <DatePicker
                  value={strToDate(startDate)}
                  onChange={(d) => {
                    const str = dateToStr(d);
                    setStartDate(str);
                    if (endDate) {
                      validateDateRange(str, endDate);
                    }
                  }}
                />
              </div>
              <div>
                <Label htmlFor="endDate">End Date</Label>
                <DatePicker
                  value={strToDate(endDate)}
                  onChange={(d) => {
                    const str = dateToStr(d);
                    setEndDate(str);
                    if (startDate) {
                      validateDateRange(startDate, str);
                    }
                  }}
                  disabled={startDate ? (date) => {
                    const start = new Date(startDate + "T00:00:00");
                    return date < start;
                  } : undefined}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  if (validateDateRange(startDate, endDate)) {
                    fetchReportData();
                  }
                }}
                disabled={loading || !!dateError}
              >
                Apply Filter
              </Button>
              <Button
                onClick={() => {
                  setStartDate("");
                  setEndDate("");
                  setDateError(null);
                  setTimeout(() => fetchReportData(), 0);
                }}
                variant="outline"
                disabled={!startDate && !endDate}
              >
                Clear Filter
              </Button>
              <Button
                onClick={handleExportPDF}
                variant="outline"
                disabled={exportingPDF || !data || loading || !!dateError}
              >
                {exportingPDF ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Exporting...
                  </>
                ) : (
                  <>
                    <FileText className="mr-2 h-4 w-4" />
                    Export PDF
                  </>
                )}
              </Button>
              <Button
                onClick={handleExportExcel}
                variant="outline"
                disabled={exportingExcel || !data || loading || !!dateError}
              >
                {exportingExcel ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Exporting...
                  </>
                ) : (
                  <>
                    <Download className="mr-2 h-4 w-4" />
                    Export Excel
                  </>
                )}
              </Button>
            </div>
          </div>
          {dateError && (
            <div className="mt-2 text-sm text-red-600">{dateError}</div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Report Data</CardTitle>
        </CardHeader>
        <CardContent>{renderReportContent()}</CardContent>
      </Card>
    </div>
  );
}
