import { z } from "zod"

export const updateSuperAdminProfileSchema = z.object({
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
      // Check if phone number has more than just country code (e.g., "+1" should be invalid)
      return val.length > 3 && /^\+\d+/.test(val)
    }, "Please enter a valid phone number with country code"),
})

export const changeSuperAdminPasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),

    newPassword: z
      .string()
      .min(12, "Super admin password must be at least 12 characters")
      .max(128, "Password must be less than 128 characters")
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
        "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character",
      ),

    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  })

export const superAdminSecuritySettingsSchema = z.object({
  twoFactorEnabled: z.boolean(),
  emailNotifications: z.boolean(),
  smsNotifications: z.boolean(),
  loginAlerts: z.boolean(),
  sessionTimeout: z
    .number()
    .min(5, "Session timeout must be at least 5 minutes")
    .max(480, "Session timeout must be less than 480 minutes"),
  allowedIPs: z.string().optional(),
})

export type UpdateSuperAdminProfileFormData = z.infer<typeof updateSuperAdminProfileSchema>
export type ChangeSuperAdminPasswordFormData = z.infer<typeof changeSuperAdminPasswordSchema>
export type SuperAdminSecuritySettingsFormData = z.infer<typeof superAdminSecuritySettingsSchema>
