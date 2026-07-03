"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Plus,
  Loader2,
  CalendarDays,
  CheckCircle,
  XCircle,
  Clock,
  MessageSquare,
  Settings,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { PageInfoTooltip } from "@/components/page-info-tooltip";
import { useSubscription } from "@/hooks/use-subscription";
import { PlanWarningDialog } from "@/components/plan-warning-dialog";
import { isSubscriptionActive } from "@/lib/utils/subscription-utils";
import { useFormatting } from "@/lib/hooks/use-formatting";
import { DatePicker } from "@/components/ui/date-picker";

interface LeaveApplication {
  id: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  halfDay: boolean;
  reason: string | null;
  status: string;
  createdAt: string;
  attachment: string | null;
  clarificationRequest: string | null;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    employeeId: string | null;
    role: string;
  };
  leaveType: { id: string; name: string; code: string };
  approver: { id: string; firstName: string; lastName: string } | null;
}
interface LeaveType {
  id: string;
  name: string;
  code: string;
  maxDays: number;
}
interface LeaveBalance {
  leaveTypeId: string;
  leaveTypeName: string;
  leaveTypeCode: string;
  totalDays: number;
  usedDays: number;
  remainingDays: number;
}

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-700",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
  cancelled: "bg-gray-100 text-gray-600",
};

export default function LeavesPage() {
  const { user } = useAuth();
  const { subscription } = useSubscription();
  const { formatDate } = useFormatting();
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false);
  const [applications, setApplications] = useState<LeaveApplication[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [showApplyDialog, setShowApplyDialog] = useState(false);
  const [showApproveDialog, setShowApproveDialog] = useState(false);
  const [showBalanceDialog, setShowBalanceDialog] = useState(false);
  const [selectedApp, setSelectedApp] = useState<LeaveApplication | null>(null);
  const [saving, setSaving] = useState(false);

  const [applyForm, setApplyForm] = useState({
    leaveTypeId: "",
    startDate: "",
    endDate: "",
    reason: "",
    halfDay: false,
  });
  const [approveForm, setApproveForm] = useState({
    action: "approve",
    remarks: "",
  });
  const [balanceForm, setBalanceForm] = useState({
    userId: "",
    leaveTypeId: "",
    year: String(new Date().getFullYear()),
    totalDays: "",
  });
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);

  const isAdmin = ["admin", "super_admin"].includes(user?.role || "");
  const isManager = user?.role === "manager";
  const isHR = user?.role === "hr_admin";
  const canReview = isAdmin || isManager; // can approve/reject leaves
  const canManageBalance = ["admin", "hr_admin"].includes(user?.role || "");

  const fetchApplications = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      const res = await fetch(`/api/hrms/leaves?${params}`);
      const data = await res.json();
      if (data.success) setApplications(data.data);
    } catch {
      toast.error("Failed to load");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  const fetchLeaveTypes = async () => {
    const res = await fetch("/api/hrms/leave-types");
    const d = await res.json();
    if (d.success) setLeaveTypes(d.data);
  };

  const fetchBalances = async () => {
    const res = await fetch(`/api/hrms/leave-balances?userId=${user?.id}`);
    const d = await res.json();
    if (d.success) setBalances(d.data);
  };

  useEffect(() => {
    fetchLeaveTypes();
  }, []);
  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);
  useEffect(() => {
    if (user?.id) fetchBalances();
  }, [user?.id]);
  useEffect(() => {
    if (!isAdmin) return;
    fetch("/api/hrms/employees?limit=200")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setEmployees(d.data);
      });
  }, [isAdmin]);

  const handleApply = async () => {
    if (!isSubscriptionActive(subscription)) { setIsPlanWarningOpen(true); return; }
    if (!applyForm.leaveTypeId || !applyForm.startDate || !applyForm.endDate) {
      toast.error("Leave type, start date and end date are required");
      return;
    }
    if (!applyForm.reason?.trim()) {
      toast.error("Reason is required");
      return;
    }
    try {
      setSaving(true);
      const res = await fetch("/api/hrms/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(applyForm),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Leave application submitted");
        setShowApplyDialog(false);
        setApplyForm({
          leaveTypeId: "",
          startDate: "",
          endDate: "",
          reason: "",
          halfDay: false,
        });
        fetchApplications();
        fetchBalances();
      } else {
        toast.error(data.error || "Failed");
      }
    } catch {
      toast.error("Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async () => {
    if (!isSubscriptionActive(subscription)) { setIsPlanWarningOpen(true); return; }
    if (!selectedApp) return;
    try {
      setSaving(true);
      const res = await fetch(`/api/hrms/leaves/${selectedApp.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(approveForm),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        setShowApproveDialog(false);
        fetchApplications();
      } else {
        toast.error(data.error || "Failed");
      }
    } catch {
      toast.error("Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const handleBalanceSave = async () => {
    if (!isSubscriptionActive(subscription)) { setIsPlanWarningOpen(true); return; }
    if (!balanceForm.leaveTypeId || !balanceForm.totalDays) {
      toast.error("Leave type and total days required");
      return;
    }
    const targets = bulkMode
      ? selectedEmployees.length > 0
        ? selectedEmployees
        : employees.map((e) => e.id)
      : [balanceForm.userId];
    if (!bulkMode && !balanceForm.userId) {
      toast.error("Select an employee");
      return;
    }
    if (targets.length === 0) {
      toast.error("No employees selected");
      return;
    }

    try {
      setSaving(true);
      let success = 0;
      for (const uid of targets) {
        const res = await fetch("/api/hrms/leave-balances", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: uid,
            leaveTypeId: balanceForm.leaveTypeId,
            year: parseInt(balanceForm.year),
            totalDays: parseFloat(balanceForm.totalDays),
          }),
        });
        const d = await res.json();
        if (d.success) success++;
      }
      toast.success(
        `Balance updated for ${success} employee${success !== 1 ? "s" : ""}`,
      );
      setShowBalanceDialog(false);
      fetchBalances();
    } catch {
      toast.error("Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const stats = {
    pending: applications.filter((a) => a.status === "pending").length,
    approved: applications.filter((a) => a.status === "approved").length,
    rejected: applications.filter((a) => a.status === "rejected").length,
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">
              Leave Management
            </h1>
            <PageInfoTooltip pageKey="hrms" />
          </div>
          <p className="text-muted-foreground text-sm">
            Apply and manage leave requests
          </p>
        </div>
        <div className="flex gap-2">
          {canManageBalance && (
            <Button
              variant="outline"
              onClick={() => setShowBalanceDialog(true)}
            >
              <Settings className="h-4 w-4 mr-2" />
              Manage Balances
            </Button>
          )}
          <Button
            onClick={() => {
              setApplyForm({
                leaveTypeId: "",
                startDate: "",
                endDate: "",
                reason: "",
                halfDay: false,
              });
              setShowApplyDialog(true);
            }}
          >
            <Plus className="h-4 w-4 mr-2" />
            Apply Leave
          </Button>
        </div>
      </div>

      {/* Leave Balance Cards */}
      {balances.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {balances.map((b) => (
            <Card key={b.leaveTypeId}>
              <CardContent className="pt-4 pb-3">
                <p className="text-xs text-muted-foreground font-medium">
                  {b.leaveTypeName}
                </p>
                <p className="text-2xl font-bold text-primary">
                  {b.remainingDays}
                </p>
                <p className="text-xs text-muted-foreground">
                  {b.usedDays} used / {b.totalDays} total
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.pending}</p>
                <p className="text-xs text-muted-foreground">Pending</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.approved}</p>
                <p className="text-xs text-muted-foreground">Approved</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 rounded-lg">
                <XCircle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.rejected}</p>
                <p className="text-xs text-muted-foreground">Rejected</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-base">Leave Applications</CardTitle>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : applications.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <CalendarDays className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p>No leave applications found</p>
            </div>
          ) : (
            <ScrollableTable>
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Leave Type</TableHead>
                  <TableHead>From</TableHead>
                  <TableHead>To</TableHead>
                  <TableHead>Days</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Applied On</TableHead>
                  {canReview && <TableHead>Action</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {applications.map((app) => (
                  <TableRow key={app.id}>
                    <TableCell className="text-sm font-medium">
                      {app.user.firstName} {app.user.lastName}
                      {app.user.employeeId && (
                        <span className="text-xs text-muted-foreground ml-1">
                          ({app.user.employeeId})
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      <span className="ml-1 text-xs">{app.leaveType.name}</span>
                    </TableCell>
                    <TableCell className="text-sm">
                      {formatDate(app.startDate)}
                    </TableCell>
                    <TableCell className="text-sm">
                      {formatDate(app.endDate)}
                    </TableCell>
                    <TableCell className="text-sm font-medium">
                      {app.halfDay ? "½" : app.totalDays}
                      {app.clarificationRequest && (
                        <span title={app.clarificationRequest}>
                          <MessageSquare
                            className="h-3 w-3 inline ml-1 text-orange-500"
                          />
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${STATUS_STYLES[app.status] || ""}`}
                      >
                        {app.status}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(app.createdAt)}
                    </TableCell>
                    {canReview && (
                      <TableCell>
                        {app.status === "pending" &&
                          // Admin reviews only manager/admin applicants; Manager reviews only non-manager applicants
                          ((isAdmin &&
                            [
                              "admin",
                              "super_admin",
                              "manager",
                              "hr_admin",
                            ].includes(app.user.role)) ||
                            (isManager &&
                              ![
                                "admin",
                                "super_admin",
                                "manager",
                                "hr_admin",
                              ].includes(app.user.role))) && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedApp(app);
                                setApproveForm({
                                  action: "approve",
                                  remarks: "",
                                });
                                setShowApproveDialog(true);
                              }}
                            >
                              Review
                            </Button>
                          )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </ScrollableTable>
          )}
        </CardContent>
      </Card>

      {/* Apply Leave Dialog */}
      <Dialog open={showApplyDialog} onOpenChange={setShowApplyDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Apply for Leave</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Leave Type *</Label>
              <Select
                value={applyForm.leaveTypeId}
                onValueChange={(v) =>
                  setApplyForm({ ...applyForm, leaveTypeId: v })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select leave type" />
                </SelectTrigger>
                <SelectContent>
                  {leaveTypes.map((lt) => (
                    <SelectItem key={lt.id} value={lt.id}>
                      {lt.name}{" "}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>From Date *</Label>
                <DatePicker
                  value={applyForm.startDate ? new Date(applyForm.startDate + "T12:00:00") : undefined}
                  onChange={(d) => setApplyForm({ ...applyForm, startDate: d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "" })}
                />
              </div>
              <div className="space-y-1">
                <Label>To Date *</Label>
                <DatePicker
                  value={applyForm.endDate ? new Date(applyForm.endDate + "T12:00:00") : undefined}
                  onChange={(d) => setApplyForm({ ...applyForm, endDate: d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "" })}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="halfDay"
                checked={applyForm.halfDay}
                onCheckedChange={(v) =>
                  setApplyForm({ ...applyForm, halfDay: !!v })
                }
              />
              <label htmlFor="halfDay" className="text-sm cursor-pointer">
                Half Day
              </label>
            </div>
            <div className="space-y-1">
              <Label>Reason *</Label>
              <Textarea
                value={applyForm.reason}
                onChange={(e) =>
                  setApplyForm({ ...applyForm, reason: e.target.value })
                }
                placeholder="Reason for leave..."
                rows={3}
                className={
                  !applyForm.reason && applyForm.leaveTypeId
                    ? "border-red-400"
                    : ""
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowApplyDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleApply} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Submit Application
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approve/Reject/Clarify Dialog */}
      <Dialog open={showApproveDialog} onOpenChange={setShowApproveDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Review Leave Application</DialogTitle>
          </DialogHeader>
          {selectedApp && (
            <div className="space-y-4 py-2">
              <div className="bg-muted rounded-lg p-3 text-sm space-y-1">
                <p>
                  <span className="font-medium">Employee:</span>{" "}
                  {selectedApp.user.firstName} {selectedApp.user.lastName}
                </p>
                <p>
                  <span className="font-medium">Leave Type:</span>{" "}
                  {selectedApp.leaveType.name} ({selectedApp.leaveType.code})
                </p>
                <p>
                  <span className="font-medium">Duration:</span>{" "}
                  {formatDate(selectedApp.startDate)}{" "}
                  — {formatDate(selectedApp.endDate)}{" "}
                  (
                  {selectedApp.halfDay
                    ? "Half Day"
                    : `${selectedApp.totalDays} days`}
                  )
                </p>
                {selectedApp.reason && (
                  <p>
                    <span className="font-medium">Reason:</span>{" "}
                    {selectedApp.reason}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label>Action</Label>
                <Select
                  value={approveForm.action}
                  onValueChange={(v) =>
                    setApproveForm({ ...approveForm, action: v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="approve">Approve</SelectItem>
                    <SelectItem value="reject">Reject</SelectItem>
                    <SelectItem value="clarify">
                      Request Clarification
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>
                  {approveForm.action === "clarify"
                    ? "Clarification Request *"
                    : "Remarks (optional)"}
                </Label>
                <Textarea
                  value={approveForm.remarks}
                  onChange={(e) =>
                    setApproveForm({ ...approveForm, remarks: e.target.value })
                  }
                  placeholder={
                    approveForm.action === "clarify"
                      ? "What clarification do you need?"
                      : "Add remarks..."
                  }
                  rows={2}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowApproveDialog(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleApprove}
              disabled={saving}
              variant={
                approveForm.action === "reject" ? "destructive" : "default"
              }
            >
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {approveForm.action === "approve"
                ? "Approve"
                : approveForm.action === "reject"
                  ? "Reject"
                  : "Send Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manage Balances Dialog — Admin only */}
      <Dialog open={showBalanceDialog} onOpenChange={setShowBalanceDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Manage Leave Balance</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {/* Bulk or Single toggle */}
            <div className="flex gap-2">
              <Button
                size="sm"
                variant={bulkMode ? "outline" : "default"}
                onClick={() => {
                  setBulkMode(false);
                  setSelectedEmployees([]);
                }}
              >
                Single Employee
              </Button>
              <Button
                size="sm"
                variant={bulkMode ? "default" : "outline"}
                onClick={() => setBulkMode(true)}
              >
                Bulk (All / Selected)
              </Button>
            </div>

            {bulkMode ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Select Employees</Label>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-xs"
                    onClick={() =>
                      setSelectedEmployees(
                        selectedEmployees.length === employees.length
                          ? []
                          : employees.map((e) => e.id),
                      )
                    }
                  >
                    {selectedEmployees.length === employees.length
                      ? "Deselect All"
                      : "Select All"}
                  </Button>
                </div>
                <div className="border rounded-lg max-h-40 overflow-y-auto p-2 space-y-1">
                  {employees.map((e) => (
                    <label
                      key={e.id}
                      className="flex items-center gap-2 p-1.5 hover:bg-muted rounded cursor-pointer"
                    >
                      <Checkbox
                        checked={selectedEmployees.includes(e.id)}
                        onCheckedChange={(checked) =>
                          setSelectedEmployees((prev) =>
                            checked
                              ? [...prev, e.id]
                              : prev.filter((id) => id !== e.id),
                          )
                        }
                      />
                      <span className="text-sm">
                        {e.firstName} {e.lastName}
                      </span>
                      {e.employeeId && (
                        <span className="text-xs text-muted-foreground">
                          ({e.employeeId})
                        </span>
                      )}
                    </label>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  {selectedEmployees.length} employee
                  {selectedEmployees.length !== 1 ? "s" : ""} selected
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <Label>Employee *</Label>
                <Select
                  value={balanceForm.userId}
                  onValueChange={(v) =>
                    setBalanceForm({ ...balanceForm, userId: v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select employee" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.firstName} {e.lastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1">
              <Label>Leave Type *</Label>
              <Select
                value={balanceForm.leaveTypeId}
                onValueChange={(v) =>
                  setBalanceForm({ ...balanceForm, leaveTypeId: v })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select leave type" />
                </SelectTrigger>
                <SelectContent>
                  {leaveTypes.map((lt) => (
                    <SelectItem key={lt.id} value={lt.id}>
                      {lt.name} ({lt.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Year *</Label>
                <Input
                  type="number"
                  value={balanceForm.year}
                  onChange={(e) =>
                    setBalanceForm({ ...balanceForm, year: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Total Days *</Label>
                <Input
                  type="number"
                  step="0.5"
                  value={balanceForm.totalDays}
                  onChange={(e) =>
                    setBalanceForm({
                      ...balanceForm,
                      totalDays: e.target.value,
                    })
                  }
                  placeholder="e.g. 12"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowBalanceDialog(false)}
            >
              Close
            </Button>
            <Button onClick={handleBalanceSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {bulkMode
                ? `Save for ${selectedEmployees.length || "All"} Employees`
                : "Save Balance"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PlanWarningDialog open={isPlanWarningOpen} onOpenChange={setIsPlanWarningOpen} action="manage leaves" />
    </div>
  );
}
