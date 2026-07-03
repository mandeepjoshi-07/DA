import { z } from "zod"

export const contactSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(100, "Name must be less than 100 characters"),
  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email address")
    .max(255, "Email must be less than 255 characters"),
  phone: z
    .string()
    .optional()
    .refine((val) => !val || val.length >= 10, "Phone number must be at least 10 digits")
    .refine((val) => !val || /^[\+]?[0-9\s\-\(\)]+$/.test(val), "Please enter a valid phone number"),
  subject: z
    .string()
    .min(1, "Subject is required")
    .max(200, "Subject must be less than 200 characters"),
  message: z
    .string()
    .optional()
    .refine((val) => !val || val.length <= 2000, "Message must be less than 2000 characters"),
  recaptchaToken: z
    .string()
    .min(1, "reCAPTCHA verification is required"),
})

export type ContactFormData = z.infer<typeof contactSchema>

export const contactUpdateSchema = z.object({
  status: z.enum(["new", "read", "responded", "closed"]),
  notes: z.string().optional(),
})

export type ContactUpdateData = z.infer<typeof contactUpdateSchema>
