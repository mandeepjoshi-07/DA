"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
import { ArrowLeft, Save, Send } from "lucide-react";
import { toast } from "sonner";
import {
  createEnquirySchema,
  type CreateEnquiryInput,
} from "@/lib/validations/enquiry.validation";
import api from "@/lib/axios";
import { usePreferences } from "@/lib/contexts/preferences-context";
import { DatePicker } from "@/components/ui/date-picker";
import { useFeatureLimits } from "@/hooks/use-feature-limits";
import { FeatureModule } from "@/lib/enums/feature-module";
import { UpgradeModal } from "@/components/upgrade-modal";
import PhoneInput from "@/components/common/PhoneInput";
import { CURRENCIES } from "@/lib/constants/preferences";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { detectCountryFromPhone } from "@/lib/utils/phone-validation";
import { AddUserModal } from "@/components/common/AddUserModal";

export default function NewEnquiryPage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [followUpDate, setFollowUpDate] = useState<Date | undefined>();
  const [users, setUsers] = useState([]) as any;
  const [selectedCurrency, setSelectedCurrency] = useState<string | null>(null);
  const [taxConfig, setTaxConfig] = useState<any>(null);
  const [showAddUserModal, setShowAddUserModal] = useState(false);

  // Company default unit system
  const { preferences } = usePreferences();
  const defaultUnitSystem = preferences?.unitSystem || "Imperial";
  const { user } = useAuth();
  const defaultPhoneCountry = user?.phone
    ? (detectCountryFromPhone(user.phone) ?? undefined)
    : undefined;
  const canAddUsers =
    user?.role === "owner" ||
    user?.role === "super_admin" ||
    (user?.permissions ?? []).includes("MANAGEMENT");

  // null = not yet chosen by user → use settings currency. Once user picks, use that.
  const effectiveCurrency = selectedCurrency ?? preferences?.currency ?? "INR";
  const currencyObj = CURRENCIES.find((c) => c.value === effectiveCurrency);
  const isIndia = ["india", "in"].includes(
    (taxConfig?.taxCountry || "").trim().toLowerCase(),
  );
  const isINR = effectiveCurrency === "INR";
  const showTax = isIndia && isINR;
  const taxRate = showTax ? taxConfig?.taxRateDefault || 0 : 0;

  // Feature limits
  const {
    canCreate,
    getCurrentCount,
    getLimit,
    showUpgradeModal,
    loading: limitsLoading,
  } = useFeatureLimits();
  const [showUpgradeModalState, setShowUpgradeModalState] = useState(false);

  useEffect(() => {
    fetchUsers();
    api
      .get("/api/company/tax-config", { suppressErrorToast: true } as any)
      .then((r) => {
        if (r.data.success) setTaxConfig(r.data.data);
      })
      .catch(() => {});
  }, []);

  // Check limits on mount
  useEffect(() => {
    const checkLimits = async () => {
      if (!limitsLoading && !(await canCreate(FeatureModule.ENQUIRIES))) {
        setShowUpgradeModalState(true);
      }
    };
    checkLimits();
  }, [limitsLoading, canCreate]);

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

  const form = useForm<CreateEnquiryInput>({
    resolver: zodResolver(createEnquirySchema as any),
    defaultValues: {
      clientName: "",
      clientEmail: "",
      clientPhone: "",
      clientCompany: "",
      clientAddress: "",
      projectType: "" as any,
      projectDescription: "",
      budget: "" as any,
      estimatedDuration: "" as any,
      priority: "medium",
      status: "new",
      source: "" as any,
      notes: "",
      followUpDate: undefined,
      assignedToId: "unassigned",
      unitSystem: "Imperial",
    },
  });


  const onSubmit = async (data: any) => {
    if (!(await canCreate(FeatureModule.ENQUIRIES))) {
      setShowUpgradeModalState(true);
      return;
    }

    try {
      setIsSubmitting(true);

      const payload = {
        ...data,
        budget: data.budget ? parseFloat(data.budget as any) : undefined,
        estimatedDuration: data.estimatedDuration
          ? parseInt(data.estimatedDuration)
          : undefined,
        followUpDate: followUpDate ? followUpDate.toISOString() : undefined,
        assignedToId:
          data.assignedToId === "unassigned" ? undefined : data.assignedToId,
        source: data.source || undefined,
        currency: effectiveCurrency,
      };

      const response = await api.post("/api/enquiries", payload);

      if (response.data.success) {
        toast.success("Enquiry created successfully");
        router.push("/enquiries");
      } else {
        throw new Error(response.data.error || "Failed to create enquiry");
      }
    } catch (error) {
      console.error("Error creating enquiry:", error);
      toast.error("Failed to create enquiry. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Back Button - Above Heading */}
      <div className="space-y-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push("/enquiries")}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Enquiries
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">New Enquiry</h1>
          <p className="text-muted-foreground">Create a new client enquiry</p>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Client Information */}
            <Card>
              <CardHeader>
                <CardTitle>Client Information</CardTitle>
                <CardDescription>
                  Basic client details and contact information
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="clientName"
                  render={({ field }) => (
                    <FormItem>
                      <label>
                        Client Name <span className="text-red-500">*</span>
                      </label>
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
                      <label>Email Address </label>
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
                          defaultCountry={defaultPhoneCountry}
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
                        <Input placeholder="Enter company name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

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
                <CardDescription>
                  Project details and requirements
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="projectType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Project Type <span className="text-red-500">*</span>
                      </FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger className="bg-background border-border text-foreground">
                            <SelectValue placeholder="Select project type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-card border-border">
                          <SelectItem
                            value="installation"
                            className="text-foreground hover:bg-accent"
                          >
                            New Installation
                          </SelectItem>
                          <SelectItem
                            value="replacement"
                            className="text-foreground hover:bg-accent"
                          >
                            System Replacement
                          </SelectItem>
                          <SelectItem
                            value="repair"
                            className="text-foreground hover:bg-accent"
                          >
                            Repair & Maintenance
                          </SelectItem>
                          <SelectItem
                            value="upgrade"
                            className="text-foreground hover:bg-accent"
                          >
                            System Upgrade
                          </SelectItem>
                          <SelectItem
                            value="inspection"
                            className="text-foreground hover:bg-accent"
                          >
                            Inspection & Assessment
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="projectDescription"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Project Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Describe the project requirements"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Currency */}
                <div className="space-y-1.5">
                  <Label>Currency</Label>
                  <Select
                    value={effectiveCurrency}
                    onValueChange={(v) => setSelectedCurrency(v)}
                  >
                    <SelectTrigger className="bg-background border-border text-foreground">
                      <SelectValue placeholder="Select currency" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border max-h-60 overflow-y-auto">
                      {CURRENCIES.map((c) => (
                        <SelectItem
                          key={c.value}
                          value={c.value}
                          className="text-foreground hover:bg-accent"
                        >
                          {c.code} ({c.symbol}) — {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {showTax && taxRate > 0 && (
                    <p className="text-xs text-amber-600">
                      {taxConfig?.taxType || "GST"} ({taxRate}%) will apply on
                      budget for INR
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="budget"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          Budget {currencyObj ? `(${currencyObj.symbol})` : ""}
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min="0"
                            placeholder="Enter budget"
                            {...field}
                            onChange={(e) =>
                              field.onChange(
                                e.target.value
                                  ? parseFloat(e.target.value)
                                  : undefined,
                              )
                            }
                            onKeyDown={(e) => {
                              if (["e", "E", "+", "-"].includes(e.key))
                                e.preventDefault();
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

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
                            {...field}
                            onChange={(e) =>
                              field.onChange(
                                e.target.value
                                  ? parseInt(e.target.value)
                                  : undefined,
                              )
                            }
                            onKeyDown={(e) => {
                              if (["e", "E", "+", "-", "."].includes(e.key))
                                e.preventDefault();
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Tax breakdown — shown when INR + India tax config */}
                {showTax &&
                  taxRate > 0 &&
                  (() => {
                    const budgetVal =
                      parseFloat(form.watch("budget") as any) || 0;
                    if (!budgetVal) return null;
                    const taxAmt =
                      Math.round(budgetVal * (taxRate / 100) * 100) / 100;
                    const total = budgetVal + taxAmt;
                    const sym = currencyObj?.symbol || "₹";
                    return (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 space-y-1.5 text-sm">
                        <div className="flex justify-between text-muted-foreground">
                          <span>Budget (Pre-tax)</span>
                          <span>
                            {sym}
                            {budgetVal.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between text-amber-700">
                          <span>
                            {taxConfig?.taxType || "GST"} ({taxRate}%)
                          </span>
                          <span>
                            {sym}
                            {taxAmt.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between font-semibold border-t border-amber-200 pt-1.5">
                          <span>
                            Total (incl. {taxConfig?.taxType || "GST"})
                          </span>
                          <span>
                            {sym}
                            {total.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    );
                  })()}

                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Priority</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger className="bg-background border-border text-foreground">
                            <SelectValue placeholder="Select priority" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-card border-border">
                          <SelectItem
                            value="low"
                            className="text-foreground hover:bg-accent"
                          >
                            Low
                          </SelectItem>
                          <SelectItem
                            value="medium"
                            className="text-foreground hover:bg-accent"
                          >
                            Medium
                          </SelectItem>
                          <SelectItem
                            value="high"
                            className="text-foreground hover:bg-accent"
                          >
                            High
                          </SelectItem>
                          <SelectItem
                            value="urgent"
                            className="text-foreground hover:bg-accent"
                          >
                            Urgent
                          </SelectItem>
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
                      <FormLabel>
                        Source <span className="text-red-500">*</span>
                      </FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger className="bg-background border-border text-foreground">
                            <SelectValue placeholder="Select source" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-card border-border">
                          <SelectItem
                            value="website"
                            className="text-foreground hover:bg-accent"
                          >
                            Website
                          </SelectItem>
                          <SelectItem
                            value="referral"
                            className="text-foreground hover:bg-accent"
                          >
                            Referral
                          </SelectItem>
                          <SelectItem
                            value="cold_call"
                            className="text-foreground hover:bg-accent"
                          >
                            Cold Call
                          </SelectItem>
                          <SelectItem
                            value="email"
                            className="text-foreground hover:bg-accent"
                          >
                            Email
                          </SelectItem>
                          <SelectItem
                            value="phone"
                            className="text-foreground hover:bg-accent"
                          >
                            Phone
                          </SelectItem>
                          <SelectItem
                            value="social_media"
                            className="text-foreground hover:bg-accent"
                          >
                            Social Media
                          </SelectItem>
                          <SelectItem
                            value="other"
                            className="text-foreground hover:bg-accent"
                          >
                            Other
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

              </CardContent>
            </Card>
          </div>

          {/* Additional Information */}
          <Card>
            <CardHeader>
              <CardTitle>Additional Information</CardTitle>
              <CardDescription>Notes and follow-up details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Add any additional notes or comments"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="followUpDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Follow-up Date</FormLabel>
                      <FormControl>
                        <DatePicker
                          value={followUpDate}
                          onChange={(d) => {
                            setFollowUpDate(d);
                            field.onChange(d ? d.toISOString() : undefined);
                          }}
                          disabled={(d) => {
                            const t = new Date();
                            t.setHours(0, 0, 0, 0);
                            return d < t;
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="assignedToId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Assign To</FormLabel>
                      <Select
                        value={field.value || ""}
                        onValueChange={(val) => {
                          if (val === "__add_new__") {
                            setShowAddUserModal(true);
                          } else {
                            field.onChange(val);
                          }
                        }}
                      >
                        <FormControl>
                          <SelectTrigger className="bg-background border-border text-foreground">
                            <SelectValue placeholder="Select assignee" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-card border-border">
                          <SelectItem
                            value="unassigned"
                            className="text-foreground hover:bg-accent"
                          >
                            Unassigned
                          </SelectItem>
                          {users.map((user: any) => (
                            <SelectItem
                              key={user.id}
                              value={user.id}
                              className="text-foreground hover:bg-accent"
                            >
                              {user.firstName} {user.lastName} ({user.email})
                            </SelectItem>
                          ))}
                          {canAddUsers && (
                            <SelectItem
                              value="__add_new__"
                              className="text-primary font-medium border-t mt-1 pt-2 hover:bg-accent"
                            >
                              + Add New User
                            </SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex items-center justify-end space-x-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/enquiries")}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Save className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" />
                  Add Enquiry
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
          setUsers((prev: any[]) => [...prev, newUser]);
          form.setValue("assignedToId", newUser.id);
        }}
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
    </div>
  );
}
