import { z } from "zod"

export const createUserSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be less than 100 characters")
    .regex(/^[a-zA-Z\s]+$/, "Name can only contain letters and spaces"),

  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email address")
    .max(255, "Email must be less than 255 characters")
    .toLowerCase(),

  role: z
    .string()
    .min(1, "Role is required"),

  phone: z
    .string()
    .optional()
    .refine((val) => !val || /^[+]?[1-9][\d]{0,15}$/.test(val.replace(/[\s\-$$$$]/g, "")), {
      message: "Please enter a valid phone number",
    }),

  department: z.string().max(100, "Department must be less than 100 characters").optional(),

  tenant: z.string().optional(),

  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]+$/, "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character")
    .optional(),

  permissions: z.array(z.string()).optional(),
})

export const updateUserSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be less than 100 characters")
    .regex(/^[a-zA-Z\s]+$/, "Name can only contain letters and spaces")
    .optional(),

  email: z
    .string()
    .email("Please enter a valid email address")
    .max(255, "Email must be less than 255 characters")
    .toLowerCase()
    .optional(),

  role: z
    .string()
    .optional(),

  phone: z
    .string()
    .refine((val) => !val || /^[+]?[1-9][\d]{0,15}$/.test(val.replace(/[\s\-$$$$]/g, "")), {
      message: "Please enter a valid phone number",
    })
    .optional(),

  department: z.string().max(100, "Department must be less than 100 characters").optional(),

  status: z.enum(["Active", "Inactive", "Suspended"]).optional(),

  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]+$/, "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character")
    .optional(),

  permissions: z.array(z.string()).optional(),
})

export type CreateUserFormData = z.infer<typeof createUserSchema>
export type UpdateUserFormData = z.infer<typeof updateUserSchema>
