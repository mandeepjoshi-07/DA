import { BaseService, type ApiResponse } from "./base.service"
import api from "@/lib/axios"

export interface DashboardStats {
  activeProjects: number
  workersOnline: number
  heatLoadsCalculated: number
  paymentsReceived: number
  paymentsReceivedByCurrency: Array<{ currency: string; amount: number }>
  totalProjects: number
  totalWorkers: number
  totalHeatLoads: number
  totalRevenue: number
  projectsStartingThisWeek: number
  heatLoadsThisMonth: number
  revenueThisMonth: number
  revenueLastMonth: number
  totalEnquiries: number
  newEnquiries: number
  convertedEnquiries: number
  urgentEnquiries: number
}

export interface DashboardProject {
  id: string
  name: string
  client: string
  status: string
  manager: string
  progress: number
  startDate?: string
  endDate?: string
  priority: string
}

export interface LowStockItem {
  id: string
  name: string
  current: number
  minimum: number
  category: string
  supplier?: string
  lastRestocked?: string
}

export interface DashboardData {
  stats: DashboardStats
  recentProjects: DashboardProject[]
  lowStockItems: LowStockItem[]
  upcomingDeadlines: Array<{
    id: string
    title: string
    dueDate: string
    type: 'project' | 'task' | 'invoice'
    priority: string
  }>
  recentActivities: Array<{
    id: string
    action: string
    entity: string
    entityName: string
    timestamp: string
    user: string
  }>
}

export class DashboardService extends BaseService {
  constructor() {
    super("/api/dashboard")
  }

  async getDashboardData(): Promise<ApiResponse<DashboardData>> {
    const response = await this.handleRequest(api.get(this.baseUrl)) as ApiResponse<DashboardData>
    return response
  }

  async getDashboardStats(): Promise<ApiResponse<DashboardStats>> {
    return this.handleRequest(api.get(`${this.baseUrl}/stats`))
  }

  async getRecentProjects(limit: number = 5): Promise<ApiResponse<DashboardProject[]>> {
    return this.handleRequest(api.get(`${this.baseUrl}/recent-projects?limit=${limit}`))
  }

  async getLowStockItems(limit: number = 10): Promise<ApiResponse<LowStockItem[]>> {
    return this.handleRequest(api.get(`${this.baseUrl}/low-stock?limit=${limit}`))
  }

  async getUpcomingDeadlines(limit: number = 5): Promise<ApiResponse<Array<{
    id: string
    title: string
    dueDate: string
    type: 'project' | 'task' | 'invoice'
    priority: string
  }>>> {
    return this.handleRequest(api.get(`${this.baseUrl}/upcoming-deadlines?limit=${limit}`))
  }

  async getRecentActivities(limit: number = 10): Promise<ApiResponse<Array<{
    id: string
    action: string
    entity: string
    entityName: string
    timestamp: string
    user: string
  }>>> {
    return this.handleRequest(api.get(`${this.baseUrl}/recent-activities?limit=${limit}`))
  }

  async refreshDashboardData(): Promise<ApiResponse<DashboardData>> {
    return this.handleRequest(api.post(`${this.baseUrl}/refresh`))
  }

  // New method for refreshing specific sections
  async refreshSection(section: 'stats' | 'projects' | 'inventory' | 'deadlines' | 'activities'): Promise<ApiResponse<any>> {
    const endpoints = {
      stats: `${this.baseUrl}/stats`,
      projects: `${this.baseUrl}/recent-projects`,
      inventory: `${this.baseUrl}/low-stock`,
      deadlines: `${this.baseUrl}/upcoming-deadlines`,
      activities: `${this.baseUrl}/recent-activities`
    }
    
    return this.handleRequest(api.get(endpoints[section]))
  }
}

export const dashboardService = new DashboardService()
