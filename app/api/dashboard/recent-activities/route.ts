import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// GET method for fetching recent activities
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const companyId = user.companyId
    const searchParams = request.nextUrl.searchParams
    const limit = parseInt(searchParams.get("limit") || "10")

 
    // Get recent activities from multiple sources
    const [
      recentProjects,
      recentInvoices,
      recentHvacCalculations,
      recentInventoryUpdates
    ] = await Promise.all([
      // Recent project updates
      prisma.project.findMany({
        where: { companyId },
        select: {
          id: true,
          name: true,
          updatedAt: true,
          creator: {
            select: { firstName: true, lastName: true }
          }
        },
        orderBy: { updatedAt: 'desc' },
        take: Math.ceil(limit / 2)
      }),

      // Recent invoice updates
      prisma.invoice.findMany({
        where: { companyId },
        select: {
          id: true,
          invoiceNumber: true,
          updatedAt: true,
          creator: {
            select: { firstName: true, lastName: true }
          }
        },
        orderBy: { updatedAt: 'desc' },
        take: Math.ceil(limit / 4)
      }),

      // Recent HVAC calculations
      prisma.hvacCalculation.findMany({
        where: { companyId },
        select: {
          id: true,
          spaceName: true,
          createdAt: true,
          user: {
            select: { firstName: true, lastName: true }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: Math.ceil(limit / 4)
      }),

      // Recent inventory updates
      prisma.inventoryItem.findMany({
        where: { companyId },
        select: {
          id: true,
          name: true,
          updatedAt: true
        },
        orderBy: { updatedAt: 'desc' },
        take: Math.ceil(limit / 4)
      })
    ])

    // Combine and format all activities
    const allActivities = [
      ...recentProjects.map(p => ({
        id: p.id,
        action: "Project Updated",
        entity: "project",
        entityName: p.name,
        timestamp: p.updatedAt,
        user: p.creator 
          ? `${p.creator.firstName} ${p.creator.lastName}`
          : "Unknown"
      })),
      ...recentInvoices.map(inv => ({
        id: inv.id,
        action: "Invoice Updated",
        entity: "invoice",
        entityName: inv.invoiceNumber,
        timestamp: inv.updatedAt,
        user: inv.creator 
          ? `${inv.creator.firstName} ${inv.creator.lastName}`
          : "Unknown"
      })),
      ...recentHvacCalculations.map(hvac => ({
        id: hvac.id,
        action: "HVAC Calculation Created",
        entity: "hvac_calculation",
        entityName: hvac.spaceName,
        timestamp: hvac.createdAt,
        user: hvac.user 
          ? `${hvac.user.firstName} ${hvac.user.lastName}`
          : "Unknown"
      })),
      ...recentInventoryUpdates.map(item => ({
        id: item.id,
        action: "Inventory Updated",
        entity: "inventory_item",
        entityName: item.name,
        timestamp: item.updatedAt,
        user: "System" // Inventory updates might be system-generated
      }))
    ]

    // Sort by timestamp and take the most recent ones
    const recentActivities = allActivities
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit)

 
    return NextResponse.json({
      success: true,
      data: recentActivities,
      message: "Recent activities retrieved successfully"
    })

  } catch (error) {
    console.error("Dashboard Recent Activities API Error:", error)
    return NextResponse.json(
      { 
        success: false, 
        error: "Failed to fetch recent activities",
        message: "An error occurred while fetching recent activities"
      },
      { status: 500 }
    )
  }
}
