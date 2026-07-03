import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// POST method for refreshing dashboard data with cache busting
export async function POST(request: NextRequest) {
  console.log('Dashboard Refresh API: POST method called')
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const companyId = user.companyId
    console.log('Dashboard Refresh API: Starting fresh data fetch for company:', companyId)

    // Force fresh data by adding a timestamp parameter
    const timestamp = new Date().toISOString()
    
    // Fetch all data in parallel using Prisma directly
    const [
      projects,
      inventoryItems,
      invoices,
      hvacCalculations,
      users,
      workflowStages
    ] = await Promise.all([
      // Get projects with related data
      prisma.project.findMany({
        where: { companyId },
        include: {
          projectManager: {
            select: { firstName: true, lastName: true }
          },
          creator: {
            select: { firstName: true, lastName: true }
          },
          workflowStages: {
            select: { progress: true, status: true }
          }
        },
        orderBy: { updatedAt: 'desc' }
      }),

      // Get inventory items with supplier info
      prisma.inventoryItem.findMany({
        where: { companyId },
        include: {
          supplier: {
            select: { name: true }
          }
        },
        orderBy: { updatedAt: 'desc' }
      }),

      // Get invoices with items
      prisma.invoice.findMany({
        where: { companyId },
        include: {
          items: true,
          creator: {
            select: { firstName: true, lastName: true }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),

      // Get HVAC calculations
      prisma.hvacCalculation.findMany({
        where: { companyId },
        include: {
          project: {
            select: { name: true }
          },
          user: {
            select: { firstName: true, lastName: true }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),

      // Get users for worker count
      prisma.user.findMany({
        where: { 
          companyId,
          isActive: true 
        },
        select: { id: true, lastLogin: true }
      }),

      // Get workflow stages for progress calculation
      prisma.workflowStage.findMany({
        where: { companyId },
        select: { projectId: true, progress: true, status: true }
      })
    ])

    console.log('Dashboard Refresh API: Fresh data fetched - Projects:', projects.length, 'Inventory:', inventoryItems.length, 'Invoices:', invoices.length, 'HVAC:', hvacCalculations.length)

    // Calculate stats
    const activeProjects = projects.filter(p => p.status === "In Progress" || p.status === "in_progress" || p.status === "Active").length
    const totalProjects = projects.length
    const projectsStartingThisWeek = projects.filter(p => {
      if (!p.startDate) return false
      const startDate = new Date(p.startDate)
      const now = new Date()
      const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
      return startDate >= now && startDate <= weekFromNow
    }).length

    // Calculate worker statistics
    const totalWorkers = users.length
    const workersOnline = users.filter(u => {
      if (!u.lastLogin) return false
      const lastLogin = new Date(u.lastLogin)
      const now = new Date()
      const hoursSinceLogin = (now.getTime() - lastLogin.getTime()) / (1000 * 60 * 60)
      return hoursSinceLogin < 24 // Consider online if logged in within last 24 hours
    }).length

    const heatLoadsCalculated = hvacCalculations.length
    const heatLoadsThisMonth = hvacCalculations.filter(h => {
      const createdAt = new Date(h.createdAt)
      const now = new Date()
      return createdAt.getMonth() === now.getMonth() && createdAt.getFullYear() === now.getFullYear()
    }).length

    // Calculate revenue statistics
    const totalRevenue = invoices.reduce((sum, inv) => sum + Number(inv.total), 0)
    const revenueThisMonth = invoices.filter(inv => {
      const createdAt = new Date(inv.createdAt)
      const now = new Date()
      return createdAt.getMonth() === now.getMonth() && createdAt.getFullYear() === now.getFullYear()
    }).reduce((sum, inv) => sum + Number(inv.total), 0)

    const revenueLastMonth = invoices.filter(inv => {
      const createdAt = new Date(inv.createdAt)
      const now = new Date()
      const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0)
      return createdAt >= lastMonth && createdAt <= lastMonthEnd
    }).reduce((sum, inv) => sum + Number(inv.total), 0)

    const paymentsReceived = revenueThisMonth

    const stats = {
      activeProjects,
      workersOnline,
      heatLoadsCalculated,
      paymentsReceived,
      totalProjects,
      totalWorkers,
      totalHeatLoads: heatLoadsCalculated,
      totalRevenue,
      projectsStartingThisWeek,
      heatLoadsThisMonth,
      revenueThisMonth,
      revenueLastMonth
    }

    console.log('Dashboard Refresh API: Fresh stats calculated:', stats)

    // Get recent projects with calculated progress
    const recentProjects = projects
      .slice(0, 5)
      .map(p => {
        const projectStages = workflowStages.filter(ws => ws.projectId === p.id)
        const progress = projectStages.length > 0 
          ? projectStages.reduce((sum, stage) => sum + stage.progress, 0) / projectStages.length
          : 0

        return {
          id: p.id,
          name: p.name,
          client: p.clientName,
          status: p.status,
          manager: p.projectManager 
            ? `${p.projectManager.firstName} ${p.projectManager.lastName}`
            : "Unassigned",
          progress: Math.round(progress),
          startDate: p.startDate,
          endDate: p.endDate,
          priority: p.priority
        }
      })

    // Get low stock items
    const lowStockItems = inventoryItems
      .filter(item => item.minStock > 0 && item.quantity <= item.minStock)
      .sort((a, b) => (a.quantity / a.minStock) - (b.quantity / b.minStock))
      .slice(0, 10)
      .map(item => ({
        id: item.id,
        name: item.name,
        current: item.quantity,
        minimum: item.minStock,
        category: item.category,
        supplier: item.supplier?.name,
        lastRestocked: item.updatedAt
      }))

    // Get upcoming deadlines from projects and workflow tasks
    const upcomingDeadlines = projects
      .filter(p => p.endDate)
      .map(p => ({
        id: p.id,
        title: p.name,
        dueDate: p.endDate!,
        type: 'project' as const,
        priority: p.priority
      }))
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
      .slice(0, 5)

    // Get recent activities (simplified - you can enhance this with actual activity logs)
    const recentActivities = projects
      .slice(0, 10)
      .map(p => ({
        id: p.id,
        action: "Project Updated",
        entity: "project",
        entityName: p.name,
        timestamp: p.updatedAt,
        user: p.creator 
          ? `${p.creator.firstName} ${p.creator.lastName}`
          : "Unknown"
      }))

    const dashboardData = {
      stats,
      recentProjects,
      lowStockItems,
      upcomingDeadlines,
      recentActivities,
      refreshedAt: timestamp
    }

    console.log('Dashboard Refresh API: Fresh dashboard data prepared successfully')

    return NextResponse.json({
      success: true,
      data: dashboardData,
      message: "Dashboard data refreshed successfully",
      refreshedAt: timestamp
    })

  } catch (error) {
    console.error("Dashboard Refresh API Error:", error)
    return NextResponse.json(
      { 
        success: false, 
        error: "Failed to refresh dashboard data",
        message: "An error occurred while refreshing dashboard data"
      },
      { status: 500 }
    )
  }
}

// GET method for the refresh endpoint (returns method not allowed)
export async function GET() {
  return NextResponse.json(
    { 
      success: false, 
      error: "Method not allowed",
      message: "Use POST method to refresh dashboard data"
    },
    { status: 405 }
  )
}
