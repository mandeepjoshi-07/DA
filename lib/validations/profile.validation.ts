import { z } from "zod"

export const updateProfileSchema = z.object({
  firstName: z
    .string()
    .min(1, "First name is required")
    .min(2, "First name must be at least 2 characters")
    .max(50, "First name must be less than 50 characters")
    .regex(/^[a-zA-Z\s]+$/, "First name can only contain letters and spaces"),

  lastName: z
    .string()
    .min(1, "Last name is required")
    .min(2, "Last name must be at least 2 characters")
    .max(50, "Last name must be less than 50 characters")
    .regex(/^[a-zA-Z\s]+$/, "Last name can only contain letters and spaces"),

  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email address")
    .max(255, "Email must be less than 255 characters")
    .toLowerCase(),

  phone: z
    .string()
    .min(1, "Phone number is required")
    .refine((val) => {
      if (!val || val.trim() === "") return false
      return /^[+]?[1-9][\d]{0,15}$/.test(val.replace(/[\s\-()]/g, ""))
    }, {
      message: "Please enter a valid phone number with country code",
    }),

  company: z.string().max(100, "Company name must be less than 100 characters").optional(),
})

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),

    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be less than 128 characters")
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]+$/,
        "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character",
      ),

    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  })

export const notificationPreferencesSchema = z.object({
  emailNotifications: z.boolean(),
  smsNotifications: z.boolean(),
  projectUpdates: z.boolean(),
  invoiceReminders: z.boolean(),
  maintenanceAlerts: z.boolean(),
  systemUpdates: z.boolean(),
  marketingEmails: z.boolean(),
})

export const securitySettingsSchema = z.object({
  twoFactorEnabled: z.boolean(),
  sessionTimeout: z
    .string()
    .regex(/^\d+$/, "Session timeout must be a number")
    .refine((val) => Number.parseInt(val) >= 5 && Number.parseInt(val) <= 480, {
      message: "Session timeout must be between 5 and 480 minutes",
    }),
  loginAlerts: z.boolean(),
})

export type UpdateProfileFormData = z.infer<typeof updateProfileSchema>
export type ChangePasswordFormData = z.infer<typeof changePasswordSchema>
export type NotificationPreferencesFormData = z.infer<typeof notificationPreferencesSchema>
export type SecuritySettingsFormData = z.infer<typeof securitySettingsSchema>
