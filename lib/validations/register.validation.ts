import { z } from "zod"

export const registerSchema = z.object({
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
    .min(1, "Email address is required")
    .email("Please enter a valid email address")
    .max(100, "Email address must be less than 100 characters")
    .refine((email) => {
      // Prevent multiple .com extensions
      const parts = email.split('@')
      if (parts.length !== 2) return false
      const domain = parts[1]
      const domainParts = domain.split('.')
      // Check if there are multiple .com or similar extensions
      const comCount = domainParts.filter(part => part === 'com').length
      return comCount <= 1
    }, "Please enter a valid email address without multiple .com extensions"),
  
  password: z
    .string()
    .min(1, "Password is required")
    .min(8, "Password must be at least 8 characters long")
    .max(100, "Password must be less than 100 characters")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]+$/,
      "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character"
    ),
  
  confirmPassword: z
    .string()
    .min(1, "Please confirm your password"),
  
  phone: z
    .string()
    .min(1, "Phone number is required")
    .trim()
    .refine((val) => {
      // Check if phone number has more than just country code (e.g., "+1" should be invalid)
      return val.length > 3 && /^\+\d+/.test(val)
    }, "Please enter a valid phone number with country code"),
  
  agreeToTerms: z
    .boolean()
    .refine((val) => val === true, {
      message: "You must agree to the terms and conditions"
    })
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"]
})

export type RegisterInput = z.infer<typeof registerSchema>
