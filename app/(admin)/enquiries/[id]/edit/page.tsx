"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { Textarea } from "@/components/ui/textarea";

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { ArrowLeft, Save } from "lucide-react";
import { toast } from "sonner";
import {
  updateEnquirySchema,
  type UpdateEnquiryInput,
} from "@/lib/validations/enquiry.validation";
import PhoneInput from "@/components/common/PhoneInput";
import api from "@/lib/axios";
import { usePreferences } from "@/lib/contexts/preferences-context";
import { CURRENCIES } from "@/lib/constants/preferences";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import { AddUserModal } from "@/components/common/AddUserModal"
import { useAuth } from "@/contexts/AuthContext";

interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export default function EditEnquiryPage() {
  const params = useParams();
  const router = useRouter();
  const enquiryId = params.id as string;

  const { preferences } = usePreferences();
  const { user: currentUser } = useAuth()
  const canAddUsers = currentUser?.role === "owner" || currentUser?.role === "super_admin" || (currentUser?.permissions ?? []).includes("MANAGEMENT")
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [followUpDate, setFollowUpDate] = useState<Date | undefined>();
  const [users, setUsers] = useState<User[]>([]);
  const [enquiryStatus, setEnquiryStatus] = useState<string>("");
  const [selectedCurrency, setSelectedCurrency] = useState("");
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [taxConfig, setTaxConfig] = useState<any>(null);

  const effectiveCurrency = selectedCurrency || preferences?.currency || "INR";
  const currencyObj = CURRENCIES.find(c => c.value === effectiveCurrency);
  const isIndia = ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase());
  const isINR = effectiveCurrency === "INR";
  const showTax = isIndia && isINR;
  const taxRate = showTax ? (taxConfig?.taxRateDefault || 0) : 0;

  const form = useForm({
    resolver: zodResolver(updateEnquirySchema),
    defaultValues: {
      id: enquiryId,
      clientName: "",
      clientEmail: "",
      clientPhone: "",
      clientCompany: "",
      clientAddress: "",
      projectType: "installation",
      projectDescription: "",
      budget: "",
      estimatedDuration: "",
      priority: "medium",
      status: "new",
      source: "website",
      notes: "",
      followUpDate: undefined,
      assignedToId: "unassigned",
    },
  });

  // Debug logs
  console.log("Enquiry ID:", enquiryId);
  console.log("Form errors:", form.formState.errors);
  console.log("Form is valid:", form.formState.isValid);

  useEffect(() => {
    if (enquiryId) {
      fetchEnquiry();
      fetchUsers();
    }
    api.get("/api/company/tax-config", { suppressErrorToast: true } as any)
      .then(r => { if (r.data.success) setTaxConfig(r.data.data) })
      .catch(() => {});
  }, [enquiryId]);

  const fetchEnquiry = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/api/enquiries/${enquiryId}`);

      if (response.data.success) {
        const enquiry = response.data.data;

        // Check if enquiry is cancelled - redirect if so
        if (enquiry.status?.toLowerCase() === "cancelled") {
          toast.error(
            "Cannot edit cancelled enquiries. You can only view them.",
          );
          router.push(`/enquiries/${enquiryId}`);
          return;
        }

        setEnquiryStatus(enquiry.status);
        setSelectedCurrency(enquiry.currency || "");
        form.reset({
          id: enquiry.id,
          clientName: enquiry.clientName,
          clientEmail: enquiry.clientEmail || "",
          clientPhone: enquiry.clientPhone || "",
          clientCompany: enquiry.clientCompany || "",
          clientAddress: enquiry.clientAddress || "",
          projectType: enquiry.projectType,
          projectDescription: enquiry.projectDescription || "",
          budget: enquiry.budget?.toString() || "",
          estimatedDuration: enquiry.estimatedDuration?.toString() || "",
          priority: enquiry.priority,
          status: enquiry.status,
          source: enquiry.source || "website",
          notes: enquiry.notes || "",
          followUpDate: enquiry.followUpDate || undefined,
          assignedToId: enquiry.assignedToId || "unassigned",
        });

        if (enquiry.followUpDate) {
          const date = new Date(enquiry.followUpDate);
          setFollowUpDate(date);
          form.setValue("followUpDate", date.toISOString());
        } else {
          setFollowUpDate(undefined);
          form.setValue("followUpDate", undefined);
        }
      } else {
        toast.error(response.data.error || "Failed to fetch enquiry");
        router.push("/enquiries");
      }
    } catch (error) {
      console.error("Error fetching enquiry:", error);
      toast.error("Failed to fetch enquiry details");
      router.push("/enquiries");
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await api.get("/api/users");
      if (response.data.success) {
        setUsers(response.data.data);
      }
    } catch (error) {
      console.error("Error fetching users:", error);
    }
  };

  const onSubmit = async (data: any) => {
    try {
      // Prevent submission if status is cancelled
      if (enquiryStatus?.toLowerCase() === "cancelled") {
        toast.error(
          "Cannot update cancelled enquiries. You can only view them.",
        );
        router.push(`/enquiries/${enquiryId}`);
        return;
      }

      setIsSubmitting(true);

      const payload: UpdateEnquiryInput = {
        ...data,
        budget:
          data.budget && data.budget !== ""
            ? parseFloat(data.budget)
            : undefined,
        estimatedDuration:
          data.estimatedDuration && data.estimatedDuration !== ""
            ? parseInt(data.estimatedDuration)
            : undefined,
        assignedToId:
          data.assignedToId === "unassigned" ? undefined : data.assignedToId,
        currency: effectiveCurrency,
      } as any;

      const response = await api.post(`/api/enquiries/${enquiryId}`, {
        action: "update",
        ...payload,
      });

      if (response.data.success) {
        toast.success("Enquiry updated successfully");
        router.push(`/enquiries`);
      } else {
        toast.error(response.data.error || "Failed to update enquiry");
      }
    } catch (error: any) {
      console.error("Error updating enquiry:", error);
      if (error.response?.data?.error) {
        toast.error(error.response.data.error);
      } else if (error.response?.data?.details) {
        toast.error(`Validation error: ${error.response.data.details}`);
      } else {
        toast.error("Failed to update enquiry");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading enquiry details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back Button - Above Heading */}
      <div className="space-y-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push(`/enquiries`)}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Enquiries
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Edit Enquiry</h1>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Form */}
            <div className="lg:col-span-2 space-y-6">
              {/* Client Information */}
              <Card>
                <CardHeader>
                  <CardTitle>Client Information</CardTitle>
                  <CardDescription>
                    Basic client contact details
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="clientName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Client Name <span className="text-red-500">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="Enter client name" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="clientEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Email Address{" "}
                            <span className="text-gray-400 text-xs">
                              (Optional)
                            </span>
                          </FormLabel>
                          <FormControl>
                            <Input
                              type="email"
                              placeholder="Enter email address"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                    <FormField
                      control={form.control}
                      name="clientPhone"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <PhoneInput
                              label="Phone Number"
                              required={true}
                              value={field.value || ""}
                              onChange={field.onChange}
                              placeholder="Enter phone number"
                              showFlags={true}
                              autoDetectCountry={true}
                              showSuccessMessage={false}
                              error={
                                form.formState.errors.clientPhone?.message as
                                  | string
                                  | undefined
                              }
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="clientCompany"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Company</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Enter company name"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="clientAddress"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Address</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Enter client address"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              {/* Project Information */}
              <Card>
                <CardHeader>
                  <CardTitle>Project Information</CardTitle>
                  <CardDescription>Details about the project</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Row 1: Project Type + Source */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="projectType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Project Type <span className="text-red-500">*</span></FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger className="bg-background border-border text-foreground">
                                <SelectValue placeholder="Select project type" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="bg-card border-border">
                              <SelectItem value="installation" className="text-foreground hover:bg-accent">New Installation</SelectItem>
                              <SelectItem value="replacement" className="text-foreground hover:bg-accent">System Replacement</SelectItem>
                              <SelectItem value="repair" className="text-foreground hover:bg-accent">Repair & Maintenance</SelectItem>
                              <SelectItem value="upgrade" className="text-foreground hover:bg-accent">System Upgrade</SelectItem>
                              <SelectItem value="inspection" className="text-foreground hover:bg-accent">Inspection & Assessment</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="source"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Source <span className="text-red-500">*</span></FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger className="bg-background border-border text-foreground">
                                <SelectValue placeholder="Select source" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="bg-card border-border">
                              <SelectItem value="website" className="text-foreground hover:bg-accent">Website</SelectItem>
                              <SelectItem value="referral" className="text-foreground hover:bg-accent">Referral</SelectItem>
                              <SelectItem value="cold_call" className="text-foreground hover:bg-accent">Cold Call</SelectItem>
                              <SelectItem value="email" className="text-foreground hover:bg-accent">Email</SelectItem>
                              <SelectItem value="phone" className="text-foreground hover:bg-accent">Phone</SelectItem>
                              <SelectItem value="social_media" className="text-foreground hover:bg-accent">Social Media</SelectItem>
                              <SelectItem value="other" className="text-foreground hover:bg-accent">Other</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="projectDescription"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Project Description</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Describe the project requirements" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Currency */}
                  <div className="space-y-1.5">
                    <Label>Currency</Label>
                    <Select value={effectiveCurrency} onValueChange={v => setSelectedCurrency(v)}>
                      <SelectTrigger className="bg-background border-border text-foreground">
                        <SelectValue placeholder="Select currency" />
                      </SelectTrigger>
                      <SelectContent className="bg-card border-border max-h-60 overflow-y-auto">
                        {CURRENCIES.map(c => (
                          <SelectItem key={c.value} value={c.value} className="text-foreground hover:bg-accent">
                            {c.code} ({c.symbol}) — {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Budget (full width) */}
                  <FormField
                    control={form.control}
                    name="budget"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Budget {currencyObj ? `(${currencyObj.symbol})` : ""}</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min="0"
                            placeholder="Enter budget amount"
                            value={field.value || ""}
                            onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : "")}
                            onKeyDown={(e) => { if (["e", "E", "+", "-"].includes(e.key)) e.preventDefault(); }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Tax breakdown — shown when INR + India tax config */}
                  {showTax && taxRate > 0 && (() => {
                    const budgetVal = parseFloat(form.watch("budget") as any) || 0;
                    if (!budgetVal) return null;
                    const taxAmt = Math.round(budgetVal * (taxRate / 100) * 100) / 100;
                    const total = budgetVal + taxAmt;
                    const sym = currencyObj?.symbol || "₹";
                    return (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 space-y-1.5 text-sm">
                        <div className="flex justify-between text-muted-foreground">
                          <span>Budget (Pre-tax)</span>
                          <span>{sym}{budgetVal.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-amber-700">
                          <span>{taxConfig?.taxType || "GST"} ({taxRate}%)</span>
                          <span>{sym}{taxAmt.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between font-semibold border-t border-amber-200 pt-1.5">
                          <span>Total (incl. {taxConfig?.taxType || "GST"})</span>
                          <span>{sym}{total.toLocaleString()}</span>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Duration */}
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="estimatedDuration"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Duration (days)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              min="1"
                              placeholder="Enter duration"
                              value={field.value || ""}
                              onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : "")}
                              onKeyDown={(e) => { if (["e", "E", "+", "-", "."].includes(e.key)) e.preventDefault(); }}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Additional Information */}
              <Card>
                <CardHeader>
                  <CardTitle>Additional Information</CardTitle>
                  <CardDescription>
                    Priority, status, and other details
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="priority"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Priority <span className="text-red-500">*</span>
                          </FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger className="bg-background border-border text-foreground">
                                <SelectValue placeholder="Select priority" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="bg-card border-border">
                              <SelectItem value="low" className="text-foreground hover:bg-accent">Low</SelectItem>
                              <SelectItem value="medium" className="text-foreground hover:bg-accent">Medium</SelectItem>
                              <SelectItem value="high" className="text-foreground hover:bg-accent">High</SelectItem>
                              <SelectItem value="urgent" className="text-foreground hover:bg-accent">Urgent</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="status"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Status <span className="text-red-500">*</span>
                          </FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger className="bg-background border-border text-foreground">
                                <SelectValue placeholder="Select status" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="bg-card border-border">
                              <SelectItem value="new" className="text-foreground hover:bg-accent">New</SelectItem>
                              <SelectItem value="in_progress" className="text-foreground hover:bg-accent">In Progress</SelectItem>
                              <SelectItem value="quoted" className="text-foreground hover:bg-accent">Quoted</SelectItem>
                              <SelectItem value="converted" className="text-foreground hover:bg-accent">Converted</SelectItem>
                              <SelectItem value="cancelled" className="text-foreground hover:bg-accent">Cancelled</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Add any additional notes"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Assignment */}
              <Card>
                <CardHeader>
                  <CardTitle>Assignment</CardTitle>
                  <CardDescription>
                    Assign enquiry to team member
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <FormField
                    control={form.control}
                    name="assignedToId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Assigned To</FormLabel>
                        <Select
                          value={field.value || ""}
                          onValueChange={(val) => {
                            if (val === "__add_new__") {
                              setShowAddUserModal(true)
                            } else {
                              field.onChange(val)
                            }
                          }}
                        >
                          <FormControl>
                            <SelectTrigger className="bg-background border-border text-foreground">
                              <SelectValue placeholder="Select assignee" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent className="bg-card border-border">
                            <SelectItem value="unassigned" className="text-foreground hover:bg-accent">Unassigned</SelectItem>
                            {users.map((user) => (
                              <SelectItem key={user.id} value={user.id} className="text-foreground hover:bg-accent">
                                {user.firstName} {user.lastName} ({user.email})
                              </SelectItem>
                            ))}
                            {canAddUsers && (
                              <SelectItem value="__add_new__" className="text-primary font-medium border-t mt-1 pt-2 hover:bg-accent">
                                + Add New User
                              </SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              {/* Follow-up Date */}
              <Card>
                <CardHeader>
                  <CardTitle>Follow-up</CardTitle>
                  <CardDescription>Schedule follow-up date</CardDescription>
                </CardHeader>
                <CardContent>
                  <FormField
                    control={form.control}
                    name="followUpDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Follow-up Date</FormLabel>
                        <FormControl>
                          <DatePicker
                            value={field.value ? new Date(field.value) : undefined}
                            onChange={(d) => {
                              setFollowUpDate(d);
                              field.onChange(d ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0).toISOString() : undefined);
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end space-x-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push(`/enquiries`)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  Updating...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  Update Enquiry
                </>
              )}
            </Button>
          </div>
        </form>
      </Form>

      <AddUserModal
        open={showAddUserModal}
        onClose={() => setShowAddUserModal(false)}
        onUserCreated={(newUser) => {
          setUsers((prev) => [...prev, newUser]);
          form.setValue("assignedToId", newUser.id);
        }}
      />
    </div>
  );
}
