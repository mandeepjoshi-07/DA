"use client";

import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  clientCreateSchema,
  type ClientCreateInput,
} from "@/lib/validations/client.validation";
import { clientService } from "@/lib/services/client.service";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import PhoneInput from "@/components/common/PhoneInput";
import { useAuth } from "@/contexts/AuthContext";
import { detectCountryFromPhone } from "@/lib/utils/phone-validation";

interface ClientData {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  companyName?: string;
  address?: string;
  notes?: string;
  isActive?: boolean;
}

interface AddClientDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (client: ClientData) => void;
  initialData?: ClientData; // if provided → edit mode
}

export function AddClientDialog({
  open,
  onOpenChange,
  onSuccess,
  initialData,
}: AddClientDialogProps) {
  const isEdit = !!initialData;
  const { user } = useAuth();
  const defaultPhoneCountry = user?.phone
    ? (detectCountryFromPhone(user.phone) ?? undefined)
    : undefined;

  const form = useForm<ClientCreateInput>({
    resolver: zodResolver(clientCreateSchema as any),
    defaultValues: {
      name: "",
      email: "",
      phone: defaultPhoneCountry ? defaultPhoneCountry.dial : "",
      companyName: "",
      address: "",
      notes: undefined,
      isActive: true,
    },
  });

  const [submitting, setSubmitting] = React.useState(false);

  // Reset form when dialog opens/closes or initialData changes
  useEffect(() => {
    if (open) {
      if (initialData) {
        form.reset({
          name: initialData.name,
          email: initialData.email || "",
          phone: initialData.phone || "",
          companyName: initialData.companyName || "",
          address: initialData.address || "",
          notes: initialData.notes || undefined,
          isActive: initialData.isActive ?? true,
        });
      } else {
        form.reset({
          name: "",
          email: "",
          phone: defaultPhoneCountry ? defaultPhoneCountry.dial : "",
          companyName: "",
          address: "",
          notes: undefined,
          isActive: true,
        });
      }
    }
  }, [open, initialData]);

  // Set default phone country once user auth loads (create mode only)
  useEffect(() => {
    if (!isEdit && defaultPhoneCountry && !form.getValues("phone")) {
      form.setValue("phone", defaultPhoneCountry.dial);
    }
  }, [defaultPhoneCountry]);

  const handleSubmit = async (data: ClientCreateInput) => {
    const trimmed = {
      ...data,
      name: data.name?.trim(),
      email: data.email?.trim(),
      phone: data.phone?.trim(),
      companyName: data.companyName?.trim(),
      address: data.address?.trim(),
      notes: data.notes?.trim() || undefined,
    };

    try {
      setSubmitting(true);
      let saved: ClientData;

      if (isEdit && initialData) {
        const res = await clientService.updateClient(initialData.id, trimmed);
        if (!res.success) {
          toast.error(res.message || "Failed to update client");
          return;
        }
        saved = { id: initialData.id, ...trimmed };
        toast.success("Client updated");
      } else {
        const res = await clientService.createClient(trimmed);
        if (!res.success || !(res.data as any)?.data) {
          toast.error(res.message || "Failed to create client");
          return;
        }
        saved = (res.data as any).data;
        toast.success("Client created");
      }

      onSuccess(saved);
      onOpenChange(false);
      form.reset();
    } catch {
      toast.error(isEdit ? "Failed to update client" : "Failed to create client");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col overflow-hidden p-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <DialogTitle>{isEdit ? "Edit Client" : "Add Client"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="flex flex-col min-h-0 flex-1"
          >
            <div className="overflow-y-auto flex-1 space-y-4 px-6 py-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-foreground">Name <span className="text-red-500">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="John Doe" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-foreground">Email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="john@example.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormControl>
                        <PhoneInput
                          label="Phone"
                          value={field.value || ""}
                          onChange={field.onChange}
                          placeholder="Enter phone number"
                          required={true}
                          error={form.formState.errors.phone?.message as string | undefined}
                          showFlags={true}
                          defaultCountry={defaultPhoneCountry}
                          autoDetectCountry={true}
                          showSuccessMessage={false}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="companyName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-foreground">Company <span className="text-red-500">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="Acme, Inc." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-foreground">Status <span className="text-red-500">*</span></FormLabel>
                      <Select
                        value={field.value === true ? "active" : "inactive"}
                        onValueChange={(v) => field.onChange(v === "active")}
                      >
                        <FormControl>
                          <SelectTrigger className="bg-background border-border text-foreground">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-card border-border">
                          <SelectItem value="active" className="text-foreground hover:bg-accent">Active</SelectItem>
                          <SelectItem value="inactive" className="text-foreground hover:bg-accent">Inactive</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel className="text-foreground">Address <span className="text-red-500">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="123 Main St, City" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel className="text-foreground">Notes</FormLabel>
                      <FormControl>
                        <Textarea rows={3} placeholder="Any notes..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>
            <DialogFooter className="px-6 py-4 border-t shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isEdit ? "Update" : "Add"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
