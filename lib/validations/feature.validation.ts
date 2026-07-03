import { z } from "zod"
import { FeatureModule, FeatureModulesDropdown } from "@/lib/enums/feature-module"
export type FeatureModuleKey = typeof FeatureModulesDropdown[number]['key'];

export const createFeatureSchema = z.object({
  name: z
    .string()
    .min(1, "Feature name is required")
    .min(3, "Feature name must be at least 3 characters")
    .max(100, "Feature name must be less than 100 characters"),

  description: z
    .string()
    .min(1, "Description is required")
    .min(10, "Description must be at least 10 characters")
    .max(500, "Description must be less than 500 characters"),

  module: z.custom<FeatureModuleKey>().refine(
    (val) => FeatureModulesDropdown.some((m) => m.key === val),
    { message: "Invalid module selected" }
  ),


  plans: z
    .record(z.string(), z.boolean())
    .refine((data) => Object.values(data).some(Boolean), {
      message: "At least one plan must be selected",
      path: ["plans"],
    }),

  limits: z
    .record(z.string(), z.union([z.string(), z.null(), z.undefined()]))
    .refine(
      (data) =>
        Object.values(data).every((val) => {
          if (val === null || val === undefined || val === "") return true
          const num = Number(val)
          return !isNaN(num) && num >= 0
        }),
      {
        message: "Limit must be a positive number or zero",
        path: ["limits"],
      },
    ),
})

export const updateFeatureSchema = z.object({
  enabled: z.boolean().optional(),
  plans: z.record(z.string(), z.boolean()).optional(),
  limits: z.record(z.string(), z.string().nullable().optional()).optional(),
})

export const editFeatureSchema = z.object({
  name: z
    .string()
    .min(1, "Feature name is required")
    .min(3, "Feature name must be at least 3 characters")
    .max(100, "Feature name must be less than 100 characters"),

  description: z
    .string()
    .min(1, "Description is required")
    .min(10, "Description must be at least 10 characters")
    .max(500, "Description must be less than 500 characters"),

  module: z
    .string()
    .min(1, "Module is required")
    .refine((val) => Object.values(FeatureModule).includes(val as FeatureModule), {
      message: "Invalid module selected"
    }),

  plans: z
    .record(z.string(), z.boolean())
    .refine((data) => {
      // If all plans are false, check if this is intentional (feature disabled)
      const allPlansFalse = Object.values(data).every(Boolean) === false
      if (allPlansFalse) {
        // This is allowed when disabling a feature
        return true
      }
      // Otherwise, at least one plan must be selected
      return Object.values(data).some(Boolean)
    }, {
      message: "At least one plan must be selected",
      path: ["plans"],
    }),

  limits: z
    .record(z.string(), z.union([z.string(), z.null(), z.undefined()]))
    .refine(
      (data) =>
        Object.values(data).every((val) => {
          if (val === null || val === undefined || val === "") return true
          const num = Number(val)
          return !isNaN(num) && num >= 0
        }),
      {
        message: "Limit must be a positive number or zero",
        path: ["limits"],
      },
    ),
})

export type CreateFeatureFormData = z.infer<typeof createFeatureSchema>
export type UpdateFeatureFormData = z.infer<typeof updateFeatureSchema>
export type EditFeatureFormData = z.infer<typeof editFeatureSchema>
