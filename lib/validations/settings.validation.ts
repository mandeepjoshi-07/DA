import { z } from "zod"
import { UnitSystem } from "@/lib/constants/preferences"

// Company settings validation schema
export const companySettingsSchema = z.object({
  companyName: z.string()
    .min(1, "Company name is required")
    .max(255, "Company name must be less than 255 characters")
    .trim()
    .refine((val) => val.length > 0, "Company name cannot be empty"),
  
  email: z.string()
    .min(1, "Email is required")
    .email("Please enter a valid email address")
    .max(255, "Email must be less than 255 characters")
    .toLowerCase()
    .trim()
    .refine((val) => val.length > 0, "Email cannot be empty"),
  
  phone: z.string()
    .min(1, "Phone number is required")
    .max(50, "Phone number must be less than 50 characters")
    .trim()
    .refine((val) => val.length > 0, "Phone number cannot be empty")
    .refine((val) => {
      // More flexible phone validation
      // Remove all non-digit characters except + at the beginning
      const cleaned = val.replace(/[^\d+]/g, '')
      // Check if it starts with + and has at least 10 digits total
      if (cleaned.startsWith('+')) {
        return cleaned.length >= 11 // +1 + 10 digits minimum
      }
      // If no +, check if it has at least 10 digits
      return cleaned.length >= 10
    }, "Please enter a valid phone number (at least 10 digits)"),
  
  address: z.string()
    .min(1, "Address is required")
    .max(500, "Address must be less than 500 characters")
    .trim()
    .refine((val) => val.length > 0, "Address cannot be empty"),
  
  city: z.string()
    .min(1, "City is required")
    .max(100, "City name must be less than 100 characters")
    .trim()
    .refine((val) => val.length > 0, "City cannot be empty"),
  
  state: z.string()
    .min(1, "State is required")
    .max(100, "State name must be less than 100 characters")
    .trim()
    .refine((val) => val.length > 0, "State cannot be empty"),
  
  zipCode: z.string()
    .min(1, "ZIP code is required")
    .max(20, "ZIP code must be less than 20 characters")
    .trim()
    .refine((val) => val.length > 0, "ZIP code cannot be empty"),
  
  website: z.string()
    .max(255, "Website URL must be less than 255 characters")
    .trim()
    .refine((val) => val.length === 0 || val.trim().length > 0, "Website cannot be empty")
    .refine((val) => {
      if (val.length === 0) return true
      try {
        new URL(val.startsWith('http') ? val : `https://${val}`)
        return true
      } catch {
        return false
      }
    }, "Please enter a valid website URL")
    .optional(),
  
  logo: z.string().optional(),
})

// System preferences validation schema
export const systemPreferencesSchema = z.object({
  timezone: z.string()
    .min(1, "Timezone is required")
    .trim()
    .refine((val) => val.length > 0, "Timezone cannot be empty"),
  
  dateFormat: z.string()
    .min(1, "Date format is required")
    .trim()
    .refine((val) => val.length > 0, "Date format cannot be empty"),
  
  currency: z.string()
    .min(1, "Currency is required")
    .trim()
    .refine((val) => val.length > 0, "Currency cannot be empty"),
  
  language: z.string()
    .min(1, "Language is required")
    .trim()
    .refine((val) => val.length > 0, "Language cannot be empty"),
  
  unitSystem: z.nativeEnum(UnitSystem, {
    errorMap: () => ({ message: "Unit system is required" })
  }),
})

// Tax configuration validation schema
export const taxConfigSchema = z.object({
  taxCountry: z.string()
    .min(1, "Country is required")
    .max(10, "Country code must be less than 10 characters")
    .trim(),
  
  taxState: z.string()
    .max(100, "State name must be less than 100 characters")
    .trim()
    .optional(),
  
  isVatRegistered: z.boolean()
    .default(false),
  
  taxRegistrationNumber: z.string()
    .max(50, "Tax registration number must be less than 50 characters")
    .trim()
    .optional(),
  
  taxRateDefault: z.number()
    .min(0, "Tax rate cannot be negative")
    .max(100, "Tax rate cannot exceed 100%")
    .refine((val) => val !== undefined && val !== null, "Tax rate is required"),
  
  taxType: z.string()
    .min(1, "Tax type is required")
    .max(50, "Tax type must be less than 50 characters")
    .trim(),
  
  taxCurrency: z.string()
    .min(1, "Tax currency is required")
    .max(10, "Currency code must be less than 10 characters")
    .trim(),
  
  invoiceNote: z.string()
    .max(1000, "Invoice note must be less than 1000 characters")
    .trim()
    .optional(),
  quotationTerms: z.string()
    .max(5000, "Terms and conditions must be less than 5000 characters")
    .trim()
    .optional(),
}).refine((data) => {
  // If VAT is registered, tax registration number is required
  if (data.isVatRegistered && (!data.taxRegistrationNumber || data.taxRegistrationNumber.trim() === "")) {
    return false;
  }
  return true;
}, {
  message: "Tax registration number is required when VAT/GST is registered",
  path: ["taxRegistrationNumber"],
}).refine((data) => {
  // If country requires state (US, IN, CA), state is required
  const countriesRequiringState = ['US', 'IN', 'CA'];
  if (countriesRequiringState.includes(data.taxCountry) && (!data.taxState || data.taxState.trim() === "")) {
    return false;
  }
  return true;
}, {
  message: "State/Province is required for this country",
  path: ["taxState"],
}).refine((data) => {
  // If Tax Registration Number is provided for India, validate GSTIN format
  if (data.taxCountry === 'IN' && data.taxRegistrationNumber && data.taxRegistrationNumber.trim() !== "") {
    const gstin = data.taxRegistrationNumber.toUpperCase().trim();
    const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    return gstinRegex.test(gstin);
  }
  return true;
}, {
  message: "Enter a valid GSTIN (15 characters, e.g., 27ABCDE1234F1Z5)",
  path: ["taxRegistrationNumber"],
})

// Combined settings schema
export const settingsSchema = z.object({
  company: companySettingsSchema,
  preferences: systemPreferencesSchema,
  taxConfig: taxConfigSchema,
})

// Type exports
export type CompanySettings = z.infer<typeof companySettingsSchema>
export type SystemPreferences = z.infer<typeof systemPreferencesSchema>
export type TaxConfig = z.infer<typeof taxConfigSchema>
export type SettingsFormData = z.infer<typeof settingsSchema>
