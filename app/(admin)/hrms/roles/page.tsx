"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Pencil, Trash2, Users, Tag, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollableTable } from "@/components/ui/scrollable-table";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { PageInfoTooltip } from "@/components/page-info-tooltip";
import { useSubscription } from "@/hooks/use-subscription";
import { PlanWarningDialog } from "@/components/plan-warning-dialog";
import { isSubscriptionActive } from "@/lib/utils/subscription-utils";

const COLOR_OPTIONS = [
  { value: "gray", label: "Gray", cls: "bg-gray-100 text-gray-700" },
  { value: "blue", label: "Blue", cls: "bg-blue-100 text-blue-700" },
  { value: "green", label: "Green", cls: "bg-green-100 text-green-700" },
  { value: "yellow", label: "Yellow", cls: "bg-yellow-100 text-yellow-700" },
  { value: "orange", label: "Orange", cls: "bg-orange-100 text-orange-700" },
  { value: "red", label: "Red", cls: "bg-red-100 text-red-700" },
  { value: "pink", label: "Pink", cls: "bg-pink-100 text-pink-700" },
  { value: "purple", label: "Purple", cls: "bg-purple-100 text-purple-700" },
  { value: "indigo", label: "Indigo", cls: "bg-indigo-100 text-indigo-700" },
  { value: "teal", label: "Teal", cls: "bg-teal-100 text-teal-700" },
];

// All available FeatureModule permissions — same keys used by sidebar
const FEATURE_MODULES = [
  { key: "DASHBOARD", label: "Dashboard Management" },
  { key: "PROJECTS", label: "Project Management" },
  { key: "ENQUIRIES", label: "Enquiry Management" },
  { key: "FINANCIAL", label: "Financial Management" },
  { key: "OPERATIONS", label: "Operation Management" },
  { key: "MANAGEMENT", label: "User Management" },
  { key: "MOBILE_APP", label: "Mobile App Access" },
  { key: "WORKER_TRACKING", label: "Associate Tracking Management" },
  { key: "SUPPLIERS", label: "Supplier Management" },
  { key: "PURCHASE_ORDERS", label: "Purchase Orders" },
  { key: "RECEIVING", label: "Receiving Order" },
  { key: "INVENTORY", label: "Inventory Management" },
  { key: "MAINTENANCE", label: "Maintenance Management" },
  { key: "ACCOUNTS", label: "Accounts Management" },
  { key: "AI_ASSISTANT", label: "AI Assistant" },
  { key: "HRMS", label: "HRMS Management" },
];

export function getRoleColorClass(color: string) {
  return (
    COLOR_OPTIONS.find((c) => c.value === color)?.cls ??
    "bg-gray-100 text-gray-700"
  );
}

interface HrmsRole {
  id: string;
  name: string;
  slug: string;
  color: string;
  defaultPermissions: string[];
  createdAt: string;
}

const EMPTY_FORM = {
  name: "",
  color: "gray",
  defaultPermissions: [] as string[],
};

export default function RolesPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { subscription } = useSubscription();
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false);
  const isAdmin =
    user && ["admin", "super_admin", "hr_admin"].includes(user.role);

  useEffect(() => {
    if (user && !isAdmin) router.replace("/access-denied");
  }, [user, isAdmin, router]);

  const [roles, setRoles] = useState<HrmsRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editSlug, setEditSlug] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const fetchRoles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/hrms/roles");
      const data = await res.json();
      if (data.success) setRoles(data.data);
    } catch {
      toast.error("Failed to load roles");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRoles();
  }, [fetchRoles]);

  const openAdd = () => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true);
      return;
    }
    setEditId(null);
    setEditSlug(null);
    setForm(EMPTY_FORM);
    setOpen(true);
  };

  const openEdit = (r: HrmsRole) => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true);
      return;
    }
    setEditId(r.id);
    setEditSlug(r.slug);
    setForm({
      name: r.name,
      color: r.color,
      defaultPermissions: Array.isArray(r.defaultPermissions)
        ? r.defaultPermissions
        : [],
    });
    setOpen(true);
  };

  const isWorkerRole = editSlug === "worker";

  const togglePermission = (key: string) => {
    setForm((prev) => ({
      ...prev,
      defaultPermissions: prev.defaultPermissions.includes(key)
        ? prev.defaultPermissions.filter((p) => p !== key)
        : [...prev.defaultPermissions, key],
    }));
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error("Role name is required");
      return;
    }
    setSaving(true);
    try {
      let res, data;
      if (editId) {
        res = await fetch(`/api/hrms/roles/${editId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "update", ...form }),
        });
        data = await res.json();
      } else {
        res = await fetch("/api/hrms/roles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
        data = await res.json();
      }
      if (data.success) {
        toast.success(data.message ?? "Saved");
        setOpen(false);
        fetchRoles();
      } else {
        toast.error(data.error ?? "Failed to save");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true);
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch(`/api/hrms/roles/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete" }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Role deleted");
        setDeleteId(null);
        fetchRoles();
      } else {
        toast.error(data.error ?? "Failed to delete");
        setDeleteId(null);
      }
    } catch {
      toast.error("Network error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Tag className="h-6 w-6 text-indigo-600" />
            Roles / Departments
            <PageInfoTooltip pageKey="hrms" />
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage custom roles — these are used as departments in the employee
            module.
          </p>
        </div>
        <Button onClick={openAdd} className="gap-2">
          <Plus className="h-4 w-4" /> Add Role
        </Button>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <ScrollableTable>
            <Table className="min-w-[700px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Role / Department</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Color</TableHead>
                  <TableHead>Default Permissions</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-16 text-muted-foreground">
                      Loading roles…
                    </TableCell>
                  </TableRow>
                ) : roles.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-16 text-muted-foreground">
                      <Users className="h-8 w-8 mx-auto mb-2 opacity-30" />
                      No roles yet
                    </TableCell>
                  </TableRow>
                ) : (
                  roles.map((r, i) => (
                    <TableRow key={r.id} className="hover:bg-muted/50">
                      <TableCell className="text-xs text-muted-foreground">{i + 1}</TableCell>
                      <TableCell>
                        <Badge className={`${getRoleColorClass(r.color)} border-0`}>
                          {r.name}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-sm text-muted-foreground">
                        {r.slug}
                      </TableCell>
                      <TableCell>
                        <span className="capitalize text-sm text-muted-foreground">{r.color}</span>
                      </TableCell>
                      <TableCell>
                        {Array.isArray(r.defaultPermissions) && r.defaultPermissions.length > 0 ? (
                          <div className="flex items-center gap-1.5">
                            <ShieldCheck className="h-3.5 w-3.5 text-green-500 shrink-0" />
                            <span className="text-xs text-muted-foreground">
                              {r.defaultPermissions.length} permission{r.defaultPermissions.length !== 1 ? "s" : ""}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground italic">None set</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            className="p-1.5 rounded-md hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors"
                            onClick={() => openEdit(r)}
                            title="Edit"
                          >
                            <Pencil className="h-3.5 w-3.5 text-blue-400" />
                          </button>
                          <button
                            className="p-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                            onClick={() => setDeleteId(r.id)}
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-400" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </ScrollableTable>
        </CardContent>
      </Card>

      {/* Add / Edit Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editId ? "Edit Role" : "Add New Role"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-5 pt-2">
            {/* Name */}
            <div>
              <Label>
                Role Name <span className="text-red-500">*</span>
              </Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Site Engineer"
                className="mt-1"
              />
              {form.name && (
                <p className="text-xs text-gray-400 mt-1">
                  Slug:{" "}
                  <span className="font-mono">
                    {form.name
                      .trim()
                      .toLowerCase()
                      .replace(/\s+/g, "_")
                      .replace(/[^a-z0-9_]/g, "")}
                  </span>
                </p>
              )}
            </div>

            {/* Color */}
            <div>
              <Label>Badge Color</Label>
              <div className="grid grid-cols-5 gap-2 mt-2">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setForm({ ...form, color: c.value })}
                    className={`rounded-lg px-2 py-1.5 text-xs font-medium border-2 transition-all ${c.cls} ${
                      form.color === c.value
                        ? "border-gray-700 scale-105"
                        : "border-transparent"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Preview */}
            <div>
              <Label className="text-gray-500 text-xs">Preview</Label>
              <div className="mt-1">
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold ${getRoleColorClass(form.color)}`}
                >
                  {form.name || "Role Name"}
                </span>
              </div>
            </div>

            {/* Default Permissions */}
            <div>
              <div className="flex items-center gap-2 mb-1">
                <ShieldCheck className="h-4 w-4 text-indigo-500" />
                <Label>Default Permissions</Label>
              </div>
              {isWorkerRole ? (
                <div className="rounded-md border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-800">
                  Associate role uses the dedicated mobile associate panel for access.
                  Feature module permissions do not apply to associates and cannot
                  be set here.
                </div>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground mb-3">
                    These permissions are auto-filled when creating a user with
                    this role. Individual user permissions can still be changed
                    at the time of creation.
                  </p>
                  <div className="grid grid-cols-2 gap-2 border rounded-md p-3 max-h-56 overflow-y-auto">
                    {FEATURE_MODULES.map((mod) => (
                      <label
                        key={mod.key}
                        className="flex items-center gap-2 cursor-pointer hover:bg-muted rounded p-1"
                      >
                        <Checkbox
                          checked={form.defaultPermissions.includes(mod.key)}
                          onCheckedChange={() => togglePermission(mod.key)}
                        />
                        <span className="text-sm">{mod.label}</span>
                      </label>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {form.defaultPermissions.length === 0
                      ? "No permissions selected — users with this role will start with no access."
                      : `${form.defaultPermissions.length} permission(s) selected.`}
                  </p>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? "Saving…" : editId ? "Update" : "Create"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Role?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">
            This role will be permanently deleted. Employees with this role must
            be reassigned first.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={() => deleteId && handleDelete(deleteId)}
            >
              {deleting ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        action="add a role"
      />
    </div>
  );
}
