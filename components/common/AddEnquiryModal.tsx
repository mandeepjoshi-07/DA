"use client"

import { useState } from "react"
import { useForm, Controller } from "react-hook-form"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import PhoneInput from "@/components/common/PhoneInput"
import api from "@/lib/axios"
import { useAuth } from "@/contexts/AuthContext"
import { detectCountryFromPhone } from "@/lib/utils/phone-validation"

interface AddEnquiryModalProps {
  open: boolean
  onClose: () => void
  onEnquiryCreated: (enquiry: {
    id: string
    enquiryNumber: string
    clientName: string
    clientEmail: string
    clientPhone: string
    clientCompany: string
    clientAddress: string
    projectType: string
    status: string
    budget?: number
  }) => void
}

interface FormValues {
  clientName: string
  clientPhone: string
  projectType: string
  source: string
}

const PROJECT_TYPES = [
  { value: "installation", label: "New Installation" },
  { value: "replacement", label: "System Replacement" },
  { value: "repair", label: "Repair & Maintenance" },
  { value: "upgrade", label: "System Upgrade" },
  { value: "inspection", label: "Inspection & Assessment" },
]

const SOURCES = [
  { value: "website", label: "Website" },
  { value: "referral", label: "Referral" },
  { value: "cold_call", label: "Cold Call" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "social_media", label: "Social Media" },
  { value: "other", label: "Other" },
]


export function AddEnquiryModal({ open, onClose, onEnquiryCreated }: AddEnquiryModalProps) {
  const [submitting, setSubmitting] = useState(false)
  const { user } = useAuth()
  const defaultPhoneCountry = user?.phone ? detectCountryFromPhone(user.phone) ?? undefined : undefined

  const { register, handleSubmit, control, reset, formState: { errors } } = useForm<FormValues>({
    defaultValues: { clientName: "", clientPhone: "", projectType: "", source: "" },
  })

  const handleClose = () => {
    reset()
    onClose()
  }

  const onSubmit = async (data: FormValues) => {
    try {
      setSubmitting(true)
      const response = await api.post("/api/enquiries", {
        clientName: data.clientName,
        clientPhone: data.clientPhone,
        projectType: data.projectType,
        source: data.source,
        status: "new",
        priority: "medium",
      })
      if (response.data.success) {
        const created = response.data.data
        toast.success("Enquiry created successfully")
        onEnquiryCreated({
          id: created.id,
          enquiryNumber: created.enquiryNumber,
          clientName: created.clientName,
          clientEmail: created.clientEmail || "",
          clientPhone: created.clientPhone || "",
          clientCompany: created.clientCompany || "",
          clientAddress: created.clientAddress || "",
          projectType: created.projectType || "",
          status: created.status || "new",
          budget: created.budget ?? undefined,
        })
        handleClose()
      } else {
        toast.error(response.data?.error || "Failed to create enquiry")
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.error || "Failed to create enquiry")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) handleClose() }}>
      <DialogContent className="sm:max-w-[500px] flex flex-col p-0 gap-0">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <DialogTitle>Add New Enquiry</DialogTitle>
        </DialogHeader>

        {/* Body */}
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col flex-1 min-h-0">
          <div className="px-6 py-5 space-y-4">
            {/* Client Name */}
            <div className="space-y-1.5">
              <Label>Client Name <span className="text-red-500">*</span></Label>
              <Input
                {...register("clientName", { required: "Client name is required" })}
                placeholder="Enter client name"
                className={errors.clientName ? "border-red-500" : ""}
              />
              {errors.clientName && <p className="text-sm text-red-500">{errors.clientName.message}</p>}
            </div>

            {/* Phone */}
            <div className="space-y-1.5">
              <Controller
                control={control}
                name="clientPhone"
                rules={{ required: "Phone number is required" }}
                render={({ field }) => (
                  <PhoneInput
                    label="Phone Number"
                    required={true}
                    value={field.value || ""}
                    onChange={field.onChange}
                    placeholder="Enter phone number"
                    showFlags={true}
                    autoDetectCountry={true}
                    defaultCountry={defaultPhoneCountry}
                    error={errors.clientPhone?.message}
                  />
                )}
              />
            </div>

            {/* Project Type */}
            <div className="space-y-1.5">
              <Label>Project Type <span className="text-red-500">*</span></Label>
              <Controller
                control={control}
                name="projectType"
                rules={{ required: "Project type is required" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="bg-background border-border text-foreground">
                      <SelectValue placeholder="Select project type" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      {PROJECT_TYPES.map(t => (
                        <SelectItem key={t.value} value={t.value} className="text-foreground hover:bg-accent">{t.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.projectType && <p className="text-sm text-red-500">{errors.projectType.message}</p>}
            </div>

            {/* Source */}
            <div className="space-y-1.5">
              <Label>Source <span className="text-red-500">*</span></Label>
              <Controller
                control={control}
                name="source"
                rules={{ required: "Source is required" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="bg-background border-border text-foreground">
                      <SelectValue placeholder="Select source" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      {SOURCES.map(s => (
                        <SelectItem key={s.value} value={s.value} className="text-foreground hover:bg-accent">{s.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.source && <p className="text-sm text-red-500">{errors.source.message}</p>}
            </div>
          </div>

          {/* Footer */}
          <DialogFooter className="px-6 py-4 border-t shrink-0">
            <Button type="button" variant="outline" onClick={handleClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Enquiry
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
