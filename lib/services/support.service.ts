import axios from "axios"


export interface SupportTicket {
  id: string
  ticketNumber: string
  title: string
  description: string
  status: "open" | "in_progress" | "resolved" | "closed"
  priority: "low" | "medium" | "high" | "urgent"
  category: "technical" | "billing" | "feature_request" | "bug_report" | "general"
  companyName: string
  userName: string
  userEmail: string
  createdAt: string
  updatedAt: string
  assignedTo?: string
  lastResponse?: string
  responseCount: number
  companyId: string
  userId: string
}

export interface SupportTicketResponse {
  id: string
  content: string
  createdAt: string
  isStaffResponse: boolean
  isInternalNote: boolean
  user: {
    name: string
    role: string
  } | null
}

export interface CreateTicketData {
  title: string
  description: string
  status?: string
  priority?: string
  category?: string
  companyId: string
  userId: string
  assignedTo?: string
}

export interface UpdateTicketData {
  status?: string
  priority?: string
  category?: string
  assignedTo?: string
}

export interface AddResponseData {
  content: string
  status?: string
  isInternalNote?: boolean
}

export interface SupportFilters {
  page?: number
  limit?: number
  status?: string
  priority?: string
  category?: string
  search?: string
  assignedTo?: string
}

export class SupportService {
  async getTickets(filters: SupportFilters = {}) {
    const params = new URLSearchParams()
    
    if (filters.page) params.append("page", filters.page.toString())
    if (filters.limit) params.append("limit", filters.limit.toString())
    if (filters.status && filters.status !== "all") params.append("status", filters.status)
    if (filters.priority && filters.priority !== "all") params.append("priority", filters.priority)
    if (filters.category && filters.category !== "all") params.append("category", filters.category)
    if (filters.search) params.append("search", filters.search)
    if (filters.assignedTo && filters.assignedTo !== "all") params.append("assignedTo", filters.assignedTo)

    const response = await axios.get(`/api/super-admin/support?${params.toString()}`)
    return response.data
  }

  async getTicket(id: string) {
    const response = await axios.get(`/api/super-admin/support/${id}`)
    return response.data
  }

  async createTicket(data: CreateTicketData) {
    const response = await axios.post("/api/super-admin/support", data)
    return response.data
  }

  async updateTicket(id: string, data: UpdateTicketData) {
    const response = await axios.post(`/api/super-admin/support/${id}/update`, data)
    return response.data
  }

  async deleteTicket(id: string) {
    const response = await axios.post(`/api/super-admin/support/${id}/delete`)
    return response.data
  }

  async getTicketResponses(ticketId: string, page = 1, limit = 50, includeInternalNotes = false) {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
      includeInternalNotes: includeInternalNotes.toString(),
    })

    const response = await axios.get(`/api/super-admin/support/${ticketId}/responses?${params.toString()}`)
    return response.data
  }

  async addResponse(ticketId: string, data: AddResponseData) {
    const response = await axios.post(`/api/super-admin/support/${ticketId}/responses`, data)
    return response.data
  }

  async getTicketStats() {
    const tickets = await this.getTickets({ limit: 1000 }) // Get all tickets for stats
    
    if (!tickets.success) {
      return {
        total: 0,
        open: 0,
        inProgress: 0,
        resolved: 0,
        closed: 0,
        urgent: 0,
        high: 0,
        medium: 0,
        low: 0,
      }
    }

    const ticketData = tickets.data
    return {
      total: ticketData.length,
      open: ticketData.filter((t: SupportTicket) => t.status === "open").length,
      inProgress: ticketData.filter((t: SupportTicket) => t.status === "in_progress").length,
      resolved: ticketData.filter((t: SupportTicket) => t.status === "resolved").length,
      closed: ticketData.filter((t: SupportTicket) => t.status === "closed").length,
      urgent: ticketData.filter((t: SupportTicket) => t.priority === "urgent").length,
      high: ticketData.filter((t: SupportTicket) => t.priority === "high").length,
      medium: ticketData.filter((t: SupportTicket) => t.priority === "medium").length,
      low: ticketData.filter((t: SupportTicket) => t.priority === "low").length,
    }
  }
}

export const supportService = new SupportService()
