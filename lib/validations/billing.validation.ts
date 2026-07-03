import { z } from "zod"

// Payment Method Validation Schema
export const paymentMethodSchema = z.object({
  cardNumber: z
    .string()
    .min(1, "Card number is required")
    .regex(/^\d{4}\s\d{4}\s\d{4}\s\d{4}$/, "Card number must be 16 digits with spaces"),
  expiry: z
    .string()
    .min(1, "Expiry date is required")
    .regex(/^(0[1-9]|1[0-2])\/([0-9]{2})$/, "Expiry date must be in MM/YY format"),
  cvv: z
    .string()
    .min(1, "CVV is required")
    .regex(/^\d{3,4}$/, "CVV must be 3-4 digits"),
  name: z
    .string()
    .min(1, "Cardholder name is required")
    .min(2, "Cardholder name must be at least 2 characters"),
  isDefault: z.boolean().optional(),
})

// Billing Information Validation Schema
export const xSchema = z.object({
  companyName: z
    .string()
    .min(1, "Company name is required")
    .min(2, "Company name must be at least 2 characters")
    .max(100, "Company name must be less than 100 characters"),
  email: z
    .string()
    .min(1, "Email is required")
    .email("Invalid email format"),
  address: z
    .string()
    .min(1, "Address is required")
    .min(10, "Address must be at least 10 characters")
    .max(200, "Address must be less than 200 characters"),
  phone: z
    .string()
    .min(1, "Phone number is required")
    .regex(/^\+?[\d\s\-\(\)]+$/, "Invalid phone number format"),
})

// Support Ticket Validation Schema
export const supportTicketSchema = z.object({
  subject: z
    .string()
    .min(1, "Subject is required")
    .min(5, "Subject must be at least 5 characters")
    .max(100, "Subject must be less than 100 characters"),
  priority: z.enum(["low", "medium", "high", "critical"]),
  description: z
    .string()
    .min(1, "Description is required")
    .min(10, "Description must be at least 10 characters")
    .max(1000, "Description must be less than 1000 characters"),
  category: z.string().optional(),
})

// Plan Upgrade Validation Schema
export const planUpgradeSchema = z.object({
  planId: z.string().min(1, "Plan selection is required"),
  billingCycle: z.enum(["monthly", "yearly"]),
  paymentMethodId: z.string().min(1, "Payment method is required"),
})

// Types
export type PaymentMethodFormData = z.infer<typeof paymentMethodSchema>
export type BillingInfoFormData = z.infer<typeof billingInfoSchema>
export type SupportTicketFormData = z.infer<typeof supportTicketSchema>
export type PlanUpgradeFormData = z.infer<typeof planUpgradeSchema>

// Validation functions
export const validatePaymentMethod = (data: unknown): PaymentMethodFormData => {
  return paymentMethodSchema.parse(data)
}

export const validateBillingInfo = (data: unknown): BillingInfoFormData => {
  return billingInfoSchema.parse(data)
}

export const validateSupportTicket = (data: unknown): SupportTicketFormData => {
  return supportTicketSchema.parse(data)
}

export const validatePlanUpgrade = (data: unknown): PlanUpgradeFormData => {
  return planUpgradeSchema.parse(data)
}
