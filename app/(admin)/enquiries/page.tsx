"use client";

import { useState, useEffect, useRef } from "react";
import { ScrollableTable } from "@/components/ui/scrollable-table";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageInfoTooltip } from "@/components/page-info-tooltip";
import {
  Plus,
  Search,
  Filter,
  Eye,
  Edit,
  Trash2,
  ArrowUpDown,
  Mail,
  Phone,
  Building,
  DollarSign,
  Clock,
  AlertCircle,
  CheckCircle,
  XCircle,
  FileText,
  ArrowRight,
  MoreHorizontal,
  Download,
  Upload,
  Loader2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useFormatting } from "@/lib/hooks/use-formatting";
import { usePreferences } from "@/lib/contexts/preferences-context";
import { DatePicker } from "@/components/ui/date-picker";
import api from "@/lib/axios";
import { format } from "date-fns";
import { useFeatureLimits } from "@/hooks/use-feature-limits";
import { FeatureModule } from "@/lib/enums/feature-module";
import { UpgradeModal } from "@/components/upgrade-modal";
import { formatStatusText } from "@/lib/utils";
import { useSubscription } from "@/hooks/use-subscription";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { PlanWarningDialog } from "@/components/plan-warning-dialog";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { isSubscriptionActive } from "@/lib/utils/subscription-utils";
import React from "react";

interface Enquiry {
  id: string;
  enquiryNumber: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  clientCompany?: string;
  projectType: string;
  projectDescription?: string;
  budget?: number;
  currency?: string;
  estimatedDuration?: number;
  priority: string;
  status: string;
  source?: string;
  notes?: string;
  followUpDate?: string;
  unitSystem?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  assignedTo?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  convertedProject?: {
    id: string;
    name: string;
    status: string;
  };
}

const statusColors = {
  new: "bg-blue-100 text-blue-800",
  in_progress: "bg-blue-100 text-blue-800",
  quoted: "bg-purple-100 text-purple-800",
  converted: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-800",
};

const priorityColors = {
  low: "bg-green-100 text-green-800",
  medium: "bg-yellow-100 text-yellow-800",
  high: "bg-orange-100 text-orange-800",
  urgent: "bg-red-100 text-red-800",
};

export default function EnquiriesPage() {
  const router = useRouter();
  const { formatCurrency, formatDate, formatCurrencyFor } = useFormatting();
  const { preferences } = usePreferences();
  const [taxConfig, setTaxConfig] = useState<any>(null);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [assignedToFilter, setAssignedToFilter] = useState("all");
  const [users, setUsers] = useState<{ id: string; firstName: string; lastName: string }[]>([]);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [summary, setSummary] = useState({ total: 0, new: 0, in_progress: 0, converted: 0 });
  const [hasAnyEnquiries, setHasAnyEnquiries] = useState<boolean | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [enquiryToDelete, setEnquiryToDelete] = useState<string | null>(null);
  const [statusChangeDialog, setStatusChangeDialog] = useState<{
    open: boolean;
    enquiry: Enquiry | null;
    newStatus: string;
  }>({ open: false, enquiry: null, newStatus: "" });
  const [statusChangeNote, setStatusChangeNote] = useState("");
  const [statusChangeSubmitting, setStatusChangeSubmitting] = useState(false);
  const [priorityChangeDialog, setPriorityChangeDialog] = useState<{
    open: boolean;
    enquiry: Enquiry | null;
    newPriority: string;
  }>({ open: false, enquiry: null, newPriority: "" });
  const [priorityChangeNote, setPriorityChangeNote] = useState("");
  const [priorityChangeSubmitting, setPriorityChangeSubmitting] = useState(false);

  // Feature limits
  const { canCreate, getCurrentCount, getLimit, showUpgradeModal } =
    useFeatureLimits();
  const [showUpgradeModalState, setShowUpgradeModalState] = useState(false);

  const { subscription } = useSubscription();
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false);

  // Bulk upload state
  const [bulkUploadLoading, setBulkUploadLoading] = useState(false);
  const [templateLoading, setTemplateLoading] = useState(false);
  const bulkUploadInputRef = React.useRef<HTMLInputElement>(null);
  const [bulkErrorDialog, setBulkErrorDialog] = useState(false);
  const [bulkErrors, setBulkErrors] = useState<Array<{ row: number; message: string }>>([]);
  const [bulkErrorSummary, setBulkErrorSummary] = useState("");

  const handleDownloadTemplate = async () => {
    try {
      setTemplateLoading(true);
      const res = await fetch("/api/enquiries/template", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to download template");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "enquiries_template.xlsx";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Template downloaded");
    } catch {
      toast.error("Failed to download template");
    } finally {
      setTemplateLoading(false);
    }
  };

  const handleBulkUploadClick = () => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true);
      return;
    }
    const input = bulkUploadInputRef.current;
    if (!input) return;
    setTimeout(() => {
      input.click();
    }, 0);
  };

  const handleBulkUploadFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const name = (file.name || "").toLowerCase();
    if (!name.endsWith(".xlsx") && !name.endsWith(".xls")) {
      toast.error("Please select an Excel file (.xlsx or .xls)");
      return;
    }

    if (file.size > 500 * 1024) {
      toast.error(
        "File must be under 500 KB (use fewer rows to avoid timeout)",
      );
      return;
    }

    try {
      setBulkUploadLoading(true);
      const formData = new FormData();
      formData.append("file", file);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 120000);

      const res = await fetch("/api/enquiries/bulk-upload", {
        method: "POST",
        credentials: "include",
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error || "Bulk upload failed";
        const errors = data.errors as Array<{ row: number; message: string }> | undefined;
        if (errors?.length) {
          setBulkErrors(errors);
          setBulkErrorSummary(msg);
          setBulkErrorDialog(true);
        } else {
          toast.error(msg);
        }
        return;
      }

      const { created = 0 } = data.data || {};
      toast.success(data.message || `Bulk upload complete: ${created} created.`);
      fetchEnquiries();
    } catch (err: any) {
      if (err?.name === "AbortError") {
        toast.error("Upload timed out. Try a smaller file or fewer rows.");
      } else {
        toast.error("Bulk upload failed");
      }
    } finally {
      setBulkUploadLoading(false);
    }
  };

  const handleDownloadBulkErrors = () => {
    const lines: string[] = [];
    lines.push("=".repeat(60));
    lines.push("  BULK UPLOAD ERROR REPORT — ENQUIRIES");
    lines.push("=".repeat(60));
    lines.push(`  Generated : ${formatDate(new Date().toISOString())}`);
    lines.push(`  Summary   : ${bulkErrorSummary}`);
    lines.push(`  Total Errors: ${bulkErrors.length}`);
    lines.push("=".repeat(60));
    lines.push("");

    const byRow = new Map<number, string[]>();
    for (const e of bulkErrors) {
      if (!byRow.has(e.row)) byRow.set(e.row, []);
      byRow.get(e.row)!.push(e.message);
    }

    for (const [row, messages] of Array.from(byRow.entries()).sort((a, b) => a[0] - b[0])) {
      lines.push(`ROW ${row}:`);
      messages.forEach((m, i) => lines.push(`  ${i + 1}. ${m}`));
      lines.push("");
    }

    lines.push("-".repeat(60));
    lines.push("  HOW TO FIX:");
    lines.push("  1. Open your Excel file.");
    lines.push("  2. Go to each row listed above and fix the issue.");
    lines.push("  3. Save the file and re-upload.");
    lines.push("-".repeat(60));

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bulk_upload_errors_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Handle create enquiry button click with limit check
  const handleCreateEnquiry = async () => {
    // Check for subscription expiry first
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true);
      return;
    }

    if (!(await canCreate(FeatureModule.ENQUIRIES))) {
      setShowUpgradeModalState(true);
      return;
    }
    router.push("/enquiries/new");
  };

  const fetchEnquiries = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pageSize.toString(),
        ...(searchTerm && { search: searchTerm }),
        ...(statusFilter && statusFilter !== "all" && { status: statusFilter }),
        ...(priorityFilter &&
          priorityFilter !== "all" && { priority: priorityFilter }),
        ...(assignedToFilter &&
          assignedToFilter !== "all" && { assignedTo: assignedToFilter }),
        ...(dateFrom && { dateFrom }),
        ...(dateTo && { dateTo }),
        sortBy,
        sortOrder,
      });

      const response = await api.get(`/api/enquiries?${params}`);
      if (response.data.success) {
        const fetchedEnquiries = response.data.data.enquiries;
        const fetchedTotal = response.data.data.pagination.totalCount;
        setEnquiries(fetchedEnquiries);
        setTotalPages(response.data.data.pagination.totalPages);
        setTotalCount(fetchedTotal);
        if (response.data.data.summary) {
          setSummary(response.data.data.summary);
        }
        setHasAnyEnquiries((prev) => {
          if (prev === null) return fetchedTotal > 0;
          return prev || fetchedTotal > 0;
        });
      }
    } catch (error) {
      console.error("Error fetching enquiries:", error);
      toast.error("Failed to fetch enquiries");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEnquiries();
  }, [
    page,
    pageSize,
    searchTerm,
    statusFilter,
    priorityFilter,
    assignedToFilter,
    dateFrom,
    dateTo,
    sortBy,
    sortOrder,
  ]);

  useEffect(() => {
    api.get("/api/company/tax-config", { suppressErrorToast: true } as any)
      .then(r => { if (r.data.success) setTaxConfig(r.data.data) })
      .catch(() => {});
    api.get("/api/users", { suppressErrorToast: true } as any)
      .then(r => { if (r.data.success) setUsers(r.data.data) })
      .catch(() => {});
  }, []);


  const handleDelete = async (enquiryId: string) => {
    try {
      const response = await api.post(`/api/enquiries/${enquiryId}`, {
        action: "delete",
      });
      if (response.data.success) {
        toast.success("Enquiry deleted successfully");
        fetchEnquiries();
      }
    } catch (error) {
      console.error("Error deleting enquiry:", error);
      toast.error("Failed to delete enquiry");
    }
  };

  const handleConvertToProject = (enquiryId: string) => {
    router.push(`/enquiries/${enquiryId}/convert`);
  };

  const openStatusChangeDialog = (enquiry: Enquiry, newStatus: string) => {
    if (enquiry.status === newStatus) return;
    setStatusChangeDialog({ open: true, enquiry, newStatus });
    setStatusChangeNote("");
  };

  const closeStatusChangeDialog = () => {
    setStatusChangeDialog({ open: false, enquiry: null, newStatus: "" });
    setStatusChangeNote("");
  };

  const confirmStatusChange = async () => {
    const { enquiry, newStatus } = statusChangeDialog;
    if (!enquiry || !newStatus) return;
    try {
      setStatusChangeSubmitting(true);
      const response = await api.post(`/api/enquiries/${enquiry.id}/status`, {
        status: newStatus,
        note: statusChangeNote.trim() || undefined,
      });
      if (response.data?.success) {
        toast.success("Status updated");
        setEnquiries((prev) =>
          prev.map((e) =>
            e.id === enquiry.id ? { ...e, status: newStatus } : e,
          ),
        );
        closeStatusChangeDialog();
      } else {
        toast.error(response.data?.error || "Failed to update status");
      }
    } catch (error: any) {
      const message =
        error?.response?.data?.error || "Failed to update status";
      toast.error(message);
    } finally {
      setStatusChangeSubmitting(false);
    }
  };

  const openPriorityChangeDialog = (enquiry: Enquiry, newPriority: string) => {
    if (enquiry.priority === newPriority) return;
    setPriorityChangeDialog({ open: true, enquiry, newPriority });
    setPriorityChangeNote("");
  };

  const closePriorityChangeDialog = () => {
    setPriorityChangeDialog({ open: false, enquiry: null, newPriority: "" });
    setPriorityChangeNote("");
  };

  const confirmPriorityChange = async () => {
    const { enquiry, newPriority } = priorityChangeDialog;
    if (!enquiry || !newPriority) return;
    try {
      setPriorityChangeSubmitting(true);
      const response = await api.post(
        `/api/enquiries/${enquiry.id}/priority`,
        {
          priority: newPriority,
          note: priorityChangeNote.trim() || undefined,
        },
      );
      if (response.data?.success) {
        toast.success("Priority updated");
        setEnquiries((prev) =>
          prev.map((e) =>
            e.id === enquiry.id ? { ...e, priority: newPriority } : e,
          ),
        );
        closePriorityChangeDialog();
      } else {
        toast.error(response.data?.error || "Failed to update priority");
      }
    } catch (error: any) {
      const message =
        error?.response?.data?.error || "Failed to update priority";
      toast.error(message);
    } finally {
      setPriorityChangeSubmitting(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "new":
        return <FileText className="h-4 w-4" />;
      case "in_progress":
        return <Clock className="h-4 w-4" />;
      case "quoted":
        return <DollarSign className="h-4 w-4" />;
      case "converted":
        return <CheckCircle className="h-4 w-4" />;
      case "cancelled":
        return <XCircle className="h-4 w-4" />;
      default:
        return <AlertCircle className="h-4 w-4" />;
    }
  };

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("asc");
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 p-2 sm:p-4 lg:p-6">
      {/* Header */}
      <div className="flex flex-col xs:flex-row xs:justify-between xs:items-center gap-2 sm:gap-4">
        <div className="min-w-0 space-y-1">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-bold tracking-tight">Enquiries</h1>
              <PageInfoTooltip pageKey="enquiries" />
            </div>
            <p className="text-muted-foreground">
              Manage client enquiries and convert them to projects.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            onClick={handleDownloadTemplate}
            disabled={templateLoading}
            className="h-8 xs:h-10 text-xs xs:text-sm"
          >
            {templateLoading ? (
              <Loader2 className="h-3 w-3 xs:h-4 xs:w-4 animate-spin" />
            ) : (
              <Download className="h-3 w-3 xs:h-4 xs:w-4" />
            )}
            <span className="ml-1 hidden sm:inline">
              {templateLoading ? "Downloading…" : "Download Template"}
            </span>
          </Button>

          <input
            ref={bulkUploadInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={handleBulkUploadFile}
          />
          <Button
            variant="outline"
            onClick={handleBulkUploadClick}
            disabled={bulkUploadLoading}
            className="h-8 xs:h-10 text-xs xs:text-sm"
          >
            {bulkUploadLoading ? (
              <Loader2 className="h-3 w-3 xs:h-4 xs:w-4 animate-spin" />
            ) : (
              <Upload className="h-3 w-3 xs:h-4 xs:w-4" />
            )}
            <span className="ml-1 hidden sm:inline">
              {bulkUploadLoading ? "Uploading…" : "Bulk Upload"}
            </span>
          </Button>

          <Button
            onClick={handleCreateEnquiry}
            className="w-full xs:w-auto flex-shrink-0 h-8 xs:h-10 text-xs xs:text-sm"
          >
            <Plus className="h-3 w-3 xs:h-4 xs:w-4 mr-1 xs:mr-2" />
            <span className="hidden xs:inline">Add Enquiry</span>
            <span className="xs:hidden">Create</span>
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 xs:gap-3 sm:gap-4">
        <Card className="hover:shadow-sm transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 xs:pb-2 px-2 xs:px-4 pt-2 xs:pt-4">
            <CardTitle className="text-xs xs:text-sm font-medium truncate">
              Total
            </CardTitle>
            <FileText className="h-3 w-3 xs:h-4 xs:w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent className="px-2 xs:px-4 pb-2 xs:pb-4">
            <div className="text-lg xs:text-xl sm:text-2xl font-bold">
              {summary.total}
            </div>
          </CardContent>
        </Card>
        <Card className="hover:shadow-sm transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 xs:pb-2 px-2 xs:px-4 pt-2 xs:pt-4">
            <CardTitle className="text-xs xs:text-sm font-medium truncate">
              New
            </CardTitle>
            <AlertCircle className="h-3 w-3 xs:h-4 xs:w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent className="px-2 xs:px-4 pb-2 xs:pb-4">
            <div className="text-lg xs:text-xl sm:text-2xl font-bold">
              {summary.new}
            </div>
          </CardContent>
        </Card>
        <Card className="hover:shadow-sm transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 xs:pb-2 px-2 xs:px-4 pt-2 xs:pt-4">
            <CardTitle className="text-xs xs:text-sm font-medium truncate">
              Progress
            </CardTitle>
            <Clock className="h-3 w-3 xs:h-4 xs:w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent className="px-2 xs:px-4 pb-2 xs:pb-4">
            <div className="text-lg xs:text-xl sm:text-2xl font-bold">
              {summary.in_progress}
            </div>
          </CardContent>
        </Card>
        <Card className="hover:shadow-sm transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 xs:pb-2 px-2 xs:px-4 pt-2 xs:pt-4">
            <CardTitle className="text-xs xs:text-sm font-medium truncate">
              Converted
            </CardTitle>
            <CheckCircle className="h-3 w-3 xs:h-4 xs:w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent className="px-2 xs:px-4 pb-2 xs:pb-4">
            <div className="text-lg xs:text-xl sm:text-2xl font-bold">
              {summary.converted}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search + Filter — only shown when there are enquiries */}
      {hasAnyEnquiries && <Card>
        <CardContent className="pt-6">
          {/* Search row */}
          <div className="flex gap-3 items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search enquiries..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button
              variant="outline"
              onClick={() => setShowFilters(!showFilters)}
              className="gap-2"
            >
              <Filter className="h-4 w-4" />
              Filter
              {(() => {
                const count = [
                  statusFilter !== "all",
                  priorityFilter !== "all",
                  assignedToFilter !== "all",
                  !!dateFrom,
                  !!dateTo,
                ].filter(Boolean).length;
                return count > 0 ? (
                  <span className="ml-1 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[11px] font-medium text-white">
                    {count}
                  </span>
                ) : null;
              })()}
            </Button>
          </div>

          {/* Expandable filter panel */}
          {showFilters && (
            <div className="mt-4 pt-4 border-t">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Status</Label>
                  <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
                    <SelectTrigger className="bg-background border-border text-foreground">
                      <SelectValue placeholder="All Statuses" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      <SelectItem value="all" className="text-foreground hover:bg-accent">All Statuses</SelectItem>
                      <SelectItem value="new" className="text-foreground hover:bg-accent">New</SelectItem>
                      <SelectItem value="in_progress" className="text-foreground hover:bg-accent">In Progress</SelectItem>
                      <SelectItem value="quoted" className="text-foreground hover:bg-accent">Quoted</SelectItem>
                      <SelectItem value="converted" className="text-foreground hover:bg-accent">Converted</SelectItem>
                      <SelectItem value="cancelled" className="text-foreground hover:bg-accent">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Priority</Label>
                  <Select value={priorityFilter} onValueChange={(v) => { setPriorityFilter(v); setPage(1); }}>
                    <SelectTrigger className="bg-background border-border text-foreground">
                      <SelectValue placeholder="All Priorities" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      <SelectItem value="all" className="text-foreground hover:bg-accent">All Priorities</SelectItem>
                      <SelectItem value="low" className="text-foreground hover:bg-accent">Low</SelectItem>
                      <SelectItem value="medium" className="text-foreground hover:bg-accent">Medium</SelectItem>
                      <SelectItem value="high" className="text-foreground hover:bg-accent">High</SelectItem>
                      <SelectItem value="urgent" className="text-foreground hover:bg-accent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Assignee</Label>
                  <Select value={assignedToFilter} onValueChange={(v) => { setAssignedToFilter(v); setPage(1); }}>
                    <SelectTrigger className="bg-background border-border text-foreground">
                      <SelectValue placeholder="All Assignees" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      <SelectItem value="all" className="text-foreground hover:bg-accent">All Assignees</SelectItem>
                      <SelectItem value="unassigned" className="text-foreground hover:bg-accent">Unassigned</SelectItem>
                      {users.map((u: any) => (
                        <SelectItem key={u.id} value={u.id} className="text-foreground hover:bg-accent">
                          {u.firstName} {u.lastName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">From</Label>
                  <DatePicker
                    value={dateFrom ? new Date(dateFrom + "T12:00:00") : undefined}
                    onChange={(d) => { setDateFrom(d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : ""); setPage(1); }}
                    disabled={dateTo ? (d) => d > new Date(dateTo + "T23:59:59") : undefined}
                    buttonClassName="w-full h-10 text-sm"
                    fullWidth={true}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">To</Label>
                  <DatePicker
                    value={dateTo ? new Date(dateTo + "T12:00:00") : undefined}
                    onChange={(d) => { setDateTo(d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : ""); setPage(1); }}
                    disabled={dateFrom ? (d) => d < new Date(dateFrom + "T00:00:00") : undefined}
                    buttonClassName="w-full h-10 text-sm"
                    fullWidth={true}
                  />
                </div>
              </div>

              <div className="mt-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setStatusFilter("all");
                    setPriorityFilter("all");
                    setAssignedToFilter("all");
                    setDateFrom("");
                    setDateTo("");
                    setPage(1);
                  }}
                  className="gap-2"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear Filters
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>}

      {/* Enquiries Table */}
      <Card>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : enquiries.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold">No enquiries found</h3>
              <p className="text-muted-foreground">
                Get started by creating a new enquiry
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <ScrollableTable className="hidden lg:block">
                <Table className="min-w-[1050px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>
                        <Button
                          variant="ghost"
                          onClick={() => handleSort("enquiryNumber")}
                        >
                          Enquiry #
                          <ArrowUpDown className="ml-2 h-4 w-4" />
                        </Button>
                      </TableHead>
                      <TableHead>
                        <Button
                          variant="ghost"
                          onClick={() => handleSort("clientName")}
                        >
                          Client
                          <ArrowUpDown className="ml-2 h-4 w-4" />
                        </Button>
                      </TableHead>
                      <TableHead className="whitespace-nowrap">
                        Project Type
                      </TableHead>
                      <TableHead>
                        <Button
                          variant="ghost"
                          onClick={() => handleSort("priority")}
                        >
                          Priority
                          <ArrowUpDown className="ml-2 h-4 w-4" />
                        </Button>
                      </TableHead>
                      <TableHead>
                        <Button
                          variant="ghost"
                          onClick={() => handleSort("status")}
                        >
                          Status
                          <ArrowUpDown className="ml-2 h-4 w-4" />
                        </Button>
                      </TableHead>
                      <TableHead>Budget</TableHead>
                      <TableHead className="whitespace-nowrap">
                        Unit System
                      </TableHead>
                      <TableHead>
                        <Button
                          variant="ghost"
                          onClick={() => handleSort("createdAt")}
                        >
                          Created
                          <ArrowUpDown className="ml-2 h-4 w-4" />
                        </Button>
                      </TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {enquiries.map((enquiry) => (
                      <TableRow key={enquiry.id}>
                        <TableCell className="font-medium">
                          {enquiry.enquiryNumber}
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="font-medium">
                              {enquiry.clientName}
                            </div>
                            {enquiry.clientEmail && (
                              <div className="text-sm text-muted-foreground flex items-center">
                                <Mail className="mr-1 h-3 w-3" />
                                {enquiry.clientEmail}
                              </div>
                            )}
                            {enquiry.clientPhone && (
                              <div className="text-sm text-muted-foreground flex items-center">
                                <Phone className="mr-1 h-3 w-3" />
                                {enquiry.clientPhone}
                              </div>
                            )}
                            {enquiry.clientCompany && (
                              <div className="text-sm text-muted-foreground flex items-center">
                                <Building className="mr-1 h-3 w-3" />
                                {enquiry.clientCompany}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="capitalize">{enquiry.projectType}</TableCell>
                        <TableCell>
                          {enquiry.status === "converted" ? (
                            <Badge
                              className={
                                priorityColors[
                                  enquiry.priority as keyof typeof priorityColors
                                ]
                              }
                            >
                              {enquiry.priority}
                            </Badge>
                          ) : (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button
                                  type="button"
                                  className="cursor-pointer rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  aria-label="Change priority"
                                >
                                  <Badge
                                    className={`${priorityColors[enquiry.priority as keyof typeof priorityColors]} hover:opacity-80`}
                                  >
                                    <div className="flex items-center">
                                      <span>{enquiry.priority}</span>
                                      <ArrowUpDown className="ml-1 h-3 w-3 opacity-60" />
                                    </div>
                                  </Badge>
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="start">
                                {(["low", "medium", "high", "urgent"] as const)
                                  .filter((p) => p !== enquiry.priority)
                                  .map((p) => (
                                    <DropdownMenuItem
                                      key={p}
                                      onClick={() =>
                                        openPriorityChangeDialog(enquiry, p)
                                      }
                                    >
                                      <span className="capitalize">{p}</span>
                                    </DropdownMenuItem>
                                  ))}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </TableCell>
                        <TableCell>
                          {enquiry.status === "converted" ? (
                            <Badge
                              className={
                                statusColors[
                                  enquiry.status as keyof typeof statusColors
                                ]
                              }
                            >
                              <div className="flex items-center">
                                {getStatusIcon(enquiry.status)}
                                <span className="ml-1">
                                  {formatStatusText(enquiry.status)}
                                </span>
                              </div>
                            </Badge>
                          ) : (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button
                                  type="button"
                                  className="cursor-pointer rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  aria-label="Change status"
                                >
                                  <Badge
                                    className={`${statusColors[enquiry.status as keyof typeof statusColors]} hover:opacity-80`}
                                  >
                                    <div className="flex items-center">
                                      {getStatusIcon(enquiry.status)}
                                      <span className="ml-1">
                                        {formatStatusText(enquiry.status)}
                                      </span>
                                      <ArrowUpDown className="ml-1 h-3 w-3 opacity-60" />
                                    </div>
                                  </Badge>
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="start">
                                {(["new", "in_progress", "quoted", "cancelled"] as const)
                                  .filter((s) => s !== enquiry.status)
                                  .map((s) => (
                                    <DropdownMenuItem
                                      key={s}
                                      onClick={() =>
                                        openStatusChangeDialog(enquiry, s)
                                      }
                                    >
                                      {getStatusIcon(s)}
                                      <span className="ml-2">
                                        {formatStatusText(s)}
                                      </span>
                                    </DropdownMenuItem>
                                  ))}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </TableCell>
                        <TableCell>
                          {enquiry.budget ? (() => {
                            const curr = enquiry.currency || preferences?.currency || "INR"
                            const isIndia = ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase())
                            const hasTax = isIndia && curr === "INR" && (taxConfig?.taxRateDefault || 0) > 0
                            const taxAmt = hasTax ? Math.round(enquiry.budget * (taxConfig.taxRateDefault / 100) * 100) / 100 : 0
                            const display = hasTax ? enquiry.budget + taxAmt : enquiry.budget
                            return (
                              <div className="font-medium whitespace-nowrap">
                                {formatCurrencyFor(display, curr)}
                                {hasTax && (
                                  <span className="block text-[10px] text-muted-foreground font-normal">
                                    incl. {taxConfig?.taxType || "GST"}
                                  </span>
                                )}
                              </div>
                            )
                          })() : <span className="text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge variant="outline" className="text-xs">
                            {enquiry.unitSystem || "Imperial"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {formatDate(new Date(enquiry.createdAt))}
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                className="hover:bg-accent hover:text-accent-foreground h-10 w-10"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() =>
                                  router.push(`/enquiries/${enquiry.id}`)
                                }
                              >
                                <Eye className="mr-2 h-4 w-4" />
                                View Details
                              </DropdownMenuItem>
                              {!["converted", "cancelled"].includes(enquiry.status?.toLowerCase()) && (
                                <DropdownMenuItem
                                  onClick={() =>
                                    router.push(`/quotations/new?enquiryId=${enquiry.id}`)
                                  }
                                >
                                  <FileText className="mr-2 h-4 w-4" />
                                  Generate Quotation
                                </DropdownMenuItem>
                              )}
                              {enquiry.status?.toLowerCase() !== "converted" &&
                                enquiry.status?.toLowerCase() !==
                                  "cancelled" && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      router.push(
                                        `/enquiries/${enquiry.id}/edit`,
                                      )
                                    }
                                  >
                                    <Edit className="mr-2 h-4 w-4" />
                                    Edit Enquiry
                                  </DropdownMenuItem>
                                )}
                              {enquiry.status?.toLowerCase() !== "converted" &&
                                enquiry.status?.toLowerCase() !==
                                  "cancelled" && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      handleConvertToProject(enquiry.id)
                                    }
                                  >
                                    <ArrowRight className="mr-2 h-4 w-4" />
                                    Convert to Project
                                  </DropdownMenuItem>
                                )}
                              {enquiry.status !== "converted" && (
                                <DropdownMenuItem
                                  className="text-red-600"
                                  onClick={() => {
                                    setEnquiryToDelete(enquiry.id);
                                    setDeleteDialogOpen(true);
                                  }}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete Enquiry
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollableTable>

              {/* Mobile Card View */}
              <div className="lg:hidden w-full space-y-4">
                {enquiries.map((enquiry) => (
                  <Card key={enquiry.id} className="p-4 mt-3">
                    <div className="space-y-3">
                      {/* Header */}
                      <div className="flex items-start justify-between">
                        <div className="min-w-0 flex-1">
                          <h3 className="font-semibold text-lg truncate">
                            {enquiry.enquiryNumber}
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            {enquiry.clientName}
                          </p>
                        </div>
                        <div className="flex items-center space-x-2 ml-2">
                          <Badge
                            className={
                              statusColors[
                                enquiry.status as keyof typeof statusColors
                              ]
                            }
                          >
                            <div className="flex items-center">
                              {getStatusIcon(enquiry.status)}
                              <span className="ml-1 text-xs">
                                {enquiry.status}
                              </span>
                            </div>
                          </Badge>
                        </div>
                      </div>

                      {/* Client Details */}
                      <div className="space-y-2">
                        {enquiry.clientEmail && (
                          <div className="flex items-center text-sm text-muted-foreground">
                            <Mail className="mr-2 h-4 w-4 flex-shrink-0" />
                            <span className="truncate">
                              {enquiry.clientEmail}
                            </span>
                          </div>
                        )}
                        {enquiry.clientPhone && (
                          <div className="flex items-center text-sm text-muted-foreground">
                            <Phone className="mr-2 h-4 w-4 flex-shrink-0" />
                            <span>{enquiry.clientPhone}</span>
                          </div>
                        )}
                        {enquiry.clientCompany && (
                          <div className="flex items-center text-sm text-muted-foreground">
                            <Building className="mr-2 h-4 w-4 flex-shrink-0" />
                            <span className="truncate">
                              {enquiry.clientCompany}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Project Info */}
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-muted-foreground">Type:</span>
                          <p className="font-medium">{enquiry.projectType}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">
                            Priority:
                          </span>
                          <div className="mt-1">
                            <Badge
                              className={
                                priorityColors[
                                  enquiry.priority as keyof typeof priorityColors
                                ]
                              }
                              variant="outline"
                            >
                              {enquiry.priority}
                            </Badge>
                          </div>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Budget:</span>
                          <div>
                            {enquiry.budget ? (() => {
                              const curr = enquiry.currency || preferences?.currency || "INR"
                              const isIndia = ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase())
                              const hasTax = isIndia && curr === "INR" && (taxConfig?.taxRateDefault || 0) > 0
                              const taxAmt = hasTax ? Math.round(enquiry.budget * (taxConfig.taxRateDefault / 100) * 100) / 100 : 0
                              const display = hasTax ? enquiry.budget + taxAmt : enquiry.budget
                              return (
                                <>
                                  <p className="font-medium">{formatCurrencyFor(display, curr)}</p>
                                  {hasTax && (
                                    <span className="text-[10px] text-muted-foreground">incl. {taxConfig?.taxType || "GST"}</span>
                                  )}
                                </>
                              )
                            })() : <p className="font-medium text-muted-foreground">Not specified</p>}
                          </div>
                        </div>
                        <div>
                          <span className="text-muted-foreground">
                            Created:
                          </span>
                          <p className="font-medium">
                            {formatDate(enquiry.createdAt)}
                          </p>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center flex-wrap justify-between pt-2 border-t">
                        <div className="flex items-center space-x-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              router.push(`/enquiries/${enquiry.id}`)
                            }
                            className="flex-1"
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            View
                          </Button>
                          {enquiry.status !== "converted" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                router.push(`/enquiries/${enquiry.id}/edit`)
                              }
                              className="flex-1"
                            >
                              <Edit className="h-4 w-4 mr-1" />
                              Edit
                            </Button>
                          )}
                        </div>
                        <div className="flex items-center space-x-1">
                          {!["converted", "cancelled"].includes(enquiry.status?.toLowerCase()) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Generate Quotation"
                              onClick={() =>
                                router.push(`/quotations/new?enquiryId=${enquiry.id}`)
                              }
                            >
                              <FileText className="h-4 w-4" />
                            </Button>
                          )}
                          {enquiry.status !== "converted" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleConvertToProject(enquiry.id)}
                            >
                              <ArrowRight className="h-4 w-4" />
                            </Button>
                          )}
                          {enquiry.status !== "converted" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEnquiryToDelete(enquiry.id);
                                setDeleteDialogOpen(true);
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalCount > 0 && (
        <PaginationControls
          currentPage={page}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={totalCount}
          onPageChange={(p) => setPage(p)}
          onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
        />
      )}

      {/* Status Change Confirmation Dialog */}
      <Dialog
        open={statusChangeDialog.open}
        onOpenChange={(open) => {
          if (!open) closeStatusChangeDialog();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Enquiry Status</DialogTitle>
            <DialogDescription>
              {statusChangeDialog.enquiry && (
                <>
                  Change status of{" "}
                  <span className="font-medium">
                    {statusChangeDialog.enquiry.enquiryNumber}
                  </span>{" "}
                  from{" "}
                  <span className="font-medium">
                    {formatStatusText(statusChangeDialog.enquiry.status)}
                  </span>{" "}
                  to{" "}
                  <span className="font-medium">
                    {formatStatusText(statusChangeDialog.newStatus)}
                  </span>
                  ?
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="status-change-note">Note (optional)</Label>
            <Textarea
              id="status-change-note"
              placeholder="Add a note about this status change..."
              value={statusChangeNote}
              onChange={(e) => setStatusChangeNote(e.target.value)}
              rows={3}
              maxLength={1000}
            />
          </div>
          <div className="flex justify-end space-x-2">
            <Button
              variant="outline"
              onClick={closeStatusChangeDialog}
              disabled={statusChangeSubmitting}
            >
              Cancel
            </Button>
            <Button
              onClick={confirmStatusChange}
              disabled={statusChangeSubmitting}
            >
              {statusChangeSubmitting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Confirm
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Priority Change Confirmation Dialog */}
      <Dialog
        open={priorityChangeDialog.open}
        onOpenChange={(open) => {
          if (!open) closePriorityChangeDialog();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Enquiry Priority</DialogTitle>
            <DialogDescription>
              {priorityChangeDialog.enquiry && (
                <>
                  Change priority of{" "}
                  <span className="font-medium">
                    {priorityChangeDialog.enquiry.enquiryNumber}
                  </span>{" "}
                  from{" "}
                  <span className="font-medium capitalize">
                    {priorityChangeDialog.enquiry.priority}
                  </span>{" "}
                  to{" "}
                  <span className="font-medium capitalize">
                    {priorityChangeDialog.newPriority}
                  </span>
                  ?
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="priority-change-note">Note (optional)</Label>
            <Textarea
              id="priority-change-note"
              placeholder="Add a note about this priority change..."
              value={priorityChangeNote}
              onChange={(e) => setPriorityChangeNote(e.target.value)}
              rows={3}
              maxLength={1000}
            />
          </div>
          <div className="flex justify-end space-x-2">
            <Button
              variant="outline"
              onClick={closePriorityChangeDialog}
              disabled={priorityChangeSubmitting}
            >
              Cancel
            </Button>
            <Button
              onClick={confirmPriorityChange}
              disabled={priorityChangeSubmitting}
            >
              {priorityChangeSubmitting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Confirm
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={deleteDialogOpen}
        onClose={() => { setDeleteDialogOpen(false); setEnquiryToDelete(null); }}
        onConfirm={() => {
          if (enquiryToDelete) {
            handleDelete(enquiryToDelete);
            setDeleteDialogOpen(false);
            setEnquiryToDelete(null);
          }
        }}
        title="Delete Enquiry"
        description="Are you sure you want to delete this enquiry? This action cannot be undone."
        confirmLabel="Delete"
      />

      {/* Upgrade Modal */}
      <UpgradeModal
        isOpen={showUpgradeModalState}
        onClose={() => setShowUpgradeModalState(false)}
        featureName="Enquiries"
        currentCount={getCurrentCount(FeatureModule.ENQUIRIES)}
        limit={getLimit(FeatureModule.ENQUIRIES)}
        onUpgrade={() => {
          setShowUpgradeModalState(false);
          showUpgradeModal("Enquiries");
        }}
      />

      {/* Bulk Upload Error Dialog */}
      <Dialog open={bulkErrorDialog} onOpenChange={setBulkErrorDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col bg-white dark:bg-card">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600 dark:text-red-400">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              Bulk Upload Failed — {bulkErrors.length} Error{bulkErrors.length !== 1 ? "s" : ""} Found
            </DialogTitle>
            <DialogDescription className="text-sm text-gray-600 dark:text-muted-foreground">
              {bulkErrorSummary}. Fix the issues listed below in your Excel file and re-upload.
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto border rounded-lg divide-y dark:border-border dark:divide-border">
            {Array.from(
              bulkErrors.reduce((map, e) => {
                if (!map.has(e.row)) map.set(e.row, []);
                map.get(e.row)!.push(e.message);
                return map;
              }, new Map<number, string[]>())
            )
              .sort(([a], [b]) => a - b)
              .map(([row, messages]) => (
                <div key={row} className="px-4 py-3">
                  <p className="text-xs font-bold text-red-600 dark:text-red-400 mb-1">Row {row}</p>
                  <ul className="space-y-0.5">
                    {messages.map((msg, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-gray-700 dark:text-foreground">
                        <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-red-400 shrink-0 mt-1.5" />
                        {msg}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
          <div className="flex items-start gap-2 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 px-4 py-3 text-sm text-red-700 dark:text-red-400">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            Please download the error report, read each issue carefully, fix your Excel file, then re-upload.
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setBulkErrorDialog(false)} className="w-full sm:w-auto">
              Close
            </Button>
            <Button onClick={handleDownloadBulkErrors} className="w-full sm:w-auto gap-2 bg-red-600 hover:bg-red-700 text-white">
              <Download className="h-4 w-4" />
              Download Error Report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        feature={FeatureModule.ENQUIRIES}
        action="create a new enquiry"
      />

    </div>
  );
}
