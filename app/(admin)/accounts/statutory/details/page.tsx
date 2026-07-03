"use client"

import { useState, useEffect } from "react"
import { Save, Loader2, Building, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { accountService } from "@/lib/services/account.service"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { useSubscription } from "@/hooks/use-subscription"
import { DatePicker } from "@/components/ui/date-picker"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"

export default function StatutoryDetailsPage() {
  const { subscription } = useSubscription()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    panNumber: "",
    cinNumber: "",
    gstin: "",
    gstRegistrationDate: "",
    gstStatus: "" as "" | "active" | "suspended" | "cancelled",
    gstJurisdiction: "",
    gstBusinessType: "" as "" | "regular" | "composition" | "unregistered",
    gstTaxLiability: "" as "" | "cgst_sgst" | "igst",
  })

  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      const res = await accountService.getStatutoryDetails()

      if (res.success && res.data) {
        const data = res.data
        setForm({
          panNumber: data.panNumber || "",
          cinNumber: data.cinNumber || "",
          gstin: data.gstin || "",
          gstRegistrationDate: data.gstRegistrationDate
            ? new Date(data.gstRegistrationDate).toISOString().split('T')[0]
            : "",
          gstStatus: data.gstStatus || "",
          gstJurisdiction: data.gstJurisdiction || "",
          gstBusinessType: data.gstBusinessType || "",
          gstTaxLiability: data.gstTaxLiability || "",
        })
      }
    } catch (error) {
      console.error("Error loading statutory details:", error)
      toast.error("Failed to load statutory details")
    } finally {
      setLoading(false)
    }
  }

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    // PAN validation (10 chars: ABCDE1234F)
    if (form.panNumber && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(form.panNumber.toUpperCase())) {
      newErrors.panNumber = "Invalid PAN format (e.g., ABCDE1234F)"
    }

    // CIN validation
    if (form.cinNumber && !/^[A-Z|L|U]{1}[0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/.test(form.cinNumber.toUpperCase())) {
      newErrors.cinNumber = "Invalid CIN format"
    }

    // GSTIN validation (15 chars)
    if (form.gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(form.gstin.toUpperCase())) {
      newErrors.gstin = "Invalid GSTIN format (15 characters, e.g., 27ABCDE1234F1Z5)"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async () => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    if (!validateForm()) {
      toast.error("Please fix validation errors")
      return
    }

    setSaving(true)
    try {
      const dataToSave: any = {
        panNumber: form.panNumber.trim() || null,
        cinNumber: form.cinNumber.trim() || null,
        gstin: form.gstin.trim() || null,
        gstRegistrationDate: form.gstRegistrationDate || null,
        gstStatus: form.gstStatus || null,
        gstJurisdiction: form.gstJurisdiction.trim() || null,
        gstBusinessType: form.gstBusinessType || null,
        gstTaxLiability: form.gstTaxLiability || null,
      }

      const res = await accountService.saveStatutoryDetails(dataToSave)
      if (res.success) {
        toast.success("Statutory details saved successfully")
        loadData()
      } else {
        toast.error(res.message || "Failed to save statutory details")
      }
    } catch (error: any) {
      console.error("Error saving statutory details:", error)
      toast.error(error.message || "Failed to save statutory details")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto py-6">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 py-3  flex-shrink-0">
      <div className="py-3  flex-shrink-0">
        <div className="flex items-center gap-2">
          <h1 className="text-lg md:text-xl font-semibold">Statutory Details</h1>
          <PageInfoTooltip pageKey="statutory" />
        </div>
        <p className="ttext-xs md:text-sm text-gray-600">Manage company GST, PAN, and CIN details</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* PAN/CIN Details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              PAN/CIN Details
            </CardTitle>
            <CardDescription>Company identification numbers</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>
                PAN Number
              </Label>
              <Input
                value={form.panNumber}
                onChange={(e) => {
                  const value = e.target.value.toUpperCase()
                  setForm({ ...form, panNumber: value })
                  if (errors.panNumber) {
                    setErrors({ ...errors, panNumber: "" })
                  }
                }}
                placeholder="ABCDE1234F"
                maxLength={10}
                className={errors.panNumber ? "border-red-500" : ""}
              />
              {errors.panNumber && <p className="text-sm text-red-500 mt-1">{errors.panNumber}</p>}
              <p className="text-xs text-muted-foreground mt-1">10 characters: 5 letters, 4 digits, 1 letter</p>
            </div>

            <div>
              <Label>
                CIN Number
              </Label>
              <Input
                value={form.cinNumber}
                onChange={(e) => {
                  const value = e.target.value.toUpperCase()
                  setForm({ ...form, cinNumber: value })
                  if (errors.cinNumber) {
                    setErrors({ ...errors, cinNumber: "" })
                  }
                }}
                placeholder="L12345AB1234ABC123456"
                maxLength={21}
                className={errors.cinNumber ? "border-red-500" : ""}
              />
              {errors.cinNumber && <p className="text-sm text-red-500 mt-1">{errors.cinNumber}</p>}
              <p className="text-xs text-muted-foreground mt-1">Corporate Identification Number</p>
            </div>
          </CardContent>
        </Card>

        {/* GST Details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building className="h-5 w-5" />
              GST Details
            </CardTitle>
            <CardDescription>GST registration and business information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>
                GSTIN
              </Label>
              <Input
                value={form.gstin}
                onChange={(e) => {
                  const value = e.target.value.toUpperCase()
                  setForm({ ...form, gstin: value })
                  if (errors.gstin) {
                    setErrors({ ...errors, gstin: "" })
                  }
                }}
                placeholder="27ABCDE1234F1Z5"
                maxLength={15}
                className={errors.gstin ? "border-red-500" : ""}
              />
              {errors.gstin && <p className="text-sm text-red-500 mt-1">{errors.gstin}</p>}
              <p className="text-xs text-muted-foreground mt-1">15 characters GST Identification Number</p>
            </div>

            <div>
              <Label>GST Registration Date</Label>
              <DatePicker
                value={form.gstRegistrationDate ? new Date(form.gstRegistrationDate + "T12:00:00") : undefined}
                onChange={(d) => setForm({ ...form, gstRegistrationDate: d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "" })}
              />
            </div>

            <div>
              <Label>GST Status</Label>
              <Select
                value={form.gstStatus || "none"}
                onValueChange={(value: any) => setForm({ ...form, gstStatus: value === "none" ? "" : value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>GST Jurisdiction</Label>
              <Input
                value={form.gstJurisdiction}
                onChange={(e) => setForm({ ...form, gstJurisdiction: e.target.value })}
                placeholder="State/Union Territory code"
              />
            </div>

            <div>
              <Label>Business Type</Label>
              <Select
                value={form.gstBusinessType || "none"}
                onValueChange={(value: any) => setForm({ ...form, gstBusinessType: value === "none" ? "" : value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select business type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="regular">Regular</SelectItem>
                  <SelectItem value="composition">Composition</SelectItem>
                  <SelectItem value="unregistered">Unregistered</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Tax Liability</Label>
              <Select
                value={form.gstTaxLiability || "none"}
                onValueChange={(value: any) => setForm({ ...form, gstTaxLiability: value === "none" ? "" : value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select tax liability" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="cgst_sgst">CGST + SGST</SelectItem>
                  <SelectItem value="igst">IGST</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button onClick={handleSubmit} disabled={saving} size="lg">
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              Save Statutory Details
            </>
          )}
        </Button>
      </div>

      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        action="save statutory details"
      />
    </div>
  )
}

