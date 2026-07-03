
import { 
  PaymentMethodFormData, 
  BillingInfoFormData, 
  SupportTicketFormData, 
  PlanUpgradeFormData 
} from "@/lib/validations/billing.validation"
import api from "../axios"

// Types for API responses
export interface BillingData {
  currentPlan: {
    id: string
    name: string
    price: number
    cycle: "monthly" | "yearly"
    status: "active" | "inactive" | "cancelled" | "past_due"
    nextBilling: string
    features: (string | { name: string; limit?: string | null })[]
  }
  usage: {
    projects: number
    projectsLimit: number
    calculations: number
    calculationsLimit: number
    storage: string
    storageLimit: string
  }
  invoices: Invoice[]
  paymentMethods: PaymentMethod[]
  billingInfo: BillingInfo
}

export interface Invoice {
  id: string
  number: string
  date: string
  dueDate: string
  amount: number
  status: "paid" | "pending" | "overdue" | "cancelled"
  description: string
  pdfUrl?: string
}

export interface PaymentMethod {
  id: string
  type: "card" | "bank_account"
  last4: string
  brand: string
  expiry: string
  isDefault: boolean
  cardholderName?: string
}

export interface BillingInfo {
  companyName: string
  email: string
  address: string
  phone: string
  taxId?: string
}

export interface Plan {
  id: string
  name: string
  description?: string
  monthlyPrice: number
  yearlyPrice: number
  yearlyDiscount?: number
  currency: string
  features: (string | { name: string; limit?: string | null })[]
  limitations?: string[]
  isPopular?: boolean
  maxUsers?: number | null
  maxProjects?: number | null
  storageLimit?: string
  supportLevel?: string
  limits?: {
    projects: number
    calculations: number
    storage: string
    users: number
  }
}

export interface SupportTicket {
  id: string
  subject: string
  priority: "low" | "medium" | "high" | "critical"
  description: string
  category: string
  status: "open" | "in_progress" | "resolved" | "closed"
  createdAt: string
  updatedAt: string
}

export interface BillingService {
  // Get billing data
  getBillingData(): Promise<BillingData>
  
  // Get available plans
  getAvailablePlans(): Promise<Plan[]>
  
  // Export billing history
  exportBillingHistory(format: "pdf" | "csv" | "excel"): Promise<{ downloadUrl: string }>
  
  // Download invoice
  downloadInvoice(invoiceId: string): Promise<{ downloadUrl: string }>
  
  // Payment methods
  addPaymentMethod(data: PaymentMethodFormData): Promise<PaymentMethod>
  updatePaymentMethod(id: string, data: PaymentMethodFormData): Promise<PaymentMethod>
  removePaymentMethod(id: string): Promise<void>
  setDefaultPaymentMethod(id: string): Promise<void>
  
  // Billing information
  updateBillingInfo(data: BillingInfoFormData): Promise<BillingInfo>
  
  // Plan management
  upgradePlan(data: PlanUpgradeFormData): Promise<{ success: boolean; redirectUrl?: string }>
  cancelPlan(): Promise<{ success: boolean; endDate: string }>
  
  // Support
  createSupportTicket(data: SupportTicketFormData): Promise<SupportTicket>
  
  // Usage
  refreshUsage(): Promise<BillingData["usage"]>
}

class BillingServiceImpl implements BillingService {
  async getBillingData(): Promise<BillingData> {
    try {
      const response = await api.get("/billing")
      return response.data
    } catch (error) {
      console.error("Failed to fetch billing data:", error)
      throw new Error("Failed to fetch billing data")
    }
  }

  async getAvailablePlans(): Promise<Plan[]> {
    try {
      const response = await api.get("/billing/plans")
      return response.data
    } catch (error) {
      console.error("Failed to fetch available plans:", error)
      throw new Error("Failed to fetch available plans")
    }
  }

  async exportBillingHistory(format: "pdf" | "csv" | "excel"): Promise<{ downloadUrl: string }> {
    try {
      const response = await api.post("/billing/export", { format })
      return response.data
    } catch (error) {
      console.error("Failed to export billing history:", error)
      throw new Error("Failed to export billing history")
    }
  }

  async downloadInvoice(invoiceId: string): Promise<{ downloadUrl: string }> {
    try {
      const response = await api.get(`/billing/invoices/${invoiceId}/download`)
      return response.data
    } catch (error) {
      console.error("Failed to download invoice:", error)
      throw new Error("Failed to download invoice")
    }
  }

  async addPaymentMethod(data: PaymentMethodFormData): Promise<PaymentMethod> {
    try {
      const response = await api.post("/billing/payment-methods", data)
      return response.data
    } catch (error) {
      console.error("Failed to add payment method:", error)
      throw new Error("Failed to add payment method")
    }
  }

  async updatePaymentMethod(id: string, data: PaymentMethodFormData): Promise<PaymentMethod> {
    try {
      const response = await api.post(`/billing/payment-methods/${id}/update`, data)
      return response.data
    } catch (error) {
      console.error("Failed to update payment method:", error)
      throw new Error("Failed to update payment method")
    }
  }

  async removePaymentMethod(id: string): Promise<void> {
    try {
      await api.post(`/billing/payment-methods/${id}/delete`)
    } catch (error) {
      console.error("Failed to remove payment method:", error)
      throw new Error("Failed to remove payment method")
    }
  }

  async setDefaultPaymentMethod(id: string): Promise<void> {
    try {
      await api.post(`/billing/payment-methods/${id}/default`)
    } catch (error) {
      console.error("Failed to set default payment method:", error)
      throw new Error("Failed to set default payment method")
    }
  }

  async updateBillingInfo(data: BillingInfoFormData): Promise<BillingInfo> {
    try {
      const response = await api.post("/billing/info/update", data)
      return response.data
    } catch (error) {
      console.error("Failed to update billing info:", error)
      throw new Error("Failed to update billing info")
    }
  }

  async upgradePlan(data: PlanUpgradeFormData): Promise<{ success: boolean; redirectUrl?: string }> {
    try {
      const response = await api.post("/billing/upgrade", data)
      return response.data
    } catch (error) {
      console.error("Failed to upgrade plan:", error)
      throw new Error("Failed to upgrade plan")
    }
  }

  async cancelPlan(): Promise<{ success: boolean; endDate: string }> {
    try {
      const response = await api.post("/billing/cancel")
      return response.data
    } catch (error) {
      console.error("Failed to cancel plan:", error)
      throw new Error("Failed to cancel plan")
    }
  }

  async createSupportTicket(data: SupportTicketFormData): Promise<SupportTicket> {
    try {
      const response = await api.post("/billing/support", data)
      return response.data
    } catch (error) {
      console.error("Failed to create support ticket:", error)
      throw new Error("Failed to create support ticket")
    }
  }

  async refreshUsage(): Promise<BillingData["usage"]> {
    try {
      const response = await api.post("/billing/usage/refresh")
      return response.data
    } catch (error) {
      console.error("Failed to refresh usage:", error)
      throw new Error("Failed to refresh usage")
    }
  }
}

// Export singleton instance
export const billingService = new BillingServiceImpl()

// Mock data for development/testing
export const mockBillingData: BillingData = {
  currentPlan: {
    id: "plan_professional",
    name: "Professional",
    price: 99,
    cycle: "monthly",
    status: "active",
    nextBilling: "2024-02-15",
    features: [
      "Up to 50 projects",
      "Advanced HVAC calculations",
      "Inventory management",
      "Invoice generation",
      "Priority support"
    ]
  },
  usage: {
    projects: 23,
    projectsLimit: 50,
    calculations: 45,
    calculationsLimit: 100,
    storage: "2.3GB",
    storageLimit: "10GB"
  },
  invoices: [
    {
      id: "INV-2024-001",
      number: "INV-2024-001",
      date: "2024-01-15",
      dueDate: "2024-02-14",
      amount: 99.00,
      status: "paid",
      description: "Professional Plan - January 2024",
      pdfUrl: "/api/billing/invoices/INV-2024-001/download"
    },
    {
      id: "INV-2023-012",
      number: "INV-2023-012",
      date: "2023-12-15",
      dueDate: "2024-01-14",
      amount: 99.00,
      status: "paid",
      description: "Professional Plan - December 2023",
      pdfUrl: "/api/billing/invoices/INV-2023-012/download"
    },
    {
      id: "INV-2023-011",
      number: "INV-2023-011",
      date: "2023-11-15",
      dueDate: "2023-12-14",
      amount: 99.00,
      status: "paid",
      description: "Professional Plan - November 2023",
      pdfUrl: "/api/billing/invoices/INV-2023-011/download"
    }
  ],
  paymentMethods: [
    {
      id: "pm_1",
      type: "card",
      last4: "4242",
      brand: "visa",
      expiry: "12/25",
      isDefault: true,
      cardholderName: "John Doe"
    }
  ],
  billingInfo: {
    companyName: "ACME HVAC Services",
    email: "billing@acmehvac.com",
    address: "456 Business Ave, Commerce City, CC 67890",
    phone: "+1 (555) 123-4567"
  }
}

export const mockAvailablePlans: Plan[] = [
  {
    id: "plan_basic",
    name: "Basic",
    monthlyPrice: 49,
    yearlyPrice: 490,
    currency: "USD",
    features: [
      "Up to 10 projects",
      "Basic HVAC calculations",
      "Email support"
    ],
    limits: {
      projects: 10,
      calculations: 25,
      storage: "5GB",
      users: 2
    }
  },
  {
    id: "plan_professional",
    name: "Professional",
    monthlyPrice: 99,
    yearlyPrice: 990,
    currency: "USD",
    features: [
      "Up to 50 projects",
      "Advanced HVAC calculations",
      "Inventory management",
      "Invoice generation",
      "Priority support"
    ],
    limits: {
      projects: 50,
      calculations: 100,
      storage: "10GB",
      users: 5
    }
  },
  {
    id: "plan_enterprise",
    name: "Enterprise",
    monthlyPrice: 199,
    yearlyPrice: 1990,
    currency: "USD",
    features: [
      "Unlimited projects",
      "Advanced analytics",
      "Custom integrations",
      "24/7 support",
      "Dedicated account manager"
    ],
    limits: {
      projects: -1, // -1 means unlimited
      calculations: -1,
      storage: "100GB",
      users: -1
    }
  }
]
