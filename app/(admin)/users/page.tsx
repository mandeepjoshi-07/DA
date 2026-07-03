"use client";

import React, { useState, useEffect } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollableTable } from "@/components/ui/scrollable-table";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  MoreHorizontal,
  Search,
  UserPlus,
  Eye,
  Edit,
  RotateCcw,
  Trash2,
  Loader2,
  KeyRound,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  Upload,
  FolderKanban,
} from "lucide-react";
import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PasswordInput } from "@/components/ui/password-input";
import PhoneInput from "@/components/common/PhoneInput";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { userService, type User } from "@/lib/services/user.service";
import { useFeatureLimits } from "@/hooks/use-feature-limits";
import {
  FeatureModule,
  FeatureModulesDropdown,
} from "@/lib/enums/feature-module";
import { SYSTEM_ROLE_DEFAULTS, getDefaultPermissions } from "@/lib/constants/role-permissions";
import { useFormatting } from "@/lib/hooks/use-formatting";
import { Checkbox } from "@/components/ui/checkbox";
import {
  updateUserSchema,
  type UpdateUserFormData,
} from "@/lib/validations/user.validation";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { useAuth } from "@/contexts/AuthContext";
import { detectCountryFromPhone } from "@/lib/utils/phone-validation";
import { UpgradeModal } from "@/components/upgrade-modal";
import { PaginationControls } from "@/components/ui/pagination-controls";
import api from "@/lib/axios";
import { PageInfoTooltip } from "@/components/page-info-tooltip";
import { useSubscription } from "@/hooks/use-subscription";
import { PlanWarningDialog } from "@/components/plan-warning-dialog";
import { isSubscriptionActive } from "@/lib/utils/subscription-utils";
import { AddUserModal } from "@/components/common/AddUserModal";

function formatLastActive(val?: string | null) {
  if (!val || val === "Never") return "Never";
  const d = new Date(val);
  if (isNaN(d.getTime())) return val;
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
}

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const defaultPhoneCountry = currentUser?.phone ? detectCountryFromPhone(currentUser.phone) ?? undefined : undefined
  const { formatDate } = useFormatting();
  const { subscription } = useSubscription();
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [hasAnyUsers, setHasAnyUsers] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    password: "",
    confirm: "",
  });
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebounce(searchTerm, 500);
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [submitting, setSubmitting] = useState(false);
  const [templateLoading, setTemplateLoading] = useState(false);
  const [bulkUploadLoading, setBulkUploadLoading] = useState(false);
  const [bulkErrorDialog, setBulkErrorDialog] = useState(false);
  const [bulkErrors, setBulkErrors] = useState<Array<{ row: number; message: string }>>([]);
  const [bulkErrorSummary, setBulkErrorSummary] = useState("");

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [stats, setStats] = useState({
    totalUsers: 0,
    activeUsers: 0,
    suspendedUsers: 0,
    ownerUsers: 0,
    allUsersCount: 0,
    userLimit: null as number | null,
  });

  // Sorting states
  const [sortField, setSortField] = useState<keyof User | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  // Permissions state
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);

  // HrmsRoles for company-specific defaultPermissions override
  const [hrmsRoles, setHrmsRoles] = useState<
    { slug: string; defaultPermissions: string[] }[]
  >([]);

  useEffect(() => {
    fetch("/api/hrms/roles")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setHrmsRoles(d.data);
      })
      .catch(() => {});
  }, []);

  const getDefaultPermissionsForRole = (role: string): string[] => {
    if (!role) return [];
    // Company-specific HrmsRole defaultPermissions take priority over system defaults
    const hrmsRole = hrmsRoles.find((r) => r.slug === role);
    if (
      hrmsRole &&
      Array.isArray(hrmsRole.defaultPermissions) &&
      hrmsRole.defaultPermissions.length > 0
    ) {
      return hrmsRole.defaultPermissions;
    }
    return getDefaultPermissions(role);
  };

  // Feature limits
  const {
    canCreate,
    getRemainingCount,
    getLimit,
    getCurrentCount,
    showUpgradeModal,
    loading: limitsLoading,
  } = useFeatureLimits();
  const [showUpgradeModalState, setShowUpgradeModalState] = useState(false);

  // Handle add user button click with limit check
  const handleAddUserClick = async () => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true);
      return;
    }
    if (!(await canCreate(FeatureModule.MANAGEMENT))) {
      setShowUpgradeModalState(true);
      return;
    }
    setIsAddDialogOpen(true);
  };

  const handleDownloadTemplate = async () => {
    try {
      setTemplateLoading(true);
      const res = await fetch("/api/admin/users/template", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to download template");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "users_bulk_upload_template.xlsx";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Template downloaded");
    } catch {
      toast.error("Failed to download template");
    } finally {
      setTemplateLoading(false);
    }
  };

  const handleBulkUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const name = (file.name || "").toLowerCase();
    if (!name.endsWith(".xlsx") && !name.endsWith(".xls")) {
      toast.error("Please select an Excel file (.xlsx or .xls)");
      return;
    }

    if (!(await canCreate(FeatureModule.MANAGEMENT))) {
      setShowUpgradeModalState(true);
      return;
    }

    if (file.size > 500 * 1024) {
      toast.error("File must be under 500 KB");
      return;
    }

    try {
      setBulkUploadLoading(true);
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/admin/users/bulk-upload", {
        method: "POST",
        credentials: "include",
        body: formData,
      });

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

      const { created = 0, skipped = 0 } = data.data || {};
      toast.success(data.message || `Bulk upload complete: ${created} created, ${skipped} skipped.`);
      fetchUsers();
    } catch {
      toast.error("Bulk upload failed");
    } finally {
      setBulkUploadLoading(false);
    }
  };

  const handleDownloadBulkErrors = () => {
    const lines: string[] = [];
    lines.push("=".repeat(60));
    lines.push("  BULK UPLOAD ERROR REPORT — USERS");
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

  // Form for editing users
  const editForm = useForm<UpdateUserFormData>({
    resolver: zodResolver(updateUserSchema),
    mode: "onChange",
    defaultValues: {
      name: "",
      email: "",
      role: "",
      phone: "",
      department: "",
    },
  });

  // Reset to first page when search or filters change
  useEffect(() => {
    if (currentPage !== 1) {
      setCurrentPage(1);
    }
  }, [debouncedSearch, roleFilter, statusFilter]);

  // Fetch users on filters and pagination change
  useEffect(() => {
    fetchUsers();
  }, [debouncedSearch, roleFilter, statusFilter, currentPage, pageSize]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        pageSize: pageSize.toString(),
      });

      if (debouncedSearch.trim()) {
        params.append("search", debouncedSearch.trim());
      }

      if (roleFilter && roleFilter !== "all") {
        params.append("role", roleFilter);
      }

      if (statusFilter && statusFilter !== "all") {
        params.append("status", statusFilter);
      }

      const response = await api.get(`/api/admin/users?${params.toString()}`);

      if (response.status === 200 && response.data?.success) {
        const data = response.data;
        setUsers(data.data || []);
        const count = data.pagination?.totalCount || 0;
        setTotalCount(count);
        if (!debouncedSearch.trim() && roleFilter === "all" && statusFilter === "all") {
          setHasAnyUsers(count > 0);
        }
        setTotalPages(data.pagination?.totalPages || 0);
        setStats(
          data.stats || {
            totalUsers: 0,
            activeUsers: 0,
            suspendedUsers: 0,
            ownerUsers: 0,
            allUsersCount: 0,
            userLimit: null,
          },
        );
      } else {
        toast.error(response.data?.error || "Failed to fetch users.");
      }
    } catch (error: any) {
      console.error("Error fetching users:", error);

      // Handle specific error cases
      if (error?.response?.status === 401) {
        toast.error("Session expired - Please sign in again to continue.");
      } else if (error?.response?.status === 403) {
        toast.error("Access denied - You don't have permission to view users.");
      } else if (error?.response?.status >= 500) {
        toast.error(
          "Server error - The server is experiencing issues. Please try again later.",
        );
      } else {
        toast.error(
          error.response?.data?.error ||
            error.response?.data?.message ||
            "Failed to fetch users. Please try again.",
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handlePageSizeChange = (newPageSize: number) => {
    setPageSize(newPageSize);
    setCurrentPage(1); // Reset to first page when changing page size
  };

  const handleEditUser = async (data: UpdateUserFormData) => {
    if (!selectedUser) return;

    // Prevent admin users from changing users to super_admin role
    if (currentUser?.role === "admin" && data.role === "super_admin") {
      toast.error("You cannot change users to super admin role.");
      return;
    }

    try {
      setSubmitting(true);
      // Include permissions if role is not worker
      const userData = {
        ...data,
        permissions: data.role !== "worker" ? selectedPermissions : [],
      };
      const response: any = await userService.updateUser(
        selectedUser.id,
        userData,
      );

      if (response?.success) {
        setUsers((prev) =>
          prev.map((user) =>
            user.id === selectedUser.id
              ? { ...response.data.user, status: "Active" }
              : user,
          ),
        );
        setIsEditDialogOpen(false);
        setSelectedUser(null);
        editForm.reset();
        setSelectedPermissions([]);

        toast.success(
          response.message ||
            `${response.data.user.name}'s information has been updated.`,
        );
      } else {
        // Handle server-side error
        toast.error(
          response?.message ||
            response?.error ||
            "Failed to update user. Please try again.",
        );
      }
    } catch (error: any) {
      console.error("Error updating user:", error);

      // Handle specific error cases
      if (error?.response?.status === 404) {
        toast.error(
          error.response.data?.error ||
            "The user you're trying to update no longer exists.",
        );
      } else if (error?.response?.status === 400) {
        toast.error(
          error.response.data?.error ||
            "Please check the information provided.",
        );
      } else if (error?.response?.status === 403) {
        toast.error(
          error.response.data?.error ||
            "You don't have permission to update this user.",
        );
      } else {
        toast.error(
          error.response?.data?.error ||
            error.response?.data?.message ||
            "Failed to update user. Please try again.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!selectedUser) return;

    // Prevent admin users from deleting super_admin users
    if (currentUser?.role === "admin" && selectedUser.role === "super_admin") {
      toast.error("You cannot delete super admin users.");
      return;
    }

    try {
      setSubmitting(true);
      const response: any = await userService.deleteUser(selectedUser.id);

      if (response?.success) {
        setUsers((prev) => prev.filter((user) => user.id !== selectedUser.id));
        setIsDeleteDialogOpen(false);
        setSelectedUser(null);

        toast.success(
          response.message ||
            `${selectedUser.name} has been removed from the system.`,
        );
      } else {
        // Handle server-side error
        toast.error(
          response?.message ||
            response?.error ||
            "Failed to delete user. Please try again.",
        );
      }
    } catch (error: any) {
      console.error("Error deleting user:", error);

      // Handle specific error cases
      if (error?.response?.status === 404) {
        toast.error(
          error.response.data?.error ||
            "The user you're trying to delete no longer exists.",
        );
      } else if (error?.response?.status === 403) {
        toast.error(
          error.response.data?.error ||
            "You don't have permission to delete this user.",
        );
      } else if (error?.response?.status === 409) {
        toast.error(
          error.response.data?.error ||
            "This user cannot be deleted because they have related records.",
        );
      } else {
        toast.error(
          error.response?.data?.error ||
            error.response?.data?.message ||
            "Failed to delete user. Please try again.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (user: User) => {
    // Prevent admin users from resetting passwords for super_admin users
    if (currentUser?.role === "admin" && user.role === "super_admin") {
      toast.error("You cannot reset passwords for super admin users.");
      return;
    }

    try {
      const response: any = await userService.resetPassword(user.id);

      if (response?.success) {
        toast.success(
          response?.message ||
            `A password reset email has been sent to ${user.email}.`,
        );
      } else {
        // Handle server-side error
        toast.error(
          response?.message ||
            response?.error ||
            "Failed to send password reset email.",
        );
      }
    } catch (error: any) {
      console.error("Error resetting password:", error);

      // Handle specific error cases
      if (error?.response?.status === 404) {
        toast.error(error.response.data?.error || "The user no longer exists.");
      } else if (error?.response?.status === 403) {
        toast.error(
          error.response.data?.error ||
            "You don't have permission to reset this user's password.",
        );
      } else if (error?.response?.status === 429) {
        toast.error(
          error.response.data?.error ||
            "Please wait before requesting another password reset.",
        );
      } else {
        toast.error(
          error.response?.data?.error ||
            error.response?.data?.message ||
            "Failed to send password reset email. Please try again.",
        );
      }
    }
  };

  const openChangePassword = (user: User) => {
    setSelectedUser(user);
    setPasswordForm({ password: "", confirm: "" });
    setIsChangePasswordOpen(true);
  };

  const handleChangePassword = async () => {
    if (!selectedUser) return;

    const { password, confirm } = passwordForm;
    if (!password || password.length < 8) {
      toast.error("Invalid password - Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      toast.error("Passwords do not match - Please confirm the new password.");
      return;
    }

    try {
      setSubmitting(true);
      const response: any = await userService.changePassword(
        selectedUser.id,
        password,
      );

      if (response?.success) {
        toast.success(response?.message || "Password changed successfully");
        setIsChangePasswordOpen(false);
        setSelectedUser(null);
        setPasswordForm({ password: "", confirm: "" });
      } else {
        // Handle server-side error
        toast.error(
          response?.message || response?.error || "Failed to change password",
        );
      }
    } catch (error: any) {
      console.error("Error changing password:", error);

      // Handle specific error cases
      if (error?.response?.status === 404) {
        toast.error(error.response.data?.error || "The user no longer exists.");
      } else if (error?.response?.status === 403) {
        toast.error(
          error.response.data?.error ||
            "You don't have permission to change this user's password.",
        );
      } else if (error?.response?.status === 400) {
        toast.error(
          error.response.data?.error ||
            "The password does not meet the requirements.",
        );
      } else {
        toast.error(
          error.response?.data?.error ||
            error.response?.data?.message ||
            "Failed to change password. Please try again.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openViewDialog = (user: User) => {
    setSelectedUser(user);
    setIsViewDialogOpen(true);
  };

  const openEditDialog = (user: User) => {
    // Prevent admin users from editing super_admin users
    if (currentUser?.role === "admin" && user.role === "super_admin") {
      toast.error("You cannot edit super admin users.");
      return;
    }

    setSelectedUser(user);
    editForm.reset({
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone || "",
      department: user.department || "",
    });
    // Load existing permissions, but remove "Other" for all roles
    let permissions = user.permissions || [];
    
    // Fallback to defaults if none saved
    if (permissions.length === 0) {
      permissions = getDefaultPermissions(user.role);
    }
    
    setSelectedPermissions(permissions.filter((p) => p !== "OTHER"));
    setIsEditDialogOpen(true);
  };

  const openDeleteDialog = (user: User) => {
    setSelectedUser(user);
    setIsDeleteDialogOpen(true);
  };

  const getStatusBadge = (status: string) => {
    return status === "Active" ? (
      <Badge variant="default" className="bg-green-100 text-green-800">
        Active
      </Badge>
    ) : (
      <Badge variant="secondary">Inactive</Badge>
    );
  };

  const getRoleBadge = (role: string) => {
    const roleColors = {
      Admin: "bg-red-100 text-red-800",
      Manager: "bg-blue-100 text-blue-800",
      User: "bg-gray-100 text-gray-800",
      owner: "bg-purple-100 text-purple-800",
      admin: "bg-red-100 text-red-800",
      manager: "bg-blue-100 text-blue-800",
      technician: "bg-green-100 text-green-800",
      worker: "bg-orange-100 text-orange-800",
    };

    // Capitalize the role for display
    const capitalizedRole =
      role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();

    return (
      <Badge
        variant="secondary"
        className={
          roleColors[role as keyof typeof roleColors] ||
          "bg-gray-100 text-gray-800"
        }
      >
        {capitalizedRole}
      </Badge>
    );
  };

  // Sorting functions
  const handleSort = (field: keyof User) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  // Filter and sort users (client-side filtering only for security, search/role done server-side)
  const filteredAndSortedUsers = React.useMemo(() => {
    let filtered = users.filter((user: any) => {
      // If current user is admin, exclude super_admin users and current user
      if (currentUser?.role === "admin") {
        if (user.role === "super_admin" || user.id === currentUser.id) {
          return false;
        }
      }
      // Search and role filtering is now done server-side via API
      return true;
    });

    // Sorting
    if (sortField) {
      filtered.sort((a, b) => {
        let aValue: any = a[sortField];
        let bValue: any = b[sortField];

        // Handle nested objects and special cases
        if (sortField === "name") {
          aValue = a.name || `${a.firstName || ""} ${a.lastName || ""}`.trim();
          bValue = b.name || `${b.firstName || ""} ${b.lastName || ""}`.trim();
        }

        // Handle dates
        if (
          sortField === "lastActive" ||
          sortField === "lastLogin" ||
          sortField === "joinDate"
        ) {
          aValue = aValue ? new Date(aValue).getTime() : 0;
          bValue = bValue ? new Date(bValue).getTime() : 0;
        }

        // Convert to strings for comparison
        if (typeof aValue === "string") aValue = aValue.toLowerCase();
        if (typeof bValue === "string") bValue = bValue.toLowerCase();

        if (aValue < bValue) return sortDirection === "asc" ? -1 : 1;
        if (aValue > bValue) return sortDirection === "asc" ? 1 : -1;
        return 0;
      });
    }

    return filtered;
  }, [users, sortField, sortDirection, currentUser]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight">Users</h1>
            <PageInfoTooltip pageKey="users" />
          </div>
          <p className="text-muted-foreground">
            Manage user accounts and permissions
          </p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          {/* Download Template */}
          <Button
            variant="outline"
            onClick={handleDownloadTemplate}
            disabled={templateLoading}
          >
            {templateLoading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Download Template
          </Button>

          {/* Bulk Upload */}
          <label htmlFor="users-bulk-upload">
            <Button
              variant="outline"
              disabled={bulkUploadLoading}
              asChild
            >
              <span>
                {bulkUploadLoading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="mr-2 h-4 w-4" />
                )}
                Bulk Upload
              </span>
            </Button>
          </label>
          <input
            id="users-bulk-upload"
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={handleBulkUploadFile}
          />

          <div className="flex items-center gap-2">
            {stats.userLimit != null && (
              <span className={`text-xs font-medium px-2 py-1 rounded-full border ${stats.allUsersCount >= stats.userLimit ? "bg-red-50 text-red-600 border-red-200 dark:bg-red-950/30 dark:text-red-400 dark:border-red-800" : "bg-muted text-muted-foreground border-border"}`}>
                {stats.allUsersCount} / {stats.userLimit} users
              </span>
            )}
            <Button onClick={handleAddUserClick}>
              <UserPlus className="mr-2 h-4 w-4" />
              Add User
            </Button>
          </div>

          <AddUserModal
            open={isAddDialogOpen}
            onClose={() => setIsAddDialogOpen(false)}
            onUserCreated={() => fetchUsers()}
          />
        </div>
      </div>
      {hasAnyUsers && (
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search users..."
                  className="pl-9"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger className="w-full sm:w-[160px]">
                  <SelectValue placeholder="All Roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  {currentUser?.role !== "admin" && (
                    <SelectItem value="super_admin">Super Admin</SelectItem>
                  )}
                  {hrmsRoles.length > 0 ? (
                    hrmsRoles.map((r: any) => (
                      <SelectItem key={r.slug} value={r.slug}>
                        {r.name}
                      </SelectItem>
                    ))
                  ) : (
                    <>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="manager">Manager</SelectItem>
                      <SelectItem value="user">User</SelectItem>
                      <SelectItem value="technician">Technician</SelectItem>
                      <SelectItem value="worker">Associate</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-[140px]">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      ) : filteredAndSortedUsers.length === 0 ? (
        <div className="flex flex-1 items-center justify-center min-h-[400px]">
          <EmptyState
            icon={UserPlus}
            title="No users found"
            description={
              searchTerm || roleFilter !== "all" || statusFilter !== "all"
                ? "No users match your current filters. Try adjusting your search criteria."
                : "Get started by adding your first user to the system."
            }
          />
        </div>
      ) : (
        <Card>
          <CardContent>
            <ScrollableTable>
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => handleSort("name")}
                  >
                    <div className="flex items-center gap-2">
                      User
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
                    onClick={() => handleSort("role")}
                  >
                    <div className="flex items-center gap-2">
                      Role
                      {sortField === "role" ? (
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
                    onClick={() => handleSort("lastLogin")}
                  >
                    <div className="flex items-center gap-2">
                      Last Active
                      {sortField === "lastLogin" ? (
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
                  <TableHead className="text-center w-[100px]">Projects</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAndSortedUsers.map((user: any) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center space-x-3">
                        {/* <Avatar className="h-8 w-8">
                          <AvatarImage src={user.avatar || "/placeholder.svg"} alt={user.name || user.firstName} />
                          <AvatarFallback>
                            {(user.name || user.firstName || 'U')
                              ?.split(" ")
                              ?.map((n: any) => n[0])
                              ?.join("") || 'U'}
                          </AvatarFallback>
                        </Avatar> */}
                        <div>
                          <div className="font-medium">
                            {user.name ||
                              `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
                              "Unknown User"}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {user.email}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{getRoleBadge(user.role)}</TableCell>
                    <TableCell>{getStatusBadge(user.status)}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatLastActive(
                        (user as any).lastLogin || user.lastActive,
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      {(() => {
                        const clientName =
                          user.name ||
                          `${user.firstName || ""} ${user.lastName || ""}`.trim()
                        if (!clientName) return null
                        return (
                          <Link
                            href={`/projects?search=${encodeURIComponent(clientName)}`}
                            title={`View projects for ${clientName}`}
                            aria-label={`View projects for ${clientName}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                          >
                            <FolderKanban className="h-4 w-4" />
                          </Link>
                        )
                      })()}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0">
                            <span className="sr-only">Open menu</span>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Actions</DropdownMenuLabel>
                          <DropdownMenuItem
                            onClick={() => openViewDialog(user)}
                          >
                            <Eye className="mr-2 h-4 w-4" />
                            View profile
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => openEditDialog(user)}
                          >
                            <Edit className="mr-2 h-4 w-4" />
                            Edit user
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => handleResetPassword(user)}
                          >
                            <RotateCcw className="mr-2 h-4 w-4" />
                            Reset password
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => openChangePassword(user)}
                          >
                            <KeyRound className="mr-2 h-4 w-4" />
                            Change password
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-red-600"
                            onClick={() => openDeleteDialog(user)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete user
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </ScrollableTable>
            {totalPages > 1 && (
              <div className="mt-4">
                <PaginationControls
                  currentPage={currentPage}
                  totalPages={totalPages}
                  pageSize={pageSize}
                  totalItems={totalCount}
                  onPageChange={handlePageChange}
                  onPageSizeChange={handlePageSizeChange}
                />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* View User Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>User Profile</DialogTitle>
          </DialogHeader>
          {selectedUser && (
            <div className="grid gap-4 py-4">
              <div className="flex items-center space-x-4">
                {/* <Avatar className="h-16 w-16">
                  <AvatarImage src={selectedUser.avatar || "/placeholder.svg"} alt={selectedUser.name} />
                  <AvatarFallback className="text-lg">
                    {selectedUser.name
                      ?.split(" ")
                      ?.map((n) => n[0])
                      ?.join("") || 'U'}
                  </AvatarFallback>
                </Avatar> */}
                <div>
                  <h3 className="text-lg font-semibold">
                    {selectedUser.name ||
                      `${selectedUser.firstName || ""} ${selectedUser.lastName || ""}`.trim() ||
                      "Unknown User"}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {selectedUser.email}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium">Role</Label>
                  <p className="text-sm">{selectedUser.role}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Status</Label>
                  <p className="text-sm">{selectedUser.status}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Phone</Label>
                  <p className="text-sm">
                    {selectedUser.phone || "Not provided"}
                  </p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Department</Label>
                  <p className="text-sm">
                    {selectedUser.department || "Not assigned"}
                  </p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Join Date</Label>
                  <p className="text-sm">{formatDate(selectedUser.joinDate)}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Last Active</Label>
                  <p className="text-sm">
                    {formatLastActive(
                      selectedUser.lastLogin || selectedUser.lastActive,
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}
          {/* <DialogFooter>
            <Button variant="outline" onClick={() => setIsViewDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter> */}
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog
        open={isEditDialogOpen}
        onOpenChange={(open) => {
          setIsEditDialogOpen(open);
          if (!open) {
            editForm.reset();
            setSelectedPermissions([]);
          }
        }}
      >
        <DialogContent className="sm:max-w-[750px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            {/* <DialogDescription>Update user information and settings.</DialogDescription> */}
          </DialogHeader>
          <form
            onSubmit={editForm.handleSubmit(handleEditUser)}
            className="space-y-6"
          >
            {/* Basic Information Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-900 border-b pb-2">
                Basic Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-name">
                    Full Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="edit-name"
                    {...editForm.register("name")}
                    placeholder="Enter full name"
                    className={
                      editForm.formState.errors.name ? "border-red-500" : ""
                    }
                  />
                  {editForm.formState.errors.name && (
                    <p className="text-sm text-red-500">
                      {editForm.formState.errors.name.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-email">
                    Email <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="edit-email"
                    type="email"
                    {...editForm.register("email")}
                    placeholder="Enter email address"
                    className={
                      editForm.formState.errors.email ? "border-red-500" : ""
                    }
                  />
                  {editForm.formState.errors.email && (
                    <p className="text-sm text-red-500">
                      {editForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor="edit-role">
                    Role <span className="text-red-500">*</span>
                  </Label>
                  <Controller
                    control={editForm.control}
                    name="role"
                    render={({ field }) => (
                      <select
                        {...field}
                        onChange={(e) => {
                          field.onChange(e);
                          setSelectedPermissions(
                            getDefaultPermissionsForRole(e.target.value),
                          );
                        }}
                        className={`flex h-10 w-full rounded-md border px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 ${editForm.formState.errors.role ? "border-red-500" : "border-gray-300"} bg-white`}
                      >
                        <option value="">Select a role</option>
                        {currentUser?.role !== "admin" && (
                          <option value="super_admin">Super Admin</option>
                        )}
                        {hrmsRoles.length > 0 ? (
                          hrmsRoles.map((r: any) => (
                            <option key={r.slug} value={r.slug}>
                              {r.name}
                            </option>
                          ))
                        ) : (
                          <>
                            <option value="admin">Admin</option>
                            <option value="manager">Manager</option>
                            <option value="user">User</option>
                            <option value="technician">Technician</option>
                            <option value="worker">Associate</option>
                          </>
                        )}
                      </select>
                    )}
                  />
                  {editForm.formState.errors.role && (
                    <p className="text-sm text-red-500">
                      {editForm.formState.errors.role.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Controller
                    control={editForm.control}
                    name="phone"
                    render={({ field }) => (
                      <PhoneInput
                        label="Phone (Optional)"
                        value={field.value || ""}
                        onChange={field.onChange}
                        placeholder="Enter phone number"
                        error={editForm.formState.errors.phone?.message}
                        showFlags={true}
                        autoDetectCountry={true}
                        showSuccessMessage={false}
                        defaultCountry={
                          field.value
                            ? (detectCountryFromPhone(field.value) ?? defaultPhoneCountry)
                            : defaultPhoneCountry
                        }
                      />
                    )}
                  />
                </div>

                <div className="">
                  <Label htmlFor="edit-department">Department (Optional)</Label>
                  <Input
                    id="edit-department"
                    {...editForm.register("department")}
                    placeholder="Enter department"
                    className={`mt-0 ${editForm.formState.errors.department ? "border-red-500" : ""}`}
                  />
                  {editForm.formState.errors.department && (
                    <p className="text-sm text-red-500">
                      {editForm.formState.errors.department.message}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Permissions Section - hide for worker and super_admin */}
            {editForm.watch("role") &&
              editForm.watch("role") !== "worker" &&
              editForm.watch("role") !== "super_admin" && (
                <div className="space-y-3 border-t pt-4">
                  <div>
                    <Label className="text-base font-semibold">
                      Permissions
                    </Label>
                    <p className="text-xs text-muted-foreground mt-1">
                      Select the feature modules this user can access. Workers
                      do not have permission options.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 p-4 bg-gray-50 dark:bg-muted/20 border dark:border-border rounded-lg max-h-64 overflow-y-auto">
                    {FeatureModulesDropdown.filter((module) => {
                      // Remove "Other" permission for all roles
                      if (module.key === "OTHER") {
                        return false;
                      }
                      return true;
                    }).map((module) => (
                      <div
                        key={module.key}
                        className="flex items-center space-x-2 hover:bg-white dark:hover:bg-muted/50 p-2 rounded transition-colors"
                      >
                        <Checkbox
                          id={`edit-permission-${module.key}`}
                          checked={selectedPermissions.includes(module.key)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setSelectedPermissions([
                                ...selectedPermissions,
                                module.key,
                              ]);
                            } else {
                              setSelectedPermissions(
                                selectedPermissions.filter(
                                  (p) => p !== module.key,
                                ),
                              );
                            }
                          }}
                        />
                        <label
                          htmlFor={`edit-permission-${module.key}`}
                          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer flex-1"
                        >
                          {module.label}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsEditDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete User Confirmation Dialog */}
      <ConfirmDialog
        open={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleDeleteUser}
        title="Delete User"
        description={`This action cannot be undone. This will permanently delete ${selectedUser?.name}'s account and remove all of their data from our servers.`}
        confirmLabel="Delete User"
        loading={submitting}
      />

      {/* Change Password Dialog */}
      <Dialog
        open={isChangePasswordOpen}
        onOpenChange={(open) => {
          setIsChangePasswordOpen(open);
          if (!open) {
            setPasswordForm({ password: "", confirm: "" });
          }
        }}
      >
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Change Password</DialogTitle>
            <DialogDescription>
              Set a new password for {selectedUser?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <PasswordInput
                id="new-password"
                value={passwordForm.password}
                onValueChange={(value) =>
                  setPasswordForm({ ...passwordForm, password: value })
                }
                placeholder="Enter new password"
                showPasswordToggle={true}
                showValidation={true}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm Password</Label>
              <PasswordInput
                id="confirm-password"
                value={passwordForm.confirm}
                onValueChange={(value) =>
                  setPasswordForm({ ...passwordForm, confirm: value })
                }
                placeholder="Re-enter new password"
                showPasswordToggle={true}
                showValidation={false}
              />
              {passwordForm.confirm &&
                passwordForm.password !== passwordForm.confirm && (
                  <p className="text-sm text-red-500">Passwords do not match</p>
                )}
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsChangePasswordOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleChangePassword} disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Update Password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Upgrade Modal */}
      <UpgradeModal
        isOpen={showUpgradeModalState}
        onClose={() => setShowUpgradeModalState(false)}
        featureName="Users"
        currentCount={getCurrentCount(FeatureModule.MANAGEMENT)}
        limit={getLimit(FeatureModule.MANAGEMENT)}
        onUpgrade={() => {
          setShowUpgradeModalState(false);
          showUpgradeModal("Users");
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
        action="add a user"
      />
    </div>
  );
}
