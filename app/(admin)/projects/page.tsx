"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollableTable } from "@/components/ui/scrollable-table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageInfoTooltip } from "@/components/page-info-tooltip";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  Plus,
  Search,
  Filter,
  MoreHorizontal,
  Eye,
  Edit,
  Trash2,
  Loader2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  MapPin,
  Navigation,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Download,
  Upload,
  X,
} from "lucide-react";
import { useDebounce } from "@/hooks/use-debounce";
import { PlacesAutocomplete } from "@/components/ui/places-autocomplete";
import { GoogleMapPicker } from "@/components/ui/google-map-picker";
import { useRouter, useSearchParams } from "next/navigation";
import {
  projectService,
  type Project,
  type TeamMember,
  type WorkflowStageAssignment,
} from "@/lib/services/project.service";
import {
  updateProjectSchema,
  editProjectFormSchema,
  type UpdateProjectInput,
  type EditProjectFormInput,
} from "@/lib/validations/project.validation";
import { useAuth } from "@/contexts/AuthContext";
import { useFormatting } from "@/lib/hooks/use-formatting";
import api from "@/lib/axios";
import { useFeatureLimits } from "@/hooks/use-feature-limits";
import { FeatureModule } from "@/lib/enums/feature-module";
import { UpgradeModal } from "@/components/upgrade-modal";
import PhoneInput from "@/components/common/PhoneInput";
import { detectCountryFromPhone } from "@/lib/utils/phone-validation";
import { clientService } from "@/lib/services/client.service";
import { AddClientDialog } from "@/components/clients/AddClientDialog";
import { AddUserModal } from "@/components/common/AddUserModal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSubscription } from "@/hooks/use-subscription";
import { PlanWarningDialog } from "@/components/plan-warning-dialog";
import { isSubscriptionActive } from "@/lib/utils/subscription-utils";
import { usePreferences } from "@/lib/contexts/preferences-context";
import { CURRENCIES } from "@/lib/constants/preferences";
import { DatePicker } from "@/components/ui/date-picker";

export default function ProjectsPage() {
  const router = useRouter();
  const urlSearchParams = useSearchParams();
  const { user } = useAuth();
  const defaultPhoneCountry = user?.phone ? (detectCountryFromPhone(user.phone) ?? undefined) : undefined;
  const {
    formatCurrency,
    formatCurrencyShort,
    formatCurrencyShortFor,
    formatDate,
  } = useFormatting();
  const { preferences } = usePreferences();
  const [taxConfig, setTaxConfig] = useState<any>(null);
  const rawDefaultUnit = preferences?.unitSystem || "Imperial";
  const defaultUnit = ["Imperial", "SI"].includes(rawDefaultUnit)
    ? rawDefaultUnit
    : "Imperial";
  const [searchTerm, setSearchTerm] = useState(
    () => urlSearchParams?.get("search") ?? "",
  );
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deletingProject, setDeletingProject] = useState<Project | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isEditFormLoading, setIsEditFormLoading] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [tableLoading, setTableLoading] = useState(false);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    totalCount: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  });

  const [stats, setStats] = useState({
    totalBudget: 0,
    budgetByCurrency: [] as Array<{ currency: string; amount: number }>,
    statusCounts: {} as Record<string, number>,
  });

  console.log(defaultUnit, "--defaultUnit");
  const [currentPage, setCurrentPage] = useState(1);
  const isInitialLoadRef = useRef(true);
  const filterChangeRef = useRef(false);
  const debouncedSearchTerm = useDebounce(searchTerm, 500);
  const [deleting, setDeleting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Inline priority change — small dialog with optional note.
  const [priorityChangeDialog, setPriorityChangeDialog] = useState<{
    open: boolean;
    project: Project | null;
    newPriority: string;
  }>({ open: false, project: null, newPriority: "" });
  const [priorityChangeNote, setPriorityChangeNote] = useState("");
  const [priorityChangeSubmitting, setPriorityChangeSubmitting] =
    useState(false);
  const [availableManagers, setAvailableManagers] = useState<TeamMember[]>([]);
  const [loadingManagers, setLoadingManagers] = useState(false);
  const [isAddManagerOpen, setIsAddManagerOpen] = useState(false);
  const [clients, setClients] = useState<
    Array<{ id: string; name: string; email?: string; phone?: string }>
  >([]);
  const [loadingClients, setLoadingClients] = useState(true);
  const [isAddClientOpen, setIsAddClientOpen] = useState(false);

  // Feature limits
  // Feature limits
  const {
    canCreate,
    getCurrentCount,
    getLimit,
    showUpgradeModal,
    loading: limitsLoading,
  } = useFeatureLimits();
  const [showUpgradeModalState, setShowUpgradeModalState] = useState(false);
  const { subscription } = useSubscription();
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false);

  // Bulk upload state
  const [bulkUploadLoading, setBulkUploadLoading] = useState(false);
  const [templateLoading, setTemplateLoading] = useState(false);
  const bulkUploadInputRef = useRef<HTMLInputElement>(null);
  const [bulkErrorDialog, setBulkErrorDialog] = useState(false);
  const [bulkErrors, setBulkErrors] = useState<
    Array<{ row: number; message: string }>
  >([]);
  const [bulkErrorSummary, setBulkErrorSummary] = useState("");

  const handleDownloadTemplate = async () => {
    try {
      setTemplateLoading(true);
      const res = await fetch("/api/projects/template", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to download template");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "projects_template.xlsx";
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

      const res = await fetch("/api/projects/bulk-upload", {
        method: "POST",
        credentials: "include",
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error || "Bulk upload failed";
        const errors = data.errors as
          | Array<{ row: number; message: string }>
          | undefined;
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
      toast.success(
        data.message || `Bulk upload complete: ${created} created.`,
      );
      fetchProjects(1);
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
    lines.push("  BULK UPLOAD ERROR REPORT — PROJECTS");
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

    for (const [row, messages] of Array.from(byRow.entries()).sort(
      (a, b) => a[0] - b[0],
    )) {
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

    const blob = new Blob([lines.join("\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bulk_upload_errors_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Location picker states
  const [isLocationLoading, setIsLocationLoading] = useState(false);

  // Filter states
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // Sorting states
  const [sortField, setSortField] = useState<keyof Project | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  // Date validation state
  const [dateValidationError, setDateValidationError] = useState("");

  // Form validation states
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isFormValid, setIsFormValid] = useState(false);

  // Duration calculation state for edit form
  const [calculatedDuration, setCalculatedDuration] = useState<number | null>(
    null,
  );

  // Work session state
  const [hasWorkSessions, setHasWorkSessions] = useState(false);
  const [workSessionCount, setWorkSessionCount] = useState(0);

  // Track which discount field was last modified (for calculation precedence)
  const [lastModifiedDiscountField, setLastModifiedDiscountField] = useState<
    "percentage" | "value" | null
  >(null);

  // Helper function to limit decimal places to 3 digits
  const limitDecimalPlaces = (
    value: string,
    maxDecimals: number = 3,
  ): string => {
    if (!value || value === "") return value;
    const parts = value.split(".");
    if (parts.length === 2 && parts[1].length > maxDecimals) {
      return parts[0] + "." + parts[1].substring(0, maxDecimals);
    }
    return value;
  };

  // Edit form state
  const [editForm, setEditForm] = useState({
    name: "",
    description: "",
    projectType: "",
    hvacType: "Duct" as string,
    priority: "medium" as "low" | "medium" | "high",
    status: "pending" as "pending" | "in_progress" | "completed",
    clientName: "",
    clientId: null as string | null,
    clientEmail: "",
    clientPhone: "",
    locationAddress: "",
    locationCity: "",
    locationState: "",
    locationZip: "",
    landmark: "",
    latitude: undefined as number | undefined,
    longitude: undefined as number | undefined,
    locationRadius: 100,
    budget: "",
    startDate: "",
    endDate: "",
    estimatedDuration: "",
    projectManagerId: "",
    requiresPermit: false,
    hasExistingSystem: false,
    notes: "",
    discountType: null as number | null,
    discountValue: null as number | null,
    subtotal: null as number | null,
    total: null as number | null,
    unitSystem: defaultUnit as string,
    currency: "" as string,
  });

  // Track original project status for location restrictions
  const [originalProjectStatus, setOriginalProjectStatus] = useState<
    "pending" | "in_progress" | "completed"
  >("pending");

  // Track project progress for field restrictions
  const [projectProgress, setProjectProgress] = useState<number>(0);

  // Helper to determine if fields should be restricted based on progress
  const isProgressRestricted = projectProgress > 0;

  // Calculate duration function for edit form
  const calculateDuration = (
    startDate: string,
    endDate: string,
  ): number | null => {
    if (!startDate || !endDate) return null;

    const start = new Date(startDate);
    const end = new Date(endDate);

    // Check if dates are valid
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return null;

    // Calculate difference in days and add 1 to include both start and end days
    const timeDiff = end.getTime() - start.getTime();
    const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1;

    return daysDiff >= 1 ? daysDiff : null;
  };

  const validateForm = (
    formData: typeof editForm,
  ): { isValid: boolean; errors: Record<string, string> } => {
    try {
      // Convert numeric fields to strings for validation (schema expects strings)
      const formDataForValidation: any = {
        ...formData,
        discountValue:
          formData.discountValue !== null &&
          formData.discountValue !== undefined
            ? String(formData.discountValue)
            : "",
        subtotal:
          formData.subtotal !== null && formData.subtotal !== undefined
            ? String(formData.subtotal)
            : "",
        total:
          formData.total !== null && formData.total !== undefined
            ? String(formData.total)
            : "",
        discountType:
          formData.discountType !== null &&
          formData.discountType !== undefined &&
          formData.discountType > 0
            ? "percentage"
            : null,
      };
      editProjectFormSchema.parse(formDataForValidation);
      return { isValid: true, errors: {} };
    } catch (error: any) {
      const errors: Record<string, string> = {};
      if (error.errors) {
        error.errors.forEach((err: any) => {
          if (err.path && err.path.length > 0) {
            errors[err.path[0]] = err.message;
          }
        });
      }
      return { isValid: false, errors };
    }
  };

  // Fetch projects function with API-side pagination
  const fetchProjects = useCallback(
    async (page: number = 1, isFilterChange: boolean = false) => {
      try {
        // Use table loading for filtering/pagination, full loading only for initial load
        if (isInitialLoadRef.current) {
          setLoading(true);
          setTableLoading(false);
        } else {
          setTableLoading(true);
          setLoading(false);
        }

        const params: any = {
          page,
          limit: 10,
        };

        if (debouncedSearchTerm) {
          params.search = debouncedSearchTerm;
        }

        if (statusFilter !== "all") {
          params.status = statusFilter;
        }

        if (priorityFilter !== "all") {
          params.priority = priorityFilter;
        }

        if (dateFrom) {
          params.dateFrom = dateFrom;
        }

        if (dateTo) {
          params.dateTo = dateTo;
        }

        const response: any = await projectService.getProjects(params);

        if (response.success) {
          const data = response.data.data;
          setProjects(data.projects || []);
          if (data.pagination) {
            setPagination(data.pagination);
          }
          if (data.stats) {
            setStats(data.stats);
          }
          // Reset to page 1 when filters change
          if (isFilterChange) {
            setCurrentPage(1);
          }
        } else {
          toast.error(
            response.message || response.error || "Failed to fetch projects",
          );
        }
      } catch (error) {
        console.error("Error fetching projects:", error);
        toast.error("Failed to fetch projects");
      } finally {
        setLoading(false);
        setTableLoading(false);
        isInitialLoadRef.current = false;
      }
    },
    [debouncedSearchTerm, statusFilter, priorityFilter, dateFrom, dateTo],
  );

  // Initial load
  useEffect(() => {
    fetchProjects(1);
    api
      .get("/api/company/tax-config", { suppressErrorToast: true } as any)
      .then((r) => {
        if (r.data.success) setTaxConfig(r.data.data);
      })
      .catch(() => {});
  }, [fetchProjects]);

  // Handle filter changes - reset to page 1
  useEffect(() => {
    if (!isInitialLoadRef.current) {
      filterChangeRef.current = true;
      setCurrentPage(1);
      fetchProjects(1, true);
    }
  }, [
    statusFilter,
    priorityFilter,
    debouncedSearchTerm,
    dateFrom,
    dateTo,
    fetchProjects,
  ]);

  // Handle pagination changes
  useEffect(() => {
    if (
      !isInitialLoadRef.current &&
      !filterChangeRef.current &&
      currentPage > 0
    ) {
      fetchProjects(currentPage, false);
    }
  }, [currentPage, fetchProjects]);

  // Calculate duration when edit form start or end date changes
  useEffect(() => {
    if (editForm.startDate && editForm.endDate) {
      const duration = calculateDuration(editForm.startDate, editForm.endDate);
      setCalculatedDuration(duration);

      // Update the form's estimatedDuration field
      if (duration !== null) {
        setEditForm((prev) => ({
          ...prev,
          estimatedDuration: duration.toString(),
        }));
      }
    } else {
      setCalculatedDuration(null);
    }
  }, [editForm.startDate, editForm.endDate]);

  const fetchAvailableManagers = async () => {
    try {
      setLoadingManagers(true);
      const response: any = await projectService.getAvailableManagers();
      if (response.success && response.data) {
        setAvailableManagers(response.data.data);
      }
    } catch (error) {
      console.error("Error fetching managers:", error);
    } finally {
      setLoadingManagers(false);
    }
  };

  // Check if project has work sessions
  const checkWorkSessions = async (projectId: string) => {
    try {
      const response = await api.get(
        `/api/projects/${projectId}/work-sessions`,
      );
      if (response.data.success) {
        setHasWorkSessions(response.data.data.hasWorkSessions);
        setWorkSessionCount(response.data.data.workSessionCount);
      }
    } catch (error) {
      console.error("Error checking work sessions:", error);
      setHasWorkSessions(false);
      setWorkSessionCount(0);
    }
  };

  // No need for search effect since we're doing frontend filtering

  const getStatusColor = (status: string | null | undefined): string => {
    switch (status) {
      case "Completed":
      case "completed":
        return "bg-green-100 text-green-800";
      case "In Progress":
      case "in_progress":
        return "bg-blue-100 text-blue-800";
      case "Pending":
      case "pending":
        return "bg-yellow-100 text-yellow-800";
      case "On Hold":
      case "on_hold":
        return "bg-yellow-100 text-yellow-800";
      case "Cancelled":
      case "cancelled":
        return "bg-red-100 text-red-800";
      case "Draft":
      case "draft":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getPriorityColor = (priority: string): string => {
    switch (priority?.toLowerCase()) {
      case "low":
        return "bg-green-100 text-green-800";
      case "medium":
        return "bg-yellow-100 text-yellow-800";
      case "high":
        return "bg-orange-100 text-orange-800";
      case "critical":
      case "urgent":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  // Frontend filtering and sorting
  // Client-side sorting only (filtering is done on API side)
  const filteredAndSortedProjects = React.useMemo(() => {
    // Sorting
    if (sortField) {
      const sorted = [...projects];
      sorted.sort((a, b) => {
        let aValue: any = a[sortField];
        let bValue: any = b[sortField];

        // Handle nested objects (like projectManager)
        if (sortField === "projectManager") {
          aValue = a.projectManager
            ? `${a.projectManager.firstName} ${a.projectManager.lastName}`
            : "";
          bValue = b.projectManager
            ? `${b.projectManager.firstName} ${b.projectManager.lastName}`
            : "";
        }

        // Handle dates
        if (
          sortField === "startDate" ||
          sortField === "endDate" ||
          sortField === "createdAt"
        ) {
          aValue = aValue ? new Date(aValue).getTime() : 0;
          bValue = bValue ? new Date(bValue).getTime() : 0;
        }

        // Handle numbers
        if (sortField === "budget") {
          aValue = aValue || 0;
          bValue = bValue || 0;
        }

        // Convert to strings for comparison
        if (typeof aValue === "string") aValue = aValue.toLowerCase();
        if (typeof bValue === "string") bValue = bValue.toLowerCase();

        if (aValue < bValue) return sortDirection === "asc" ? -1 : 1;
        if (aValue > bValue) return sortDirection === "asc" ? 1 : -1;
        return 0;
      });
      return sorted;
    }

    return projects;
  }, [projects, sortField, sortDirection]);

  // Load available clients
  React.useEffect(() => {
    const loadClients = async () => {
      try {
        setLoadingClients(true);
        const response = await clientService.getAllLite(100);
        if (response.success && response.data) {
          // API returns { success: true, data: [...] }
          const clientsArray = Array.isArray(response.data)
            ? response.data
            : Array.isArray((response.data as any)?.data)
              ? (response.data as any).data
              : [];
          setClients(clientsArray);
        }
      } catch (error) {
        console.error("Error loading clients:", error);
      } finally {
        setLoadingClients(false);
      }
    };

    loadClients();
  }, []);

  const handleSort = (field: keyof Project) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const handleViewDetails = (project: Project) => {
    router.push(`/projects/${project.id}`);
  };

  const handleCreateProject = async () => {
    // Check for subscription expiry first - use utility function for proper Free Trial handling
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true);
      return;
    }

    if (!(await canCreate(FeatureModule.PROJECTS))) {
      setShowUpgradeModalState(true);
      return;
    }

    router.push("/projects/new");
  };

  const handleEditProject = async (project: Project) => {
    setEditingProject(project);
    setIsEditFormLoading(true);
    setFormErrors({}); // Clear any previous form validation errors immediately

    // Set original status for location restrictions
    const originalStatus = (() => {
      const status = project.status?.toLowerCase();
      if (status === "planning" || status === "pending") return "pending";
      if (status === "in progress" || status === "in_progress")
        return "in_progress";
      if (status === "completed") return "completed";
      return "pending"; // default fallback
    })();
    setOriginalProjectStatus(originalStatus);

    // Populate form with project data
    const populatedForm = {
      name: project.name,
      description: project.description || "",
      projectType: project.projectType || "",
      hvacType: (project as any).hvacType || "Duct",
      priority: project.priority,
      status: originalStatus as "pending" | "in_progress" | "completed",
      clientName: project.clientName,
      clientId: (project as any).clientId || null,
      clientEmail: project.clientEmail || "",
      clientPhone: project.clientPhone || "",
      locationAddress: project.locationAddress || "",
      locationCity: project.locationCity || "",
      locationState: project.locationState || "",
      locationZip: project.locationZip || "",
      landmark: (project as any).landmark || "",
      latitude:
        project.latitude !== null && project.latitude !== undefined
          ? Number(project.latitude)
          : undefined,
      longitude:
        project.longitude !== null && project.longitude !== undefined
          ? Number(project.longitude)
          : undefined,
      locationRadius: project.locationRadius || 100,
      budget: project.budget?.toString() || "",
      startDate: project.startDate
        ? new Date(project.startDate).toISOString().split("T")[0]
        : "",
      endDate: project.endDate
        ? new Date(project.endDate).toISOString().split("T")[0]
        : "",
      estimatedDuration: project.estimatedDuration?.toString() || "",
      projectManagerId: project.projectManagerId || "",
      requiresPermit: project.requiresPermit,
      hasExistingSystem: project.hasExistingSystem,
      notes: project.notes || "",
      discountType:
        (project as any).discountType === "percentage" &&
        (project as any).discountValue &&
        project.budget
          ? ((project as any).discountValue / Number(project.budget)) * 100
          : null,
      discountValue: (project as any).discountValue
        ? Number((project as any).discountValue)
        : null,
      subtotal: (project as any).subtotal
        ? Number((project as any).subtotal)
        : project.budget
          ? Number(project.budget)
          : null,
      total: (project as any).total
        ? Number((project as any).total)
        : project.budget
          ? Number(project.budget)
          : null,
      unitSystem: (project as any).unitSystem || defaultUnit,
      currency:
        (project as any).currency || (preferences as any)?.currency || "USD",
    };

    setEditForm(populatedForm);

    // Determine which field was last modified based on existing values
    if (
      (project as any).discountType === "percentage" &&
      (project as any).discountValue
    ) {
      // If both exist, assume percentage was last modified (default behavior)
      setLastModifiedDiscountField("percentage");
    } else if (
      (project as any).discountValue &&
      !(project as any).discountType
    ) {
      // If only discount value exists, it was last modified
      setLastModifiedDiscountField("value");
    } else {
      setLastModifiedDiscountField(null);
    }

    try {
      // Fetch available managers, check work sessions, and get project progress in parallel
      const [_, __, progressResponse] = await Promise.all([
        fetchAvailableManagers(),
        checkWorkSessions(project.id),
        api
          .get(`/api/workflow/progress/${project.id}`)
          .catch(() => ({ data: { success: true, data: { progress: 0 } } })),
      ]);

      // Set project progress
      const progress = progressResponse?.data?.success
        ? progressResponse.data.data?.progress || 0
        : 0;
      setProjectProgress(progress);

      setDateValidationError(""); // Clear any previous date validation errors
      setCalculatedDuration(null); // Reset calculated duration

      // Now validate the populated form
      const validation = validateForm(populatedForm);
      setIsFormValid(validation.isValid);
      if (!validation.isValid) {
        setFormErrors(validation.errors);
      }

      setIsEditDialogOpen(true);
    } catch (error) {
      console.error("Error loading project data:", error);
      toast.error("Failed to load project data");
    } finally {
      setIsEditFormLoading(false);
    }
  };

  const handleDeleteProject = (project: Project) => {
    setDeletingProject(project);
    setIsDeleteDialogOpen(true);
  };

  // ─── Inline priority change ─────────────────────────────────────────
  const openPriorityChangeDialog = (project: Project, newPriority: string) => {
    if ((project.priority || "").toLowerCase() === newPriority.toLowerCase())
      return;
    setPriorityChangeDialog({ open: true, project, newPriority });
    setPriorityChangeNote("");
  };

  const closePriorityChangeDialog = () => {
    setPriorityChangeDialog({ open: false, project: null, newPriority: "" });
    setPriorityChangeNote("");
  };

  const confirmPriorityChange = async () => {
    const { project, newPriority } = priorityChangeDialog;
    if (!project || !newPriority) return;
    try {
      setPriorityChangeSubmitting(true);
      const response = await api.post(`/api/projects/${project.id}/priority`, {
        priority: newPriority,
        note: priorityChangeNote.trim() || undefined,
      });
      if (response.data?.success) {
        toast.success("Priority updated");
        // Optimistic local update so the badge re-colours immediately.
        setProjects((prev) =>
          prev.map((p) =>
            p.id === project.id
              ? { ...p, priority: newPriority as Project["priority"] }
              : p,
          ),
        );
        closePriorityChangeDialog();
      } else {
        toast.error(response.data?.error || "Failed to update priority");
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.error || "Failed to update priority");
    } finally {
      setPriorityChangeSubmitting(false);
    }
  };

  // -----------------old code-----------------
  // const handleSaveEdit = async () => {
  //   if (!editingProject) return

  //   // Frontend validation
  //   if (!editForm.name.trim()) {
  //     toast.error("Validation Error - Project name is required")
  //     return
  //   }

  //   if (!editForm.projectType) {
  //     toast.error("Validation Error - Project type is required")
  //     return
  //   }

  //   if (!editForm.clientName.trim()) {
  //     toast.error("Validation Error - Client name is required")
  //     return
  //   }

  //   // Address validation
  //   if (!editForm.locationAddress?.trim()) {
  //     toast.error("Validation Error - Street address is required")
  //     return
  //   }

  //   if (!editForm.locationCity?.trim()) {
  //     toast.error("Validation Error - City is required")
  //     return
  //   }

  //   // ZIP code format validation (only if provided)
  //   if (editForm.locationZip && editForm.locationZip.trim() && !/^\d{5}(-\d{4})?$|^\d{6}$/.test(editForm.locationZip)) {
  //     toast.error("Validation Error - ZIP code must be in format 12345, 12345-6789, or 123456")
  //     return
  //   }

  //   // Date validation
  //   if (editForm.startDate && editForm.endDate && new Date(editForm.startDate) > new Date(editForm.endDate)) {
  //     toast.error("Validation Error - End date cannot be earlier than start date")
  //     return
  //   }

  //   // Budget validation
  //   if (editForm.budget && (isNaN(Number(editForm.budget)) || Number(editForm.budget) < 0)) {
  //     toast.error("Validation Error - Budget must be a valid positive number")
  //     return
  //   }

  //   // Duration validation
  //   if (editForm.estimatedDuration && (isNaN(Number(editForm.estimatedDuration)) || Number(editForm.estimatedDuration) < 1)) {
  //     toast.error("Validation Error - Estimated duration must be at least 1 day")
  //     return
  //   }

  //   // Email validation
  //   if (editForm.clientEmail && editForm.clientEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editForm.clientEmail)) {
  //     toast.error("Validation Error - Please enter a valid email address")
  //     return
  //   }

  //   // Phone validation
  //   if (editForm.clientPhone && editForm.clientPhone.trim()) {
  //     const digitsOnly = editForm.clientPhone.replace(/\D/g, "")
  //     if (digitsOnly.length < 7 || digitsOnly.length > 15) {
  //       toast.error("Validation Error - Please enter a valid phone number (7-15 digits)")
  //       return
  //     }
  //   }

  //   try {
  //     setIsSubmitting(true)

  //     // First validate the form using our edit form schema
  //     const formValidation = validateForm(editForm)
  //     if (!formValidation.isValid) {
  //       setFormErrors(formValidation.errors)
  //       setIsSubmitting(false)
  //       toast.error("Please fix the validation errors before submitting")
  //       return
  //     }

  //     // Prepare data for API validation
  //     const updateData: UpdateProjectInput = {
  //       id: editingProject.id,
  //       name: editForm.name,
  //       description: editForm.description || undefined,
  //       projectType: editForm.projectType || undefined,
  //       priority: editForm.priority,
  //       status: editForm.status,
  //       clientName: editForm.clientName,
  //       clientEmail: editForm.clientEmail || undefined,
  //       clientPhone: editForm.clientPhone || undefined,
  //       locationAddress: editForm.locationAddress || undefined,
  //       locationCity: editForm.locationCity || undefined,
  //       locationState: editForm.locationState || undefined,
  //       locationZip: editForm.locationZip || undefined,
  //       latitude: editForm.latitude ? Number(editForm.latitude) : 0,
  //       longitude: editForm.longitude ? Number(editForm.longitude) : 0,
  //       locationRadius: editForm.locationRadius || 100,
  //       budget: editForm.budget ? Number.parseFloat(editForm.budget) : undefined,
  //       startDate: editForm.startDate ? new Date(editForm.startDate).toISOString() : undefined,
  //       endDate: editForm.endDate ? new Date(editForm.endDate).toISOString() : undefined,
  //       estimatedDuration: editForm.estimatedDuration ? Number.parseInt(editForm.estimatedDuration) : undefined,
  //       projectManagerId: editForm.projectManagerId || undefined,
  //       requiresPermit: editForm.requiresPermit,
  //       hasExistingSystem: editForm.hasExistingSystem,
  //       notes: editForm.notes || undefined,
  //     }

  //     // Validate data with API schema
  //     const validatedData = updateProjectSchema.parse(updateData)

  //     // Convert validated data to proper types for API
  //     const apiData = {
  //       ...validatedData,
  //       latitude: Number(validatedData.latitude),
  //       longitude: Number(validatedData.longitude),
  //     }

  //     // Update project via API
  //     const response: any = await projectService.updateProject(editingProject.id, apiData)

  //     if (response.success) {
  //       toast.success(response.message || "Project updated successfully")

  //       // Update local state with the updated project data
  //       setProjects((prev) =>
  //         prev.map((p) =>
  //           p.id === editingProject.id
  //             ? {
  //               ...p,
  //               ...response.data,
  //               // Ensure projectManager is properly updated
  //               projectManager: response.data.projectManager || p.projectManager
  //             }
  //             : p
  //         )
  //       )

  //       setIsEditDialogOpen(false)
  //       setEditingProject(null)

  //       // Refresh the projects list to ensure we have the latest data
  //       await fetchProjects()
  //     } else {
  //       toast.error(response.message || response.error || "Failed to update project")
  //     }
  //   } catch (error: any) {
  //     console.error("Error updating project:", error)

  //     if (error.errors) {
  //       // Zod validation errors
  //       const firstError = error.errors[0]
  //       toast.error(`Validation Error - ${firstError.message}`)
  //     } else {
  //       toast.error("Failed to update project")
  //     }
  //   } finally {
  //     setIsSubmitting(false)
  //   }
  // }

  const handleSaveEdit = async () => {
    if (!editingProject) return;

    // Frontend validation
    if (!editForm.name.trim()) {
      toast.error("Validation Error - Project name is required");
      return;
    }

    if (!editForm.projectType) {
      toast.error("Validation Error - Project type is required");
      return;
    }

    if (!editForm.clientName.trim()) {
      toast.error("Validation Error - Client name is required");
      return;
    }

    // Client email validation
    if (!editForm.clientEmail || !editForm.clientEmail.trim()) {
      toast.error("Validation Error - Client email is required");
      setFormErrors((prev) => ({
        ...prev,
        clientEmail: "Client email is required",
      }));
      return;
    }

    // Email format validation
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editForm.clientEmail)) {
      toast.error("Validation Error - Please enter a valid email address");
      setFormErrors((prev) => ({
        ...prev,
        clientEmail: "Invalid email address",
      }));
      return;
    }

    // Address validation
    if (!editForm.locationAddress?.trim()) {
      toast.error("Validation Error - Street address is required");
      return;
    }

    if (!editForm.locationCity?.trim()) {
      toast.error("Validation Error - City is required");
      return;
    }

    // ZIP code format validation (only if provided)
    if (
      editForm.locationZip &&
      editForm.locationZip.trim() &&
      !/^\d{5}(-\d{4})?$|^\d{6}$/.test(editForm.locationZip)
    ) {
      toast.error(
        "Validation Error - ZIP code must be in format 12345, 12345-6789, or 123456",
      );
      return;
    }

    // Date validation
    if (
      editForm.startDate &&
      editForm.endDate &&
      new Date(editForm.startDate) > new Date(editForm.endDate)
    ) {
      toast.error(
        "Validation Error - End date cannot be earlier than start date",
      );
      return;
    }

    // Budget validation
    if (
      editForm.budget &&
      (isNaN(Number(editForm.budget)) || Number(editForm.budget) < 0)
    ) {
      toast.error("Validation Error - Budget must be a valid positive number");
      return;
    }

    // Duration validation
    if (
      editForm.estimatedDuration &&
      (isNaN(Number(editForm.estimatedDuration)) ||
        Number(editForm.estimatedDuration) < 1)
    ) {
      toast.error(
        "Validation Error - Estimated duration must be at least 1 day",
      );
      return;
    }

    // Phone validation
    if (editForm.clientPhone && editForm.clientPhone.trim()) {
      const digitsOnly = editForm.clientPhone.replace(/\D/g, "");
      if (digitsOnly.length < 7 || digitsOnly.length > 15) {
        toast.error(
          "Validation Error - Please enter a valid phone number (7-15 digits)",
        );
        return;
      }
    }

    try {
      setIsSubmitting(true);

      // Validate that restricted fields haven't changed if progress > 0
      if (isProgressRestricted && editingProject) {
        // Check location fields
        if (
          editForm.locationAddress !== (editingProject.locationAddress || "") ||
          editForm.locationCity !== (editingProject.locationCity || "") ||
          editForm.locationState !== (editingProject.locationState || "") ||
          editForm.locationZip !== (editingProject.locationZip || "") ||
          editForm.landmark !== ((editingProject as any).landmark || "") ||
          editForm.latitude !==
            (editingProject.latitude
              ? Number(editingProject.latitude)
              : undefined) ||
          editForm.longitude !==
            (editingProject.longitude
              ? Number(editingProject.longitude)
              : undefined)
        ) {
          toast.error(
            "Location fields cannot be modified when project progress is greater than 0%",
          );
          setIsSubmitting(false);
          return;
        }

        // Check client info fields
        if (
          editForm.clientName !== editingProject.clientName ||
          editForm.clientEmail !== (editingProject.clientEmail || "") ||
          editForm.clientPhone !== (editingProject.clientPhone || "") ||
          editForm.clientId !== ((editingProject as any).clientId || null)
        ) {
          toast.error(
            "Client information cannot be modified when project progress is greater than 0%",
          );
          setIsSubmitting(false);
          return;
        }

        // Check start date
        const originalStartDate = editingProject.startDate
          ? new Date(editingProject.startDate).toISOString().split("T")[0]
          : "";
        if (editForm.startDate !== originalStartDate) {
          toast.error(
            "Start date cannot be modified when project progress is greater than 0%",
          );
          setIsSubmitting(false);
          return;
        }

        // Check status backward movement
        const statusOrder = { pending: 0, in_progress: 1, completed: 2 };
        const originalStatusOrder = statusOrder[originalProjectStatus] ?? 0;
        const newStatusOrder = statusOrder[editForm.status] ?? 0;
        if (newStatusOrder < originalStatusOrder) {
          toast.error(
            "Status cannot be changed backward when project progress is greater than 0%",
          );
          setIsSubmitting(false);
          return;
        }
      }

      // First validate the form using our edit form schema
      const formValidation = validateForm(editForm);
      if (!formValidation.isValid) {
        setFormErrors(formValidation.errors);
        setIsSubmitting(false);
        toast.error("Please fix the validation errors before submitting");
        return;
      }

      // Prepare data for API validation - only include fields that have actually changed
      const updateData: any = {
        id: editingProject.id,
        name: editForm.name,
        description: editForm.description || undefined,
        projectType: editForm.projectType || undefined,
        hvacType: editForm.hvacType || "Duct",
        priority: editForm.priority,
        status: editForm.status,
        clientName: editForm.clientName,
        clientId: editForm.clientId || undefined,
        clientEmail: editForm.clientEmail || undefined,
        clientPhone: editForm.clientPhone || undefined,
        budget: editForm.budget
          ? Number.parseFloat(editForm.budget)
          : undefined,
        startDate: editForm.startDate
          ? new Date(editForm.startDate).toISOString()
          : undefined,
        endDate: editForm.endDate
          ? new Date(editForm.endDate).toISOString()
          : undefined,
        estimatedDuration: editForm.estimatedDuration
          ? Number.parseInt(editForm.estimatedDuration)
          : undefined,
        projectManagerId: editForm.projectManagerId || undefined,
        requiresPermit: editForm.requiresPermit,
        hasExistingSystem: editForm.hasExistingSystem,
        notes: editForm.notes || undefined,
        discountType:
          editForm.discountType !== null &&
          editForm.discountType !== undefined &&
          editForm.discountType > 0
            ? "percentage"
            : undefined,
        discountValue:
          editForm.discountValue !== null &&
          editForm.discountValue !== undefined
            ? Number(editForm.discountValue)
            : undefined,
        subtotal:
          editForm.subtotal !== null && editForm.subtotal !== undefined
            ? Number(editForm.subtotal)
            : undefined,
        total:
          editForm.total !== null && editForm.total !== undefined
            ? Number(editForm.total)
            : undefined,
        unitSystem: editForm.unitSystem || undefined,
        currency: editForm.currency || undefined,
      };

      // Only include location data if it has actually changed from the original project
      if (editForm.locationAddress !== editingProject.locationAddress) {
        updateData.locationAddress = editForm.locationAddress || undefined;
      }
      if (editForm.locationCity !== editingProject.locationCity) {
        updateData.locationCity = editForm.locationCity || undefined;
      }
      if (editForm.locationState !== editingProject.locationState) {
        updateData.locationState = editForm.locationState || undefined;
      }
      if (editForm.locationZip !== editingProject.locationZip) {
        updateData.locationZip = editForm.locationZip || undefined;
      }
      if (editForm.landmark !== (editingProject as any).landmark) {
        updateData.landmark = editForm.landmark || undefined;
      }
      if (editForm.latitude !== editingProject.latitude) {
        updateData.latitude =
          (editForm.latitude as any) === "" ||
          editForm.latitude === undefined ||
          editForm.latitude === null
            ? null
            : Number(editForm.latitude);
      }
      if (editForm.longitude !== editingProject.longitude) {
        updateData.longitude =
          (editForm.longitude as any) === "" ||
          editForm.longitude === undefined ||
          editForm.longitude === null
            ? null
            : Number(editForm.longitude);
      }
      if (editForm.locationRadius !== editingProject.locationRadius) {
        updateData.locationRadius = editForm.locationRadius || undefined;
      }

      // Skip frontend validation for now - let the API handle it
      const validatedData = updateData;

      // Convert validated data to proper types for API
      const apiData = {
        ...validatedData,
        // Only convert latitude/longitude if they exist
        ...(validatedData.latitude !== undefined && {
          latitude:
            validatedData.latitude === null
              ? null
              : Number(validatedData.latitude),
        }),
        ...(validatedData.longitude !== undefined && {
          longitude:
            validatedData.longitude === null
              ? null
              : Number(validatedData.longitude),
        }),
        // Convert other numeric fields if they exist
        ...(validatedData.budget !== undefined && {
          budget: Number(validatedData.budget),
        }),
        ...(validatedData.estimatedDuration !== undefined && {
          estimatedDuration: Number(validatedData.estimatedDuration),
        }),
        ...(validatedData.locationRadius !== undefined && {
          locationRadius: Number(validatedData.locationRadius),
        }),
      };

      // Update project via API
      const response: any = await projectService.updateProject(
        editingProject.id,
        apiData,
      );

      if (response.success) {
        toast.success(response.message || "Project updated successfully");

        // Update local state with the updated project data
        setProjects((prev) =>
          prev.map((p) =>
            p.id === editingProject.id
              ? {
                  ...p,
                  ...response.data,
                  // Ensure projectManager is properly updated
                  projectManager:
                    response.data.projectManager || p.projectManager,
                }
              : p,
          ),
        );

        setIsEditDialogOpen(false);
        setEditingProject(null);

        // Refresh the projects list to ensure we have the latest data
        await fetchProjects();
      } else {
        toast.error(
          response.message || response.error || "Failed to update project",
        );
      }
    } catch (error: any) {
      console.error("Error updating project:", error);

      if (error.errors) {
        // Zod validation errors
        const firstError = error.errors[0];
        toast.error(`Validation Error - ${firstError.message}`);
      } else {
        toast.error("Failed to update project");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProject) return;

    try {
      setDeleting(true);
      const response: any = await projectService.deleteProject(
        deletingProject.id,
      );

      if (response.success) {
        toast.success(response.message || "Project deleted successfully");

        // Remove from local state
        setProjects((prev) => prev.filter((p) => p.id !== deletingProject.id));
        setIsDeleteDialogOpen(false);
        setDeletingProject(null);

        // Refresh the projects list to ensure we have the latest data
        await fetchProjects();
      } else {
        toast.error(
          response.message || response.error || "Failed to delete project",
        );
      }
    } catch (error) {
      console.error("Error deleting project:", error);
      toast.error("Failed to delete project");
    } finally {
      setDeleting(false);
    }
  };

  const handleRowClick = (project: Project) => {
    handleViewDetails(project);
  };

  const handleFormChange = (
    field: string,
    value: string | boolean | number,
  ) => {
    // Prevent manual changes to duration field
    if (field === "estimatedDuration") {
      return;
    }

    setEditForm((prev) => {
      const newForm = {
        ...prev,
        [field]: value,
      };

      // Auto-calculate duration when both dates are provided
      if (field === "startDate" || field === "endDate") {
        const startDate =
          field === "startDate" ? (value as string) : newForm.startDate;
        const endDate =
          field === "endDate" ? (value as string) : newForm.endDate;

        if (startDate && endDate) {
          const duration = calculateDuration(startDate, endDate);
          setCalculatedDuration(duration);
          if (duration !== null) {
            newForm.estimatedDuration = duration.toString();
          }
        } else {
          setCalculatedDuration(null);
        }
      }

      // Validate the form with the updated values
      const validation = validateForm(newForm);
      console.log(
        `Validating field: ${field}, value: ${value}, errors:`,
        validation.errors,
      );
      setFormErrors(validation.errors);
      setIsFormValid(validation.isValid);

      return newForm;
    });

    // Clear date validation error when dates change
    if (field === "startDate" || field === "endDate") {
      setDateValidationError("");
    }

    // Validate date range when start or end date changes
    if (field === "startDate" || field === "endDate") {
      const startDate =
        field === "startDate" ? (value as string) : editForm.startDate;
      const endDate =
        field === "endDate" ? (value as string) : editForm.endDate;

      if (startDate && endDate) {
        const start = new Date(startDate);
        const end = new Date(endDate);

        if (start > end) {
          setDateValidationError("End date cannot be earlier than start date");
        } else {
          setDateValidationError("");
        }
      }
    }
  };

  // Location picker functions
  const getCurrentLocation = async () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by this browser");
      return;
    }

    // Don't allow location fetching if project is in progress, completed, or has progress > 0
    if (
      originalProjectStatus === "in_progress" ||
      originalProjectStatus === "completed" ||
      isProgressRestricted
    ) {
      toast.error(
        isProgressRestricted
          ? `Location cannot be modified (project progress: ${projectProgress}%)`
          : "Location cannot be modified for projects in progress or completed",
      );
      return;
    }

    setIsLocationLoading(true);

    // Check permission state first (if supported)
    try {
      if ("permissions" in navigator) {
        const permissionStatus = await navigator.permissions.query({
          name: "geolocation" as PermissionName,
        });

        if (permissionStatus.state === "denied") {
          setIsLocationLoading(false);
          toast.error(
            "Location access is blocked. Please click the location icon in your browser's address bar and allow location access, then try again.",
            {
              duration: 8000,
            },
          );
          return;
        }
      }
    } catch (permError) {
      // Permissions API not supported or failed, continue anyway
      console.log("Permission check not supported:", permError);
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        handleFormChange("latitude", lat);
        handleFormChange("longitude", lng);
        reverseGeocode(lat, lng);
        setIsLocationLoading(false);
        toast.success("Location updated successfully");
      },
      (error) => {
        console.error("Error getting location:", error);
        setIsLocationLoading(false);

        // Handle different geolocation error types
        switch (error.code) {
          case error.PERMISSION_DENIED:
            toast.error(
              "Location access denied. To enable: Click the location/lock icon in your browser's address bar → Allow location access → Try again.",
              {
                duration: 8000,
              },
            );
            break;
          case error.POSITION_UNAVAILABLE:
            toast.error(
              "Location information is unavailable. Please check your internet connection and GPS/location services, then try again.",
              {
                duration: 6000,
              },
            );
            break;
          case error.TIMEOUT:
            toast.error(
              "Location request timed out. Please ensure your device's location services are enabled and try again.",
              {
                duration: 6000,
              },
            );
            break;
          default:
            toast.error(
              "Failed to get current location. Please try again or enter coordinates manually.",
              {
                duration: 5000,
              },
            );
            break;
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      },
    );
  };

  const reverseGeocode = async (lat: number, lng: number) => {
    try {
      const response = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`,
      );
      const data = await response.json();

      if (data.locality && data.principalSubdivision && data.countryName) {
        const fullAddress = `${data.locality}, ${data.principalSubdivision}, ${data.countryName}`;
        // Auto-populate address fields if they're empty
        if (!editForm.locationAddress) {
          handleFormChange("locationAddress", fullAddress);
        }
      }
    } catch (error) {
      console.error("Error reverse geocoding:", error);
    }
  };

  const resetLocation = () => {
    // Don't allow location reset if project is in progress, completed, or has progress > 0
    if (
      originalProjectStatus === "in_progress" ||
      originalProjectStatus === "completed" ||
      isProgressRestricted
    ) {
      toast.error(
        isProgressRestricted
          ? `Location cannot be modified (project progress: ${projectProgress}%)`
          : "Location cannot be modified for projects in progress or completed",
      );
      return;
    }

    handleFormChange("latitude", null as any);
    handleFormChange("longitude", null as any);
    handleFormChange("locationRadius", 100);
  };

  // Auto-fetch current location for edit dialog
  const autoFetchCurrentLocation = () => {
    // Check if geolocation is supported
    if (!navigator.geolocation) {
      console.log("Geolocation is not supported by this browser");
      return;
    }

    // Don't auto-fetch if project is in progress, completed, or has progress > 0
    if (
      originalProjectStatus === "in_progress" ||
      originalProjectStatus === "completed" ||
      isProgressRestricted
    ) {
      console.log(
        isProgressRestricted
          ? `Project has ${projectProgress}% progress, skipping auto-fetch`
          : "Project is in progress or completed, skipping auto-fetch",
      );
      return;
    }

    // Check if location is already set
    const currentLat = editForm.latitude;
    const currentLng = editForm.longitude;

    if (currentLat !== undefined && currentLng !== undefined) {
      console.log("Location already set, skipping auto-fetch");
      return;
    }

    console.log("Auto-fetching current location for edit dialog...");
    setIsLocationLoading(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        handleFormChange("latitude", lat);
        handleFormChange("longitude", lng);
        reverseGeocode(lat, lng);
        setIsLocationLoading(false);
        toast.success("Current location detected automatically");
      },
      (error) => {
        // Silent failure for auto-fetch - don't show any error messages
        // Users can still manually use the "Use Current Location" button if needed
        console.log(
          "Auto-location fetch silently failed:",
          error.message,
          "- User can manually enable location if desired",
        );
        setIsLocationLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000, // 5 minutes
      },
    );
  };

  const handlePlaceSelect = (place: any) => {
    // Don't allow place selection if progress > 0
    if (isProgressRestricted) {
      toast.error(
        `Location cannot be modified (project progress: ${projectProgress}%)`,
      );
      return;
    }

    // Extract address components
    const addressComponents = place.address_components || [];

    // Find specific components
    const streetNumber =
      addressComponents.find((comp: any) =>
        comp.types.includes("street_number"),
      )?.long_name || "";

    const route =
      addressComponents.find((comp: any) => comp.types.includes("route"))
        ?.long_name || "";

    const city =
      addressComponents.find((comp: any) => comp.types.includes("locality"))
        ?.long_name || "";

    const state =
      addressComponents.find((comp: any) =>
        comp.types.includes("administrative_area_level_1"),
      )?.short_name || "";

    const zipCode =
      addressComponents.find((comp: any) => comp.types.includes("postal_code"))
        ?.long_name || "";

    // Update form fields
    handleFormChange("locationAddress", `${streetNumber} ${route}`.trim());
    handleFormChange("locationCity", city);
    handleFormChange("locationState", state);
    handleFormChange("locationZip", zipCode);
  };

  const handleLocationSelect = (lat: number, lng: number) => {
    // Don't allow location selection if progress > 0
    if (isProgressRestricted) {
      toast.error(
        `Location cannot be modified (project progress: ${projectProgress}%)`,
      );
      return;
    }
    handleFormChange("latitude", lat);
    handleFormChange("longitude", lng);
  };

  // Handle create project button click with limit check

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight">Projects</h1>
            <PageInfoTooltip pageKey="projects" />
          </div>
          <p className="text-muted-foreground">
            Manage your HVAC projects and track their progress.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            onClick={handleDownloadTemplate}
            disabled={templateLoading}
          >
            {templateLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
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
          >
            {bulkUploadLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            <span className="ml-1 hidden sm:inline">
              {bulkUploadLoading ? "Uploading…" : "Bulk Upload"}
            </span>
          </Button>
          <Button type="button" onClick={handleCreateProject}>
            <Plus className=" h-4 w-4" />
            Add Project
          </Button>
        </div>
      </div>

      {/* Project Stats */}
      <div className="space-y-4">
        <div
          className={`grid gap-4 ${stats.budgetByCurrency.length > 1 ? "lg:grid-cols-4 md:grid-cols-2" : "lg:grid-cols-5 md:grid-cols-3"} sm:grid-cols-2`}
        >
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">
                Total Projects
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{pagination.totalCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Pending</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {stats.statusCounts["pending"] || 0}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">In Progress</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {(stats.statusCounts["in progress"] || 0) +
                  (stats.statusCounts["in_progress"] || 0)}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Completed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {stats.statusCounts["completed"] || 0}
              </div>
            </CardContent>
          </Card>
          {stats.budgetByCurrency.length <= 1 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">
                  Total Budget
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {stats.budgetByCurrency.length === 1
                    ? formatCurrencyShortFor(
                        stats.budgetByCurrency[0].amount,
                        stats.budgetByCurrency[0].currency,
                      )
                    : formatCurrencyShort(stats.totalBudget)}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Multi-currency budget breakdown */}
        {stats.budgetByCurrency.length > 1 && (
          <div className="w-full rounded-xl border bg-card overflow-hidden shadow-sm">
            <div className="px-5 py-3 border-b bg-muted/30">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
                Total Budget by Currency
              </p>
            </div>
            <div className="px-5 py-4">
              <div className="flex flex-wrap gap-2">
                {stats.budgetByCurrency.map(({ currency, amount }, idx) => {
                  const curr = CURRENCIES.find((c) => c.value === currency);
                  const symbol = curr?.symbol || currency;
                  const locale = currency === "INR" ? "en-IN" : "en-US";
                  const formatted = Number(amount).toLocaleString(locale, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  });
                  return (
                    <div
                      key={`${currency}-${idx}`}
                      className="flex items-center gap-3 bg-secondary rounded-lg px-4 py-2.5 border border-border"
                    >
                      <span className="text-xs font-bold text-muted-foreground bg-muted rounded px-1.5 py-0.5 border border-border">
                        {currency}
                      </span>
                      <span className="text-sm font-bold text-foreground">
                        {symbol}
                        {formatted}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Filters and Search */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-4 items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search projects, clients, or managers..."
                value={searchTerm || ""}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button
              className="border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter className="mr-2 h-4 w-4" />
              Filter
            </Button>
          </div>

          {/* Advanced Filters */}
          {showFilters && (
            <div className="mt-4 pt-4 border-t">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="status-filter">Status</Label>
                  <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v)}>
                    <SelectTrigger className="bg-background border-border text-foreground">
                      <SelectValue placeholder="All statuses" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      <SelectItem value="all" className="text-foreground hover:bg-accent">All statuses</SelectItem>
                      <SelectItem value="pending" className="text-foreground hover:bg-accent">Pending</SelectItem>
                      <SelectItem value="in progress" className="text-foreground hover:bg-accent">In Progress</SelectItem>
                      <SelectItem value="completed" className="text-foreground hover:bg-accent">Completed</SelectItem>
                      <SelectItem value="on hold" className="text-foreground hover:bg-accent">On Hold</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="priority-filter">Priority</Label>
                  <Select value={priorityFilter} onValueChange={(v) => setPriorityFilter(v)}>
                    <SelectTrigger className="bg-background border-border text-foreground">
                      <SelectValue placeholder="All priorities" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      <SelectItem value="all" className="text-foreground hover:bg-accent">All priorities</SelectItem>
                      <SelectItem value="low" className="text-foreground hover:bg-accent">Low</SelectItem>
                      <SelectItem value="medium" className="text-foreground hover:bg-accent">Medium</SelectItem>
                      <SelectItem value="high" className="text-foreground hover:bg-accent">High</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="project-date-from">Created — From</Label>
                  <DatePicker
                    value={dateFrom ? new Date(dateFrom + "T12:00:00") : undefined}
                    onChange={(d) => setDateFrom(d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "")}
                    disabled={dateTo ? (d) => d > new Date(dateTo + "T00:00:00") : undefined}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="project-date-to">Created — To</Label>
                  <DatePicker
                    value={dateTo ? new Date(dateTo + "T12:00:00") : undefined}
                    onChange={(d) => setDateTo(d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "")}
                    disabled={dateFrom ? (d) => d < new Date(dateFrom + "T00:00:00") : undefined}
                  />
                </div>

                <div className="flex items-end md:col-span-2 lg:col-span-4">
                  <Button
                    className="border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
                    onClick={() => {
                      setStatusFilter("all");
                      setPriorityFilter("all");
                      setSearchTerm("");
                      setDateFrom("");
                      setDateTo("");
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                    Clear Filters
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Projects Table */}
      <Card>
        <CardContent>
          <div className="relative">
            <ScrollableTable>
              <Table className="min-w-[1050px]">
                <TableHeader>
                  <TableRow>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("name")}
                    >
                      <div className="flex items-center gap-2">
                        Project
                        {sortField === "name" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="h-4 w-4" />
                          ) : (
                            <ArrowDown className="h-4 w-4" />
                          )
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("clientName")}
                    >
                      <div className="flex items-center gap-2">
                        Client
                        {sortField === "clientName" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="h-4 w-4" />
                          ) : (
                            <ArrowDown className="h-4 w-4" />
                          )
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead>HVAC Type</TableHead>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("projectManager")}
                    >
                      <div className="flex items-center gap-2">
                        Manager
                        {sortField === "projectManager" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="h-4 w-4" />
                          ) : (
                            <ArrowDown className="h-4 w-4" />
                          )
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("status")}
                    >
                      <div className="flex items-center gap-2">
                        Status
                        {sortField === "status" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="h-4 w-4" />
                          ) : (
                            <ArrowDown className="h-4 w-4" />
                          )
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("priority")}
                    >
                      <div className="flex items-center gap-2">
                        Priority
                        {sortField === "priority" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="h-4 w-4" />
                          ) : (
                            <ArrowDown className="h-4 w-4" />
                          )
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("budget")}
                    >
                      <div className="flex items-center gap-2">
                        Budget
                        {sortField === "budget" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="h-4 w-4" />
                          ) : (
                            <ArrowDown className="h-4 w-4" />
                          )
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead>
                      <div className="flex items-center gap-2">Unit</div>
                    </TableHead>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("startDate")}
                    >
                      <div className="flex items-center gap-2">
                        Timeline
                        {sortField === "startDate" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="h-4 w-4" />
                          ) : (
                            <ArrowDown className="h-4 w-4" />
                          )
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(tableLoading || loading) &&
                  filteredAndSortedProjects.length === 0
                    ? Array.from({ length: 10 }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell colSpan={10}>
                            <div className="flex items-center space-x-4">
                              <div className="h-4 w-4 animate-pulse rounded bg-gray-200" />
                              <div className="h-4 w-32 animate-pulse rounded bg-gray-200" />
                              <div className="h-4 w-24 animate-pulse rounded bg-gray-200" />
                              <div className="h-4 w-20 animate-pulse rounded bg-gray-200" />
                              <div className="h-4 w-20 animate-pulse rounded bg-gray-200" />
                              <div className="h-4 w-20 animate-pulse rounded bg-gray-200" />
                              <div className="h-4 w-24 animate-pulse rounded bg-gray-200" />
                              <div className="h-4 w-16 animate-pulse rounded bg-gray-200" />
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    : filteredAndSortedProjects.map((project: any) => (
                        <TableRow
                          key={project.id}
                          className="cursor-pointer hover:bg-muted/50"
                          onClick={() => handleRowClick(project)}
                        >
                          <TableCell>
                            <div>
                              <div className="font-medium flex items-center gap-2">
                                {project.name}
                                {user?.role !== "admin" &&
                                  project.workflowStages?.some((stage: any) =>
                                    stage.assignments?.some(
                                      (assignment: WorkflowStageAssignment) =>
                                        assignment.userId === user?.id,
                                    ),
                                  ) && (
                                    <Badge className="text-foreground border text-xs">
                                      Assigned
                                    </Badge>
                                  )}
                              </div>
                              {/* <div className="text-sm text-muted-foreground">{project.id}</div> */}
                            </div>
                          </TableCell>
                          <TableCell>{project.clientName}</TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className="text-xs whitespace-nowrap"
                            >
                              {project.hvacType || "Duct"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {project.projectManager
                              ? `${project.projectManager.firstName} ${project.projectManager.lastName}`
                              : "Unassigned"}
                          </TableCell>
                          <TableCell>
                            <Badge className={getStatusColor(project.status)}>
                              {!project.status
                                ? "Unknown"
                                : project.status === "Pending"
                                  ? "Pending"
                                  : project.status == "in_progress" ||
                                      project.status == "In Progress"
                                    ? "In Progress"
                                    : project.status.charAt(0).toUpperCase() +
                                      project.status.slice(1).toLowerCase()}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {(() => {
                              const locked =
                                project.status === "completed" ||
                                project.status === "Completed" ||
                                project.status === "cancelled" ||
                                project.status === "Cancelled";
                              if (locked) {
                                return (
                                  <Badge
                                    className={`capitalize ${getPriorityColor(project.priority)}`}
                                  >
                                    {project.priority}
                                  </Badge>
                                );
                              }
                              return (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <button
                                      type="button"
                                      className="cursor-pointer rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                      aria-label="Change priority"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <Badge
                                        className={`capitalize hover:opacity-80 ${getPriorityColor(project.priority)}`}
                                      >
                                        <span className="inline-flex items-center gap-1">
                                          {project.priority}
                                          <ArrowUpDown className="h-3 w-3 opacity-60" />
                                        </span>
                                      </Badge>
                                    </button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="start">
                                    {(
                                      [
                                        "low",
                                        "medium",
                                        "high",
                                        "urgent",
                                      ] as const
                                    )
                                      .filter(
                                        (p) =>
                                          p !==
                                          (
                                            project.priority || ""
                                          ).toLowerCase(),
                                      )
                                      .map((p) => (
                                        <DropdownMenuItem
                                          key={p}
                                          onClick={() =>
                                            openPriorityChangeDialog(project, p)
                                          }
                                        >
                                          <span className="capitalize">
                                            {p}
                                          </span>
                                        </DropdownMenuItem>
                                      ))}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              );
                            })()}
                          </TableCell>
                          <TableCell>
                            {(() => {
                              const display =
                                (project as any).total &&
                                Number((project as any).total) > 0
                                  ? (project as any).total
                                  : project.budget;
                              const displayNum = display ? Number(display) : 0;
                              if (!displayNum) return <span>-</span>;
                              const curr = (project.currency || "INR").toUpperCase();
                              const isIndia = ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase());
                              const taxRate = Number(taxConfig?.taxRateDefault || 0);
                              const hasTax = isIndia && curr === "INR" && taxRate > 0;
                              const taxAmt = hasTax ? Math.round(displayNum * (taxRate / 100) * 100) / 100 : 0;
                              return (
                                <div>
                                  <div className="whitespace-nowrap">
                                    {formatCurrencyShortFor(
                                      hasTax ? displayNum + taxAmt : displayNum,
                                      project.currency,
                                    )}
                                  </div>
                                  {hasTax && (
                                    <span className="block text-[10px] text-muted-foreground font-normal">
                                      incl. {taxConfig?.taxType || "GST"}
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">
                              {(project.unitSystem || defaultUnit) === "SI"
                                ? "SI (Metric)"
                                : "Imperial"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              {project.startDate && (
                                <>
                                  <div>
                                    {formatDate(new Date(project.startDate))}
                                  </div>
                                  {project.endDate && (
                                    <div className="text-muted-foreground">
                                      to {formatDate(new Date(project.endDate))}
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                asChild
                                onClick={(e: React.MouseEvent) =>
                                  e.stopPropagation()
                                }
                              >
                                <Button
                                  variant={"ghost" as any}
                                  className="hover:bg-accent hover:text-accent-foreground h-10 w-10"
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={(e: React.MouseEvent) => {
                                    e.stopPropagation();
                                    handleViewDetails(project);
                                  }}
                                >
                                  <Eye className="mr-2 h-4 w-4" />
                                  View Details
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={(e: React.MouseEvent) => {
                                    e.stopPropagation();
                                    handleEditProject(project);
                                  }}
                                >
                                  <Edit className="mr-2 h-4 w-4" />
                                  Edit Project
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-red-600"
                                  onClick={(e: React.MouseEvent) => {
                                    e.stopPropagation();
                                    handleDeleteProject(project);
                                  }}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete Project
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                </TableBody>
              </Table>
            </ScrollableTable>
            {(tableLoading || loading) && (
              <div className="absolute inset-0 bg-background/50 backdrop-blur-sm z-10 flex items-center justify-center">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  Loading...
                </div>
              </div>
            )}
            {filteredAndSortedProjects.length === 0 &&
              !tableLoading &&
              !loading && (
                <div className="text-center py-8 text-muted-foreground">
                  {searchTerm
                    ? "No projects found matching your search."
                    : "No projects found."}
                </div>
              )}
            {/* Pagination Controls */}
            {pagination.totalCount > 0 && (
              <div className="flex items-center justify-between border-t px-4 py-3 mt-4">
                <div className="text-sm text-muted-foreground">
                  Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
                  {Math.min(
                    pagination.page * pagination.limit,
                    pagination.totalCount,
                  )}{" "}
                  of {pagination.totalCount} projects
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant={"outline" as any}
                    size="sm"
                    onClick={() => {
                      filterChangeRef.current = false;
                      setCurrentPage((prev) => Math.max(1, prev - 1));
                    }}
                    disabled={!pagination.hasPrev || tableLoading}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>
                  <div className="flex items-center gap-1">
                    {Array.from(
                      { length: Math.min(5, pagination.totalPages) },
                      (_, i) => {
                        let pageNum: number;
                        if (pagination.totalPages <= 5) {
                          pageNum = i + 1;
                        } else if (pagination.page <= 3) {
                          pageNum = i + 1;
                        } else if (
                          pagination.page >=
                          pagination.totalPages - 2
                        ) {
                          pageNum = pagination.totalPages - 4 + i;
                        } else {
                          pageNum = pagination.page - 2 + i;
                        }
                        return (
                          <Button
                            key={pageNum}
                            variant={
                              pagination.page === pageNum
                                ? "default"
                                : "outline"
                            }
                            size="sm"
                            onClick={() => {
                              filterChangeRef.current = false;
                              setCurrentPage(pageNum);
                            }}
                            disabled={tableLoading}
                            className="w-8 h-8 p-0"
                          >
                            {pageNum}
                          </Button>
                        );
                      },
                    )}
                  </div>
                  <Button
                    variant={"outline" as any}
                    size="sm"
                    onClick={() => {
                      filterChangeRef.current = false;
                      setCurrentPage((prev) =>
                        Math.min(pagination.totalPages, prev + 1),
                      );
                    }}
                    disabled={!pagination.hasNext || tableLoading}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Edit Project Dialog */}
      <Dialog
        open={isEditDialogOpen}
        onOpenChange={(open: boolean) => {
          setIsEditDialogOpen(open);
          if (!open) {
            // Reset progress when dialog closes
            setProjectProgress(0);
          }
          if (!open) {
            setFormErrors({});
            setIsEditFormLoading(false);
          }
        }}
      >
        <DialogContent className="max-w-4xl flex flex-col max-h-[90vh] overflow-hidden">
          <DialogHeader>
            <DialogTitle>Edit Project</DialogTitle>
            <DialogDescription>
              Update project details and information
            </DialogDescription>
          </DialogHeader>
<hr />
          {isEditFormLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="flex items-center space-x-2">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                <span className="text-sm text-muted-foreground">
                  Loading project data...
                </span>
              </div>
            </div>
          ) : (
            <><div className="overflow-y-auto flex-1 px-1">
              {/* Warning for restricted fields */}
              {(originalProjectStatus === "in_progress" ||
                originalProjectStatus === "completed" ||
                isProgressRestricted) && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
                  <div className="flex items-start space-x-2">
                    <div className="flex-shrink-0">
                      <svg
                        className="h-5 w-5 text-amber-400"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <h3 className="text-sm font-medium text-amber-800">
                        Limited Editing Mode
                      </h3>
                      <p className="text-sm text-amber-700 mt-1">
                        {isProgressRestricted ? (
                          <>
                            This project has {projectProgress}% progress.
                            Location, Client Info, Start Date, and Status
                            (backward movement) cannot be modified to maintain
                            data integrity. Status can be changed forward
                            (pending → in progress → completed) but not
                            backward. Other project details can still be
                            updated.
                          </>
                        ) : (
                          <>
                            This project is{" "}
                            {originalProjectStatus === "in_progress"
                              ? "in progress"
                              : "completed"}
                            . Start date, end date, and location information
                            (address, coordinates, map selection) cannot be
                            modified to maintain data integrity. Status can be
                            changed forward (pending → in progress → completed)
                            but not backward. Other project details can still be
                            updated.
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid gap-6 py-1">
                {/* Project Information */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Project Information</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="edit-name">
                        Project Name <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="edit-name"
                        value={editForm.name}
                        onChange={(e) =>
                          handleFormChange("name", e.target.value)
                        }
                        placeholder="Enter project name"
                        className={formErrors.name ? "border-red-500" : ""}
                      />
                      {formErrors.name && (
                        <p className="text-sm text-red-500">
                          {formErrors.name}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-project-type">
                        Project Type <span className="text-red-500">*</span>
                      </Label>
                      <Select value={editForm.projectType} onValueChange={(v) => handleFormChange("projectType", v)}>
                        <SelectTrigger className="bg-background border-border text-foreground">
                          <SelectValue placeholder="Select project type" />
                        </SelectTrigger>
                        <SelectContent className="bg-card border-border">
                          <SelectItem value="installation" className="text-foreground hover:bg-accent">New Installation</SelectItem>
                          <SelectItem value="replacement" className="text-foreground hover:bg-accent">System Replacement</SelectItem>
                          <SelectItem value="repair" className="text-foreground hover:bg-accent">Repair & Maintenance</SelectItem>
                          <SelectItem value="upgrade" className="text-foreground hover:bg-accent">System Upgrade</SelectItem>
                          <SelectItem value="inspection" className="text-foreground hover:bg-accent">Inspection & Assessment</SelectItem>
                        </SelectContent>
                      </Select>
                      {formErrors.projectType && (
                        <p className="text-sm text-red-500">
                          {formErrors.projectType}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-hvac-type">HVAC System Type</Label>
                      <Select value={editForm.hvacType || "Duct"} onValueChange={(v) => handleFormChange("hvacType", v)}>
                        <SelectTrigger className="bg-background border-border text-foreground">
                          <SelectValue placeholder="Select HVAC type" />
                        </SelectTrigger>
                        <SelectContent className="bg-card border-border">
                          <SelectItem value="Duct" className="text-foreground hover:bg-accent">Duct</SelectItem>
                          <SelectItem value="VRV" className="text-foreground hover:bg-accent">VRV</SelectItem>
                          <SelectItem value="VRF" className="text-foreground hover:bg-accent">VRF</SelectItem>
                          <SelectItem value="VRV + Duct" className="text-foreground hover:bg-accent">VRV + Duct</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="edit-priority">Priority</Label>
                      <Select value={editForm.priority} onValueChange={(v) => handleFormChange("priority", v as "low" | "medium" | "high")}>
                        <SelectTrigger className="bg-background border-border text-foreground">
                          <SelectValue placeholder="Select priority" />
                        </SelectTrigger>
                        <SelectContent className="bg-card border-border">
                          <SelectItem value="low" className="text-foreground hover:bg-accent">Low</SelectItem>
                          <SelectItem value="medium" className="text-foreground hover:bg-accent">Medium</SelectItem>
                          <SelectItem value="high" className="text-foreground hover:bg-accent">High</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-status">Status</Label>
                      <Select
                        value={editForm.status}
                        onValueChange={(v) => handleFormChange("status", v as "pending" | "in_progress" | "completed" | "blocked")}
                        disabled={isSubmitting}
                      >
                        <SelectTrigger className="bg-background border-border text-foreground">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent className="bg-card border-border">
                          <SelectItem
                            value="pending"
                            className="text-foreground hover:bg-accent"
                            disabled={editForm.status === "in_progress" || editForm.status === "completed" || isProgressRestricted}
                          >
                            Pending
                          </SelectItem>
                          <SelectItem value="in_progress" className="text-foreground hover:bg-accent">In Progress</SelectItem>
                          <SelectItem value="completed" className="text-foreground hover:bg-accent">Completed</SelectItem>
                        </SelectContent>
                      </Select>
                      {(originalProjectStatus === "in_progress" ||
                        originalProjectStatus === "completed" ||
                        isProgressRestricted) && (
                        <p className="text-xs text-amber-600">
                          {isProgressRestricted
                            ? `Status cannot be changed backward (project progress: ${projectProgress}%)`
                            : "Status cannot be changed back to pending once project is in progress or completed"}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="edit-unit-system">
                        Unit System <span className="text-red-500">*</span>
                      </Label>
                      <Select value={editForm.unitSystem} onValueChange={(v) => handleFormChange("unitSystem", v)}>
                        <SelectTrigger className="bg-background border-border text-foreground">
                          <SelectValue placeholder="Select unit system" />
                        </SelectTrigger>
                        <SelectContent className="bg-card border-border">
                          <SelectItem value="Imperial" className="text-foreground hover:bg-accent">Imperial (ft, °F, gr/lb)</SelectItem>
                          <SelectItem value="SI" className="text-foreground hover:bg-accent">SI / Metric (m, °C, g/kg)</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">
                        Affects calculator units for duct & HVAC sizing
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-currency">Currency</Label>
                      <Select value={editForm.currency} onValueChange={(v) => handleFormChange("currency", v)}>
                        <SelectTrigger className="bg-background border-border text-foreground">
                          <SelectValue placeholder="Select currency" />
                        </SelectTrigger>
                        <SelectContent className="bg-card border-border max-h-60 overflow-y-auto">
                          {CURRENCIES.map((c) => (
                            <SelectItem key={c.value} value={c.value} className="text-foreground hover:bg-accent">
                              {c.symbol} {c.label} ({c.code})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">
                        Used for budget & cost display
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-manager">Project Manager</Label>
                      <Select
                        value={editForm.projectManagerId || ""}
                        onValueChange={(v) => {
                          if (v === "__add_manager__") {
                            setIsAddManagerOpen(true)
                            return
                          }
                          handleFormChange("projectManagerId", v)
                        }}
                      >
                        <SelectTrigger className="bg-background border-border text-foreground">
                          <SelectValue placeholder={loadingManagers ? "Loading managers..." : "Select project manager"} />
                        </SelectTrigger>
                        <SelectContent className="bg-card border-border">
                          <SelectItem value="__add_manager__" className="text-primary font-medium border-b mb-1 pb-2 hover:bg-accent">
                            + Add new manager
                          </SelectItem>
                          {loadingManagers ? (
                            <div className="py-2 px-3 text-sm text-muted-foreground text-center">Loading managers...</div>
                          ) : (
                            availableManagers.map((manager) => (
                              <SelectItem key={manager.id} value={manager.id} className="text-foreground hover:bg-accent">
                                {manager.firstName} {manager.lastName} — {manager.role}
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-description">Description</Label>
                    <Textarea
                      id="edit-description"
                      value={editForm.description}
                      onChange={(e) =>
                        handleFormChange("description", e.target.value)
                      }
                      placeholder="Project description"
                      rows={3}
                    />
                  </div>
                </div>

                <Separator />

                {/* Client Information */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Client Information</h3>
                  <div className="space-y-2">
                    <Label htmlFor="edit-client-select">Select Client</Label>
                    <Select
                      value={editForm.clientId || undefined}
                      onValueChange={(value) => {
                        if (value === "__create__") {
                          setIsAddClientOpen(true);
                          return;
                        }
                        if (value === "__none__") {
                          handleFormChange("clientId", null as any);
                        } else if (value) {
                          const selectedClient = clients.find(
                            (c) => c.id === value,
                          );
                          if (selectedClient) {
                            handleFormChange("clientId", selectedClient.id);
                            handleFormChange("clientName", selectedClient.name);
                            if (selectedClient.email) {
                              handleFormChange(
                                "clientEmail",
                                selectedClient.email,
                              );
                            }
                            if (selectedClient.phone) {
                              handleFormChange(
                                "clientPhone",
                                selectedClient.phone,
                              );
                            }
                          }
                        }
                      }}
                      disabled={loadingClients || isProgressRestricted}
                    >
                      <SelectTrigger id="edit-client-select">
                        <SelectValue
                          placeholder={
                            loadingClients
                              ? "Loading clients..."
                              : "Select a client (optional)"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__create__">
                          Add new client…
                        </SelectItem>
                        {clients.map((client) => (
                          <SelectItem key={client.id} value={client.id}>
                            {client.name}{" "}
                            {client.email ? `(${client.email})` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="edit-client">
                        Client Name <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="edit-client"
                        value={editForm.clientName}
                        onChange={(e) => {
                          handleFormChange("clientName", e.target.value);
                          // If user manually types and it doesn't match selected client, clear clientId
                          const selectedClientId = editForm.clientId;
                          if (selectedClientId) {
                            const selectedClient = clients.find(
                              (c) => c.id === selectedClientId,
                            );
                            if (
                              selectedClient &&
                              selectedClient.name !== e.target.value
                            ) {
                              handleFormChange("clientId", null as any);
                            }
                          }
                        }}
                        placeholder="Enter client name"
                        className={
                          formErrors.clientName ? "border-red-500" : ""
                        }
                        disabled={!!editForm.clientId || isProgressRestricted}
                      />
                      {formErrors.clientName && (
                        <p className="text-sm text-red-500">
                          {formErrors.clientName}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-client-email">
                        Client Email <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="edit-client-email"
                        type="email"
                        value={editForm.clientEmail}
                        onChange={(e) =>
                          handleFormChange("clientEmail", e.target.value)
                        }
                        placeholder="client@example.com"
                        className={
                          formErrors.clientEmail ? "border-red-500" : ""
                        }
                        disabled={!!editForm.clientId || isProgressRestricted}
                      />
                      {formErrors.clientEmail && (
                        <p className="text-sm text-red-500">
                          {formErrors.clientEmail}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <PhoneInput
                      label={undefined}
                      value={editForm.clientPhone || ""}
                      onChange={(value) =>
                        handleFormChange("clientPhone", value)
                      }
                      placeholder="Enter client phone"
                      showFlags={true}
                      defaultCountry={defaultPhoneCountry}
                      autoDetectCountry={true}
                      showSuccessMessage={false}
                      error={formErrors.clientPhone}
                      disabled={!!editForm.clientId}
                    />
                  </div>
                </div>

                <Separator />

                {/* Site Address */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-5 w-5 text-blue-600" />
                    <h3 className="text-lg font-semibold">Site Address</h3>
                    <span className="text-red-500 text-sm">*</span>
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="edit-address"
                      className="text-sm font-medium"
                    >
                      Street Address <span className="text-red-500">*</span>
                    </Label>
                    <PlacesAutocomplete
                      value={editForm.locationAddress}
                      onChange={(value) =>
                        handleFormChange("locationAddress", value)
                      }
                      onPlaceSelect={handlePlaceSelect}
                      onLocationSelect={handleLocationSelect}
                      placeholder="123 Business Avenue, Suite 100"
                      disabled={
                        isSubmitting ||
                        hasWorkSessions ||
                        originalProjectStatus === "in_progress" ||
                        originalProjectStatus === "completed" ||
                        isProgressRestricted
                      }
                    />
                    {formErrors.locationAddress && (
                      <p className="text-sm text-red-500">
                        {formErrors.locationAddress}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label
                        htmlFor="edit-city"
                        className="text-sm font-medium"
                      >
                        City <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="edit-city"
                        value={editForm.locationCity}
                        onChange={(e) =>
                          handleFormChange("locationCity", e.target.value)
                        }
                        placeholder="New York"
                        className={
                          formErrors.locationCity ? "border-red-500" : ""
                        }
                        disabled={
                          isSubmitting ||
                          hasWorkSessions ||
                          originalProjectStatus === "in_progress" ||
                          originalProjectStatus === "completed" ||
                          isProgressRestricted
                        }
                      />
                      {formErrors.locationCity && (
                        <p className="text-sm text-red-500">
                          {formErrors.locationCity}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label
                        htmlFor="edit-state"
                        className="text-sm font-medium"
                      >
                        State
                      </Label>
                      <Input
                        id="edit-state"
                        value={editForm.locationState}
                        onChange={(e) =>
                          handleFormChange("locationState", e.target.value)
                        }
                        placeholder="NY"
                        className={
                          formErrors.locationState ? "border-red-500" : ""
                        }
                        disabled={
                          isSubmitting ||
                          hasWorkSessions ||
                          originalProjectStatus === "in_progress" ||
                          originalProjectStatus === "completed" ||
                          isProgressRestricted
                        }
                      />
                      {formErrors.locationState && (
                        <p className="text-sm text-red-500">
                          {formErrors.locationState}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-zip" className="text-sm font-medium">
                        ZIP Code
                      </Label>
                      <Input
                        id="edit-zip"
                        value={editForm.locationZip}
                        onChange={(e) =>
                          handleFormChange("locationZip", e.target.value)
                        }
                        placeholder="10001"
                        className={
                          formErrors.locationZip ? "border-red-500" : ""
                        }
                        disabled={
                          isSubmitting ||
                          hasWorkSessions ||
                          originalProjectStatus === "in_progress" ||
                          originalProjectStatus === "completed" ||
                          isProgressRestricted
                        }
                      />
                      {formErrors.locationZip && (
                        <p className="text-sm text-red-500">
                          {formErrors.locationZip}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="edit-landmark"
                      className="text-sm font-medium"
                    >
                      Landmark
                    </Label>
                    <Input
                      id="edit-landmark"
                      value={editForm.landmark}
                      onChange={(e) =>
                        handleFormChange("landmark", e.target.value)
                      }
                      placeholder="Near shopping mall, opposite to park, etc."
                      className={formErrors.landmark ? "border-red-500" : ""}
                      disabled={
                        isSubmitting ||
                        hasWorkSessions ||
                        originalProjectStatus === "in_progress" ||
                        originalProjectStatus === "completed" ||
                        isProgressRestricted
                      }
                    />
                    {formErrors.landmark && (
                      <p className="text-sm text-red-500">
                        {formErrors.landmark}
                      </p>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground">
                    Complete site address information is required for project
                    planning and documentation.
                  </p>

                  {hasWorkSessions && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                      <div className="flex items-start space-x-2">
                        <div className="flex-shrink-0">
                          <svg
                            className="h-5 w-5 text-amber-400"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </div>
                        <div className="flex-1">
                          <h3 className="text-sm font-medium text-amber-800">
                            Location Update Restricted
                          </h3>
                          <p className="text-sm text-amber-700 mt-1">
                            This project has {workSessionCount} work session
                            {workSessionCount !== 1 ? "s" : ""} recorded.
                            Location information cannot be updated to maintain
                            data integrity. Contact an administrator if this
                            change is necessary.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Location Picker Integration */}
                  <div className="space-y-4 pt-4 border-t">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-blue-600" />
                      <h5 className="text-md font-medium">
                        Exact Location & Radius
                      </h5>
                      {/* <span className="text-xs text-red-500">(Required)</span> */}
                    </div>

                    {/* Coordinates Input */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="edit-latitude" className="text-sm">
                          Latitude{" "}
                          <span className="text-gray-400">(Optional)</span>
                        </Label>
                        <Input
                          id="edit-latitude"
                          type="number"
                          step="any"
                          value={editForm.latitude ?? ""}
                          onChange={(e) =>
                            handleFormChange("latitude", e.target.value)
                          }
                          placeholder="0.000000"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-longitude" className="text-sm">
                          Longitude{" "}
                          <span className="text-gray-400">(Optional)</span>
                        </Label>
                        <Input
                          id="edit-longitude"
                          type="number"
                          step="any"
                          value={editForm.longitude ?? ""}
                          onChange={(e) =>
                            handleFormChange("longitude", e.target.value)
                          }
                          placeholder="0.000000"
                        />
                      </div>
                    </div>

                    {/* Radius Input */}
                    <div className="space-y-2">
                      <Label htmlFor="edit-radius" className="text-sm">
                        Project Radius (meters)
                      </Label>
                      <Input
                        id="edit-radius"
                        type="number"
                        min="1"
                        max="10000"
                        placeholder="100"
                        value={editForm.locationRadius || ""}
                        onChange={(e) => {
                          const radius = parseInt(e.target.value);
                          if (
                            !isNaN(radius) &&
                            radius >= 1 &&
                            radius <= 10000
                          ) {
                            handleFormChange("locationRadius", radius);
                          }
                        }}
                        disabled={hasWorkSessions}
                      />
                      <p className="text-xs text-muted-foreground">
                        Set the radius around the location for project scope
                        (1-10,000 meters)
                      </p>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2">
                      <Button
                        onClick={getCurrentLocation}
                        disabled={
                          isLocationLoading ||
                          hasWorkSessions ||
                          originalProjectStatus === "in_progress" ||
                          originalProjectStatus === "completed" ||
                          isProgressRestricted
                        }
                        className="border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground h-9 rounded-md px-3 flex-1"
                        style={
                          hasWorkSessions ||
                          originalProjectStatus === "in_progress" ||
                          originalProjectStatus === "completed"
                            ? { cursor: "not-allowed" }
                            : {}
                        }
                        type="button"
                      >
                        {isLocationLoading ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Navigation className="mr-2 h-4 w-4" />
                        )}
                        {isLocationLoading
                          ? "Getting Location..."
                          : "Use Current Location"}
                      </Button>
                      <Button
                        onClick={resetLocation}
                        disabled={
                          hasWorkSessions ||
                          originalProjectStatus === "in_progress" ||
                          originalProjectStatus === "completed" ||
                          isProgressRestricted
                        }
                        style={
                          hasWorkSessions ||
                          originalProjectStatus === "in_progress" ||
                          originalProjectStatus === "completed"
                            ? { cursor: "not-allowed" }
                            : {}
                        }
                        className="border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground h-9 rounded-md px-3"
                        type="button"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* Map Instructions */}
                    <div className="bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded-lg p-3">
                      <div className="flex items-start gap-2">
                        <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400 mt-0.5" />
                        <div className="text-sm">
                          <p className="font-medium text-blue-900 dark:text-foreground">
                            How to select location:
                          </p>
                          <ul className="text-blue-700 dark:text-muted-foreground mt-1 space-y-1">
                            <li>
                              • Click anywhere on the map above to set the exact
                              location
                            </li>
                            <li>
                              • Use "Current Location" to automatically detect
                              your position
                            </li>
                            <li>
                              • Manually enter coordinates in the fields above
                            </li>
                            <li>
                              • Adjust the radius to define the project area
                            </li>
                          </ul>
                        </div>
                      </div>
                    </div>

                    {/* Interactive Google Map */}
                    <div className="space-y-2">
                      <Label className="text-sm">Select Location on Map</Label>
                      <div
                        className={`relative ${hasWorkSessions || originalProjectStatus === "in_progress" || originalProjectStatus === "completed" || isProgressRestricted ? "opacity-50 pointer-events-none" : ""}`}
                      >
                        <GoogleMapPicker
                          latitude={
                            editForm.latitude
                              ? Number(editForm.latitude)
                              : undefined
                          }
                          longitude={
                            editForm.longitude
                              ? Number(editForm.longitude)
                              : undefined
                          }
                          radius={editForm.locationRadius || 100}
                          onLocationChange={(lat, lng) => {
                            if (
                              !hasWorkSessions &&
                              originalProjectStatus !== "in_progress" &&
                              originalProjectStatus !== "completed" &&
                              !isProgressRestricted
                            ) {
                              handleFormChange("latitude", lat);
                              handleFormChange("longitude", lng);
                            }
                          }}
                          onAddressChange={(address) => {
                            if (
                              !hasWorkSessions &&
                              originalProjectStatus !== "in_progress" &&
                              originalProjectStatus !== "completed" &&
                              !isProgressRestricted
                            ) {
                              handleFormChange("locationAddress", address);
                            }
                          }}
                          onRadiusChange={(newRadius) => {
                            if (
                              !hasWorkSessions &&
                              originalProjectStatus !== "in_progress" &&
                              originalProjectStatus !== "completed" &&
                              !isProgressRestricted
                            ) {
                              handleFormChange("locationRadius", newRadius);
                            }
                          }}
                          height="h-64"
                        />
                        {(hasWorkSessions ||
                          originalProjectStatus === "in_progress" ||
                          originalProjectStatus === "completed" ||
                          isProgressRestricted) && (
                          <div className="absolute inset-0 bg-gray-100 bg-opacity-50 flex items-center justify-center rounded-lg">
                            <div className="text-center">
                              <MapPin className="h-8 w-8 mx-auto text-gray-400 mb-2" />
                              <p className="text-sm text-gray-500 font-medium">
                                Location Update Restricted
                              </p>
                              <p className="text-xs text-gray-400">
                                {hasWorkSessions
                                  ? "Work sessions exist for this project"
                                  : isProgressRestricted
                                    ? `Project progress is ${projectProgress}%`
                                    : "Project is in progress or completed"}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Click anywhere on the map to set the project location
                        (address will be automatically filled)
                      </p>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Project Details */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Project Details</h3>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="edit-start-date">
                        Start Date <span className="text-red-500">*</span>
                      </Label>
                      <DatePicker
                        value={editForm.startDate ? new Date(editForm.startDate + "T12:00:00") : undefined}
                        onChange={(d) =>
                          handleFormChange("startDate", d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "")
                        }
                        disabled={
                          isSubmitting ||
                          originalProjectStatus === "in_progress" ||
                          originalProjectStatus === "completed" ||
                          isProgressRestricted
                            ? (_d: Date) => true
                            : undefined
                        }
                      />
                      {(originalProjectStatus === "in_progress" ||
                        originalProjectStatus === "completed" ||
                        isProgressRestricted) && (
                        <p className="text-xs text-amber-600">
                          {isProgressRestricted
                            ? `Start date cannot be modified (project progress: ${projectProgress}%)`
                            : "Start date cannot be modified for projects in progress or completed"}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-end-date">End Date</Label>
                      <DatePicker
                        value={editForm.endDate ? new Date(editForm.endDate + "T12:00:00") : undefined}
                        onChange={(d) =>
                          handleFormChange("endDate", d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "")
                        }
                        disabled={
                          isSubmitting ||
                          originalProjectStatus === "in_progress" ||
                          originalProjectStatus === "completed"
                            ? (_d: Date) => true
                            : editForm.startDate
                              ? (d) => d < new Date(editForm.startDate + "T00:00:00")
                              : undefined
                        }
                      />
                      {(originalProjectStatus === "in_progress" ||
                        originalProjectStatus === "completed") && (
                        <p className="text-xs text-amber-600">
                          End date cannot be modified for projects in progress
                          or completed
                        </p>
                      )}
                      {dateValidationError && (
                        <p className="text-sm text-red-500">
                          {dateValidationError}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="edit-budget">Budget</Label>
                      <Input
                        id="edit-budget"
                        type="number"
                        step="0.01"
                        min="0"
                        value={editForm.budget}
                        onKeyDown={(e) => {
                          if (["e", "E", "+", "-"].includes(e.key))
                            e.preventDefault();
                        }}
                        onChange={(e) => {
                          const value = e.target.value;
                          handleFormChange("budget", value);

                          // Update subtotal from budget
                          if (value && Number(value) > 0) {
                            const budgetNum = Number(value);
                            handleFormChange("subtotal", budgetNum as any);

                            // Recalculate discount and total if percentage is set
                            if (
                              editForm.discountType !== null &&
                              editForm.discountType !== undefined &&
                              editForm.discountType > 0
                            ) {
                              const discountAmount =
                                (budgetNum * editForm.discountType) / 100;
                              const newTotal = budgetNum - discountAmount;
                              handleFormChange(
                                "discountValue",
                                discountAmount as any,
                              );
                              handleFormChange(
                                "total",
                                (newTotal > 0 ? newTotal : 0) as any,
                              );
                            } else {
                              handleFormChange("total", budgetNum as any);
                            }
                          } else {
                            handleFormChange("subtotal", null as any);
                            handleFormChange("total", null as any);
                          }
                        }}
                        placeholder="0"
                        min="0"
                        className={formErrors.budget ? "border-red-500" : ""}
                      />
                      {formErrors.budget && (
                        <p className="text-sm text-red-500">
                          {formErrors.budget}
                        </p>
                      )}
                    </div>
                    <AddUserModal
                      open={isAddManagerOpen}
                      onClose={() => setIsAddManagerOpen(false)}
                      title="Add New Manager"
                      defaultRole="manager"
                      lockRole={true}
                      onUserCreated={async (newUser) => {
                        await fetchAvailableManagers()
                        handleFormChange("projectManagerId", newUser.id as any)
                      }}
                    />
                    <AddClientDialog
                      open={isAddClientOpen}
                      onOpenChange={setIsAddClientOpen}
                      onSuccess={(client) => {
                        setClients((prev) => [
                          {
                            id: client.id,
                            name: client.name,
                            email: client.email,
                            phone: client.phone,
                          },
                          ...prev,
                        ]);
                        handleFormChange("clientId", client.id as any);
                        handleFormChange("clientName", client.name);
                        handleFormChange("clientEmail", client.email || "");
                        handleFormChange("clientPhone", client.phone || "");
                      }}
                    />
                    <div className="space-y-2">
                      <Label htmlFor="edit-duration">
                        Estimated Duration (Days)
                      </Label>
                      <Input
                        id="edit-duration"
                        type="number"
                        value={
                          calculatedDuration !== null
                            ? calculatedDuration
                            : editForm.estimatedDuration
                        }
                        placeholder={
                          calculatedDuration !== null
                            ? calculatedDuration?.toString()
                            : "Auto-calculated"
                        }
                        readOnly
                        className={`bg-muted cursor-not-allowed ${formErrors.estimatedDuration ? "border-red-500" : ""}`}
                      />
                      <p className="text-xs text-muted-foreground">
                        {calculatedDuration !== null
                          ? `Calculated from start and end dates (${calculatedDuration} days)`
                          : "Duration will be calculated automatically when both start and end dates are selected"}
                      </p>
                      {formErrors.estimatedDuration && (
                        <p className="text-sm text-red-500">
                          {formErrors.estimatedDuration}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Pricing & Discount Section */}
                  <div className="space-y-4">
                    <h3 className="text-sm font-medium">Pricing & Discount</h3>

                    <div className="space-y-2">
                      <Label htmlFor="edit-subtotal">Subtotal</Label>
                      <Input
                        id="edit-subtotal"
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={(() => {
                          const budget = editForm.budget
                            ? Number(editForm.budget)
                            : 0;
                          const subtotal =
                            editForm.subtotal !== null &&
                            editForm.subtotal !== undefined
                              ? editForm.subtotal
                              : budget;
                          return subtotal > 0 ? String(subtotal) : "";
                        })()}
                        readOnly
                        className="bg-muted cursor-not-allowed"
                      />
                      <p className="text-xs text-muted-foreground">
                        Auto-calculated from Budget
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="edit-discount-percentage">
                          Discount Percentage (%)
                        </Label>
                        <Input
                          id="edit-discount-percentage"
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          placeholder="0.00"
                          value={(() => {
                            const discountPercentage = editForm.discountType;
                            const discountValue = editForm.discountValue;
                            const subtotal =
                              editForm.subtotal ||
                              (editForm.budget ? Number(editForm.budget) : 0);

                            // If percentage was last modified, use it directly
                            // If value was last modified, calculate percentage from value
                            const hasPercentage =
                              discountPercentage !== null &&
                              discountPercentage !== undefined &&
                              discountPercentage > 0;
                            const hasDiscountValue =
                              discountValue !== null &&
                              discountValue !== undefined &&
                              discountValue > 0;

                            let calculatedPercentage = discountPercentage;
                            // Only auto-calculate if value was last modified and percentage is not set
                            if (
                              lastModifiedDiscountField === "value" &&
                              !hasPercentage &&
                              hasDiscountValue &&
                              subtotal > 0 &&
                              discountValue > 0
                            ) {
                              calculatedPercentage =
                                (discountValue / subtotal) * 100;
                            }

                            return calculatedPercentage !== null &&
                              calculatedPercentage !== undefined
                              ? String(calculatedPercentage)
                              : "";
                          })()}
                          onChange={(e) => {
                            // Limit decimal places to 3
                            const limitedValue = limitDecimalPlaces(
                              e.target.value,
                            );
                            if (limitedValue !== e.target.value) {
                              e.target.value = limitedValue;
                            }

                            const numValue = limitedValue
                              ? Number(limitedValue)
                              : null;

                            // Validate: cannot exceed 100%
                            if (numValue !== null && numValue > 100) {
                              setFormErrors((prev) => ({
                                ...prev,
                                discountType:
                                  "Discount percentage cannot exceed 100%",
                              }));
                              return;
                            }

                            // Validate: max 3 decimal places
                            if (limitedValue && limitedValue.includes(".")) {
                              const decimalPart = limitedValue.split(".")[1];
                              if (decimalPart && decimalPart.length > 3) {
                                setFormErrors((prev) => ({
                                  ...prev,
                                  discountType:
                                    "Maximum 3 decimal places allowed",
                                }));
                                return;
                              }
                            }

                            // Clear any previous errors
                            setFormErrors((prev) => {
                              const newErrors = { ...prev };
                              delete newErrors.discountType;
                              return newErrors;
                            });

                            // Track that percentage was last modified
                            if (
                              numValue !== null &&
                              numValue !== undefined &&
                              numValue > 0
                            ) {
                              setLastModifiedDiscountField("percentage");
                            } else if (
                              numValue === null ||
                              numValue === undefined ||
                              numValue === 0
                            ) {
                              // Clear tracking if percentage is cleared
                              setLastModifiedDiscountField(null);
                            }

                            handleFormChange("discountType", numValue as any);

                            // Auto-calculate discount value and total when percentage is entered/changed
                            const currentSubtotal =
                              editForm.subtotal ||
                              (editForm.budget ? Number(editForm.budget) : 0);
                            if (
                              numValue !== null &&
                              numValue !== undefined &&
                              numValue > 0 &&
                              currentSubtotal > 0
                            ) {
                              const discountAmount =
                                (currentSubtotal * numValue) / 100;
                              const newTotal = currentSubtotal - discountAmount;
                              handleFormChange(
                                "discountValue",
                                discountAmount as any,
                              );
                              handleFormChange(
                                "total",
                                (newTotal > 0 ? newTotal : 0) as any,
                              );
                            } else {
                              handleFormChange("discountValue", null as any);
                              handleFormChange("total", currentSubtotal as any);
                            }
                          }}
                        />
                        {(() => {
                          const hasPercentage =
                            editForm.discountType !== null &&
                            editForm.discountType !== undefined &&
                            editForm.discountType > 0;
                          const hasDiscountValue =
                            editForm.discountValue !== null &&
                            editForm.discountValue !== undefined &&
                            editForm.discountValue > 0;
                          return (
                            !hasPercentage &&
                            hasDiscountValue &&
                            lastModifiedDiscountField === "value"
                          );
                        })() && (
                          <p className="text-xs text-muted-foreground">
                            Auto-calculated from discount value
                          </p>
                        )}
                        {formErrors.discountType && (
                          <p className="text-sm text-red-600 mt-1">
                            {formErrors.discountType}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="edit-discount-value">
                          Discount Value
                        </Label>
                        <Input
                          id="edit-discount-value"
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          value={(() => {
                            const discountPercentage = editForm.discountType;
                            const subtotal =
                              editForm.subtotal ||
                              (editForm.budget ? Number(editForm.budget) : 0);
                            const currentDiscountValue = editForm.discountValue;

                            // If percentage was last modified, calculate value from percentage
                            // If value was last modified, use it directly
                            const hasPercentage =
                              discountPercentage !== null &&
                              discountPercentage !== undefined &&
                              discountPercentage > 0;

                            let discountValue = currentDiscountValue;
                            // Only auto-calculate if percentage was last modified
                            if (
                              lastModifiedDiscountField === "percentage" &&
                              hasPercentage &&
                              discountPercentage > 0 &&
                              subtotal > 0
                            ) {
                              discountValue =
                                (subtotal * discountPercentage) / 100;
                            }

                            return discountValue !== null &&
                              discountValue !== undefined
                              ? String(discountValue)
                              : "";
                          })()}
                          onChange={(e) => {
                            // Limit decimal places to 3
                            const limitedValue = limitDecimalPlaces(
                              e.target.value,
                            );
                            if (limitedValue !== e.target.value) {
                              e.target.value = limitedValue;
                            }

                            const numValue = limitedValue
                              ? Number(limitedValue)
                              : null;

                            // Validate: max 3 decimal places
                            if (limitedValue && limitedValue.includes(".")) {
                              const decimalPart = limitedValue.split(".")[1];
                              if (decimalPart && decimalPart.length > 3) {
                                setFormErrors((prev) => ({
                                  ...prev,
                                  discountValue:
                                    "Maximum 3 decimal places allowed",
                                }));
                                return;
                              }
                            }

                            // Validate: check if calculated percentage exceeds 100%
                            const currentSubtotal =
                              editForm.subtotal ||
                              (editForm.budget ? Number(editForm.budget) : 0);
                            if (
                              numValue !== null &&
                              numValue !== undefined &&
                              numValue > 0 &&
                              currentSubtotal > 0
                            ) {
                              const calculatedPercentage =
                                (numValue / currentSubtotal) * 100;

                              if (calculatedPercentage > 100) {
                                setFormErrors((prev) => ({
                                  ...prev,
                                  discountValue:
                                    "Discount value results in a percentage greater than 100%",
                                }));
                                return;
                              }
                            }

                            // Clear any previous errors
                            setFormErrors((prev) => {
                              const newErrors = { ...prev };
                              delete newErrors.discountValue;
                              return newErrors;
                            });

                            // Track that discount value was last modified
                            if (
                              numValue !== null &&
                              numValue !== undefined &&
                              numValue > 0
                            ) {
                              setLastModifiedDiscountField("value");
                            } else if (
                              numValue === null ||
                              numValue === undefined ||
                              numValue === 0
                            ) {
                              // Clear tracking if discount value is cleared
                              setLastModifiedDiscountField(null);
                            }

                            handleFormChange("discountValue", numValue as any);

                            // Auto-calculate percentage and total when discount value is entered/changed
                            if (
                              numValue !== null &&
                              numValue !== undefined &&
                              numValue > 0 &&
                              currentSubtotal > 0
                            ) {
                              const calculatedPercentage =
                                (numValue / currentSubtotal) * 100;
                              const newTotal = currentSubtotal - numValue;
                              // Update percentage in form state so it shows as calculated
                              handleFormChange(
                                "discountType",
                                calculatedPercentage as any,
                              );
                              handleFormChange(
                                "total",
                                (newTotal > 0 ? newTotal : 0) as any,
                              );
                            } else {
                              handleFormChange("discountType", null as any);
                              handleFormChange("total", currentSubtotal as any);
                            }
                          }}
                        />
                        {(() => {
                          const hasPercentage =
                            editForm.discountType !== null &&
                            editForm.discountType !== undefined &&
                            editForm.discountType > 0;
                          const hasDiscountValue =
                            editForm.discountValue !== null &&
                            editForm.discountValue !== undefined &&
                            editForm.discountValue > 0;
                          return (
                            hasPercentage &&
                            hasDiscountValue &&
                            lastModifiedDiscountField === "percentage"
                          );
                        })() && (
                          <p className="text-xs text-muted-foreground">
                            Auto-calculated from percentage
                          </p>
                        )}
                        {formErrors.discountValue && (
                          <p className="text-sm text-red-600 mt-1">
                            {formErrors.discountValue}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="edit-total">Total (After Discount)</Label>
                      <Input
                        id="edit-total"
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={(() => {
                          const subtotal =
                            editForm.subtotal ||
                            (editForm.budget ? Number(editForm.budget) : 0);
                          const discountPercentage = editForm.discountType;
                          let totalValue = editForm.total;

                          if (subtotal > 0) {
                            if (
                              discountPercentage !== null &&
                              discountPercentage !== undefined &&
                              discountPercentage > 0
                            ) {
                              const discountAmount =
                                (subtotal * discountPercentage) / 100;
                              totalValue = subtotal - discountAmount;
                              if (totalValue < 0) totalValue = 0;
                            } else {
                              totalValue = subtotal;
                            }
                          }

                          return totalValue !== null && totalValue !== undefined
                            ? String(totalValue)
                            : "";
                        })()}
                        readOnly
                        className="bg-muted cursor-not-allowed"
                      />

                      {(() => {
                        const subtotal = editForm.subtotal || (editForm.budget ? Number(editForm.budget) : 0);
                        const discountPercentage = editForm.discountType;
                        let totalVal = editForm.total;
                        if (subtotal > 0) {
                          if (discountPercentage !== null && discountPercentage !== undefined && discountPercentage > 0) {
                            const discountAmount = (subtotal * discountPercentage) / 100;
                            totalVal = subtotal - discountAmount;
                            if (totalVal < 0) totalVal = 0;
                          } else {
                            totalVal = subtotal;
                          }
                        }
                        const curr = (editForm.currency || "INR").toUpperCase();
                        const isIndia = ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase());
                        const taxRate = Number(taxConfig?.taxRateDefault || 0);
                        const hasTax = isIndia && curr === "INR" && taxRate > 0 && totalVal > 0;
                        const taxAmt = hasTax ? Math.round(totalVal * (taxRate / 100) * 100) / 100 : 0;
                        if (!hasTax) return null;
                        return (
                          <div className="mt-1 rounded-md border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-2 text-xs space-y-0.5">
                            <div className="flex justify-between text-muted-foreground">
                              <span>Pre-tax</span>
                              <span>{formatCurrencyShortFor(totalVal, editForm.currency)}</span>
                            </div>
                            <div className="flex justify-between text-amber-700 dark:text-amber-400">
                              <span>{taxConfig?.taxType || "GST"} ({taxRate}%)</span>
                              <span>+{formatCurrencyShortFor(taxAmt, editForm.currency)}</span>
                            </div>
                            <div className="flex justify-between font-semibold text-foreground border-t border-amber-200 dark:border-amber-800 pt-0.5">
                              <span>Total incl. {taxConfig?.taxType || "GST"}</span>
                              <span>{formatCurrencyShortFor(totalVal + taxAmt, editForm.currency)}</span>
                            </div>
                          </div>
                        );
                      })()}
                      <p className="text-xs text-muted-foreground">
                        Auto-calculated from subtotal and discount
                      </p>
                    </div>
                  </div>

                </div>

                <Separator />

                {/* Additional Options */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Additional Options</h3>
                  <div className="space-y-3">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="edit-permits"
                        checked={editForm.requiresPermit}
                        onCheckedChange={(checked: boolean) =>
                          handleFormChange("requiresPermit", checked)
                        }
                      />
                      <Label htmlFor="edit-permits">
                        Requires building permits
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="edit-existing"
                        checked={editForm.hasExistingSystem}
                        onCheckedChange={(checked: boolean) =>
                          handleFormChange("hasExistingSystem", checked)
                        }
                      />
                      <Label htmlFor="edit-existing">
                        Has existing HVAC system
                      </Label>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-notes">Additional Notes</Label>
                    <Textarea
                      id="edit-notes"
                      value={editForm.notes}
                      onChange={(e) =>
                        handleFormChange("notes", e.target.value)
                      }
                      placeholder="Any special requirements or notes..."
                      rows={3}
                    />
                  </div>
                </div>
              </div>
            </div>
              <DialogFooter className="flex justify-end gap-2 border-t pt-4">
                <Button
                  className="w-24 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
                  onClick={() => setIsEditDialogOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button onClick={handleSaveEdit} disabled={isSubmitting}>
                  {isSubmitting && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Update
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Project</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{deletingProject?.name}"? This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex justify-end gap-2">
            <Button
              className="w-24 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
              onClick={() => setIsDeleteDialogOpen(false)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              className="w-24 bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleConfirmDelete}
              disabled={deleting}
            >
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Upgrade Modal */}
      <UpgradeModal
        isOpen={showUpgradeModalState}
        onClose={() => setShowUpgradeModalState(false)}
        featureName="Projects"
        currentCount={getCurrentCount(FeatureModule.PROJECTS)}
        limit={getLimit(FeatureModule.PROJECTS)}
        onUpgrade={() => {
          setShowUpgradeModalState(false);
          showUpgradeModal("Projects");
        }}
      />

      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        feature={FeatureModule.PROJECTS}
        action="create a new project"
      />

      {/* Bulk Upload Error Dialog */}
      <Dialog open={bulkErrorDialog} onOpenChange={setBulkErrorDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col bg-white dark:bg-card">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600 dark:text-red-400">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              Bulk Upload Failed — {bulkErrors.length} Error
              {bulkErrors.length !== 1 ? "s" : ""} Found
            </DialogTitle>
            <DialogDescription className="text-sm text-gray-600 dark:text-muted-foreground">
              {bulkErrorSummary}. Fix the issues listed below in your Excel file
              and re-upload.
            </DialogDescription>
          </DialogHeader>

          {/* Error list */}
          <div className="flex-1 overflow-y-auto border rounded-lg divide-y dark:border-border dark:divide-border">
            {Array.from(
              bulkErrors.reduce((map, e) => {
                if (!map.has(e.row)) map.set(e.row, []);
                map.get(e.row)!.push(e.message);
                return map;
              }, new Map<number, string[]>()),
            )
              .sort(([a], [b]) => a - b)
              .map(([row, messages]) => (
                <div key={row} className="px-4 py-3">
                  <p className="text-xs font-bold text-red-600 dark:text-red-400 mb-1">
                    Row {row}
                  </p>
                  <ul className="space-y-0.5">
                    {messages.map((msg, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-sm text-gray-700 dark:text-foreground"
                      >
                        <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-red-400 shrink-0 mt-1.5" />
                        {msg}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>

          {/* Red hint */}
          <div className="flex items-start gap-2 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 px-4 py-3 text-sm text-red-700 dark:text-red-400">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4 shrink-0 mt-0.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            Please download the error report, read each issue carefully, fix
            your Excel file, then re-upload.
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={() => setBulkErrorDialog(false)}
              className="w-full sm:w-auto"
            >
              Close
            </Button>
            <Button
              onClick={handleDownloadBulkErrors}
              className="w-full sm:w-auto gap-2 bg-red-600 hover:bg-red-700 text-white"
            >
              <Download className="h-4 w-4" />
              Download Error Report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Priority change confirmation — opens from the Priority column dropdown. */}
      <Dialog
        open={priorityChangeDialog.open}
        onOpenChange={(open) => {
          if (!open) closePriorityChangeDialog();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Project Priority</DialogTitle>
            <DialogDescription>
              {priorityChangeDialog.project && (
                <>
                  Change priority of{" "}
                  <span className="font-medium">
                    {priorityChangeDialog.project.name}
                  </span>{" "}
                  from{" "}
                  <span className="font-medium capitalize">
                    {priorityChangeDialog.project.priority}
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
            <Label htmlFor="project-priority-note">Note (optional)</Label>
            <Textarea
              id="project-priority-note"
              placeholder="Why is the priority changing?"
              value={priorityChangeNote}
              onChange={(e) => setPriorityChangeNote(e.target.value)}
              rows={3}
              maxLength={1000}
            />
          </div>
          <DialogFooter>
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
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
