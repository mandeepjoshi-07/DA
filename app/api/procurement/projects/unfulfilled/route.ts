import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// Helper function to calculate available quantity considering blocked and issued quantities
async function calculateAvailableQuantity(
  inventoryId: string | null,
  companyId: string,
): Promise<number> {


  if (!inventoryId) {
    return 0
  }

  // Get inventory record
  const inventoryRecord = await prisma.inventory.findFirst({
    where: {
      id: inventoryId,
      companyId: companyId,
    },
  })


  if (!inventoryRecord) {
    return 0
  }

  // If sold out, available quantity is 0
  if (inventoryRecord.isSoldOut) {
    return 0
  }

  const totalQuantity = inventoryRecord.quantity || 0
  const blockQty = inventoryRecord.blockQty || 0

  console.log("totalQuantity", totalQuantity)
  console.log("blockQty", blockQty)

  const availableQuantity = Math.max(0, totalQuantity - blockQty)

  console.log("availableQuantity", availableQuantity)

  return availableQuantity
}

// Status label mapping
const getStatusLabel = (status: string): string => {
  const statusLabelMap: Record<string, string> = {
    pending: "Pending",
    "in-progress": "In Progress",
    "in_progress": "In Progress",
    completed: "Completed",
    cancelled: "Cancelled",
    draft: "Draft",
    fully_issued: "Fully Issued",
  }
  return statusLabelMap[status?.toLowerCase()] || status || "Unknown"
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const search = searchParams.get("search") || ""
    const page = Number.parseInt(searchParams.get("page") || "1")
    const limit = Number.parseInt(searchParams.get("limit") || "10")
    const status = searchParams.get("status") || ""
    const category = searchParams.get("category") || ""

    // Get all procurements with their items using raw SQL to avoid Prisma errors with orphaned foreign keys
    // Only get procurements where project actually exists (INNER JOIN)
    const validProcurementIds = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT DISTINCT p.id
      FROM procurements p
      INNER JOIN projects pr ON p.projectId = pr.id
      WHERE p.companyId = ${user.companyId}
      ORDER BY p.createdAt DESC
    `

    const procurementIds = validProcurementIds.map((p) => p.id)

    // Now fetch full data with project include for valid procurements only
    // If no valid procurements, return empty array
    const procurements = procurementIds.length > 0
      ? await (prisma as any).procurement.findMany({
          where: {
            id: { in: procurementIds },
            companyId: user.companyId,
          },
          include: {
            project: {
              select: {
                id: true,
                name: true,
                status: true,
                clientName: true,
                locationAddress: true,
                locationCity: true,
                locationState: true,
                createdAt: true,
              },
            },
            stage: {
              select: {
                id: true,
                name: true,
                title: true,
              },
            },
            items: {
              include: {
                inventoryItem: {
                  select: {
                    id: true,
                    name: true,
                    category: true,
                    unit: true,
                  },
                },
              } as any,
              orderBy: {
                createdAt: "asc",
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        })
      : []

    // Flatten all procurement items with their procurement context
    const allItemsWithContext: Array<{
      item: any
      procurement: any
    }> = []
    
    procurements.forEach((procurement: any) => {
      procurement.items.forEach((item: any) => {
        allItemsWithContext.push({
          item,
          procurement,
        })
      })
    })


    // Group items by inventoryItemId (only items that have an inventoryItemId)
    const itemsByInventoryItem = new Map<string, Array<{ item: any; procurement: any }>>()
    
    allItemsWithContext.forEach(({ item, procurement }) => {
      if (item.inventoryItemId) {
        const inventoryItemId = item.inventoryItemId
        if (!itemsByInventoryItem.has(inventoryItemId)) {
          itemsByInventoryItem.set(inventoryItemId, [])
        }
        itemsByInventoryItem.get(inventoryItemId)!.push({ item, procurement })
      }
    })



    // Calculate shortage for each inventory item group
    const inventoryShortageMap = new Map<string, {
      availableQuantity: number
      totalQuantity: number
      totalRequired: number
      shortage: number
    }>()

    for (const [inventoryItemId, items] of itemsByInventoryItem.entries()) {
      // Get all inventory records for this inventoryItemId to get totalQuantity
      const inventoryRecords = await prisma.inventory.findMany({
        where: {
          inventoryItemId: inventoryItemId,
          companyId: user.companyId as string,
          isSoldOut: false, // Only count non-sold-out items
        },
        select: {
          quantity: true,
          blockQty: true,
        },
      })

      // Sum up total quantity across all inventory records (excluding sold out items)
      // Don't use blockQty from inventory table - we'll calculate from procurement items' blockedQuantity
      const totalQuantity = inventoryRecords.reduce((sum, record) => sum + (record.quantity || 0), 0)

      // Available quantity is just totalQuantity (we don't subtract inventory blockQty)
      // Shortage will be calculated based on procurement items' blockedQuantity sum
      const availableQuantity = totalQuantity

  
      
      // Calculate total required quantity across all items using this inventory
      const totalRequired = items.reduce(
        (sum, { item }) => sum + (item.requiredQuantity || 0),
        0
      )


      
      // Calculate shortage: totalRequired - availableQuantity (if positive)
      const shortage = Math.max(0, totalRequired - availableQuantity)
      
      inventoryShortageMap.set(inventoryItemId, {
        availableQuantity,
        totalQuantity,
        totalRequired,
        shortage,
      })
    }


    


    // Pre-fetch all quantityIssued for all procurement items
    const allProcurementItemIds = allItemsWithContext.map(({ item }) => item.id)
    const allStockOutItems = await (prisma as any).stockOutItem.findMany({
      where: {
        procurementItemId: { in: allProcurementItemIds },
        companyId: user.companyId,
      },
    })
    const quantityIssuedMap = new Map<string, number>()
    allStockOutItems.forEach((stockItem: any) => {
      const current = quantityIssuedMap.get(stockItem.procurementItemId) || 0
      quantityIssuedMap.set(stockItem.procurementItemId, current + (stockItem.quantity || 0))
    })

    // Update each procurement with recalculated items based on grouped calculation
    const procurementsWithRecalculatedQuantities = procurements.map((procurement: any) => {
      const itemsWithRecalculatedQuantities = procurement.items.map((item: any) => {
        let availableQuantity = 0
        let remainingQuantity = 0
        let status = "pending"
        const quantityIssued = quantityIssuedMap.get(item.id) || 0

        if (item.inventoryItemId) {
          const inventoryInfo = inventoryShortageMap.get(item.inventoryItemId)
          if (inventoryInfo) {
            availableQuantity = inventoryInfo.availableQuantity
          } else {
            // If inventoryInfo not found, calculate availableQuantity directly
            // NOTE: This block cannot be 'await' since .map callback is not async. Use a default value or refactor above to pre-compute for all needed inventoryItemIds.
            availableQuantity = 0
          }
          
          // Calculate remainingQuantity: requiredQuantity - (blockedQuantity + quantityIssued)
          // This accounts for both blocked and issued quantities
          remainingQuantity = item.requiredQuantity - ((item.blockedQuantity || 0) + quantityIssued)
          
          // Status: completed if remainingQuantity <= 0, otherwise pending
          status = remainingQuantity <= 0 ? "completed" : "pending"
        } else {
          // Items without inventoryItemId: remainingQuantity = requiredQuantity - (blockedQuantity + quantityIssued)
          remainingQuantity = item.requiredQuantity - ((item.blockedQuantity || 0) + quantityIssued)
          status = remainingQuantity <= 0 ? "completed" : "pending"
        }

        return {
          ...item,
          availableQuantity,
          remainingQuantity,
          status,
          blockedQuantity: item.blockedQuantity || 0,
          quantityIssued: quantityIssued,
        }
      })


      return {
        ...procurement,
        items: itemsWithRecalculatedQuantities,
      }
    })

    // Filter procurements that have at least one unfulfilled item (where requiredQuantity is not available)
    let projectsWithUnfulfilledItems = procurementsWithRecalculatedQuantities
      .filter((procurement: any) => procurement.items.length > 0)
      .map((procurement: any) => {
        const project = procurement.project
        const unfulfilledItems = procurement.items

        // Calculate summary statistics
        // Group items by inventoryItemId to avoid double-counting shared inventory
        const inventoryGroups = new Map<string, { availableQuantity: number; items: any[] }>()
        const itemsWithoutInventory: any[] = []
        
        unfulfilledItems.forEach((item: any) => {
          if (item.inventoryItemId) {
            if (!inventoryGroups.has(item.inventoryItemId)) {
              inventoryGroups.set(item.inventoryItemId, {
                availableQuantity: item.availableQuantity,
                items: [],
              })
            }
            inventoryGroups.get(item.inventoryItemId)!.items.push(item)
          } else {
            itemsWithoutInventory.push(item)
          }
        })

        // Calculate totals based on grouped inventory
        const totalRequired = unfulfilledItems.reduce(
          (sum: number, item: any) => sum + item.requiredQuantity,
          0
        )
        
        // totalAvailable: sum of unique inventory quantities (each inventory counted once)
        // Items without inventory contribute 0 to available quantity
        const totalAvailable = Array.from(inventoryGroups.values()).reduce(
          (sum: number, group: any) => sum + group.availableQuantity,
          0
        )
        
        // totalRemaining: sum of remainingQuantity for all unfulfilled items
        // remainingQuantity = requiredQuantity - blockedQuantity, so this shows total items still needed
        const totalRemaining = unfulfilledItems.reduce(
          (sum: number, item: any) => sum + (item.remainingQuantity || 0),
          0
        )
        
        // totalShortage: Calculate shortage based on sum of blockedQuantity per inventory item
        // Shortage = sum(blockedQuantity) - availableQuantity (when sum > availableQuantity)
        // This shows how much more we're trying to block than what's available in inventory
        const inventoryBlockedQtyMap = new Map<string, number>()

        // First, sum all blockedQuantity per inventory item
        unfulfilledItems.forEach((item: any) => {
          if (item.inventoryItemId) {
            const current = inventoryBlockedQtyMap.get(item.inventoryItemId) || 0
            inventoryBlockedQtyMap.set(item.inventoryItemId, current + (item.blockedQuantity || 0))
          }
        })

        // Then calculate shortage per inventory item
        // Shortage = sum(blockedQuantity from procurement items) - totalQuantity (when sum > totalQuantity)
        const totalShortage = Array.from(inventoryBlockedQtyMap.entries()).reduce((sum: number, [inventoryItemId, totalBlockedQty]) => {
          const inventoryInfo = inventoryShortageMap.get(inventoryItemId)
          if (!inventoryInfo) {
            return sum
          }
          
          // Use totalQuantity directly (not availableQuantity which includes inventory blockQty)
          const totalQty = inventoryInfo.totalQuantity
          // Shortage = totalBlockedQty - totalQty (when totalBlockedQty > totalQty)
          const shortage = Math.max(0, totalBlockedQty - totalQty)
          return sum + shortage
        }, 0)

        return {
          projectId: project.id,
          projectName: project.name,
          projectStatus: project.status,
          projectStatusLabel: getStatusLabel(project.status),
          clientName: project.clientName,
          location: [
            project.locationAddress,
            project.locationCity,
            project.locationState,
          ]
            .filter(Boolean)
            .join(", "),
          createdAt: project.createdAt,
          procurementId: procurement.id,
          procurementStatus: procurement.status,
          procurementStatusLabel: getStatusLabel(procurement.status),
          stage: procurement.stage,
          unfulfilledItemsCount: unfulfilledItems.length,
          totalRequired,
          totalAvailable,
          totalRemaining,
          totalShortage, // Add this new field
          unfulfilledItems: unfulfilledItems.map((item: any) => ({
            id: item.id,
            inventoryItemId: item.inventoryItemId || null,
            itemName: item.itemName,
            itemCategory: item.itemCategory,
            requiredQuantity: item.requiredQuantity,
            availableQuantity: item.availableQuantity,
            remainingQuantity: item.remainingQuantity,
            blockedQuantity: item.blockedQuantity || 0,
            quantityIssued: item.quantityIssued || 0,
            unit: item.unit,
            status: item.status,
            statusLabel: getStatusLabel(item.status),
            inventoryItem: item.inventoryItem,
          })),
        }
      })

    // Apply search filter
    if (search) {
      projectsWithUnfulfilledItems = projectsWithUnfulfilledItems.filter(
        (project: any) =>
          project.projectName.toLowerCase().includes(search.toLowerCase()) ||
          project.clientName?.toLowerCase().includes(search.toLowerCase()) ||
          project.location.toLowerCase().includes(search.toLowerCase())
      )
    }

    // Group by project (since a project can have multiple procurements)
    const projectMap = new Map()
    projectsWithUnfulfilledItems.forEach((item: any) => {
      const projectId = item.projectId
      if (!projectMap.has(projectId)) {
        projectMap.set(projectId, {
          projectId,
          projectName: item.projectName,
          projectStatus: item.projectStatus,
          projectStatusLabel: item.projectStatusLabel,
          clientName: item.clientName,
          location: item.location,
          createdAt: item.createdAt,
          procurements: [],
          totalUnfulfilledItems: 0,
          totalRequired: 0,
          totalAvailable: 0,
          totalRemaining: 0,
          totalShortage: 0, // Add this
        })
      }

      const project = projectMap.get(projectId)
      project.procurements.push({
        procurementId: item.procurementId,
        procurementStatus: item.procurementStatus,
        procurementStatusLabel: item.procurementStatusLabel,
        stage: item.stage,
        unfulfilledItems: item.unfulfilledItems,
        unfulfilledItemsCount: item.unfulfilledItemsCount,
      })
      project.totalUnfulfilledItems += item.unfulfilledItemsCount
      project.totalRequired += item.totalRequired
      project.totalAvailable += item.totalAvailable
      project.totalRemaining += item.totalRemaining
      project.totalShortage += item.totalShortage // Sum the shortage from each procurement instead of recalculating
    })

    const result = Array.from(projectMap.values())

    // Transform projects to items (same logic as component)
    const itemMap = new Map<string, {
      inventoryItemId: string | null
      itemName: string
      itemCategory: string
      unit: string
      totalAvailable: number
      totalBlocked: number
      totalIssued: number
      totalShortage: number
      projects: Array<{
        projectId: string
        projectName: string
        procurementId: string
        stageName: string
        requiredQuantity: number
        blockedQuantity: number
        quantityIssued: number
      }>
    }>()

    result.forEach((project) => {
      project.procurements.forEach((procurement: any) => {
        procurement.unfulfilledItems.forEach((item: any) => {
          const key = item.inventoryItemId || `${item.itemName}_${item.itemCategory}`
          
          if (!itemMap.has(key)) {
            itemMap.set(key, {
              inventoryItemId: item.inventoryItemId,
              itemName: item.itemName,
              itemCategory: item.itemCategory,
              unit: item.unit,
              totalAvailable: item.availableQuantity || 0,
              totalBlocked: 0,
              totalIssued: 0,
              totalShortage: 0,
              projects: [],
            })
          }

          const itemGroup = itemMap.get(key)!
          itemGroup.totalBlocked += item.blockedQuantity || 0
          itemGroup.totalIssued += item.quantityIssued || 0
          
          itemGroup.projects.push({
            projectId: project.projectId,
            projectName: project.projectName,
            procurementId: procurement.procurementId,
            stageName: procurement.stage.title || procurement.stage.name,
            requiredQuantity: item.requiredQuantity,
            blockedQuantity: item.blockedQuantity || 0,
            quantityIssued: item.quantityIssued || 0,
          })
        })
      })
    })

    // Calculate shortage for each item
    itemMap.forEach((item) => {
      item.totalShortage = Math.max(0, item.totalBlocked - item.totalAvailable)
    })

    let items = Array.from(itemMap.values())

    // Apply search filter at item level
    if (search) {
      const searchLower = search.toLowerCase().trim()
      items = items.filter((item) => {
        const matchesItemName = item.itemName.toLowerCase().includes(searchLower)
        const matchesCategory = item.itemCategory.toLowerCase().includes(searchLower)
        const matchesProjectName = item.projects.some(
          (project) => project.projectName.toLowerCase().includes(searchLower)
        )
        const matchesStageName = item.projects.some(
          (project) => project.stageName.toLowerCase().includes(searchLower)
        )
        return matchesItemName || matchesCategory || matchesProjectName || matchesStageName
      })
    }

    // Apply category filter
    if (category) {
      items = items.filter((item) =>
        item.itemCategory.toLowerCase() === category.toLowerCase()
      )
    }

    // Paginate items
    const totalItems = items.length
    const totalPages = Math.ceil(totalItems / limit)
    const skip = (page - 1) * limit
    const paginatedItems = items.slice(skip, skip + limit)

    return NextResponse.json({
      success: true,
      data: paginatedItems,
      pagination: {
        page,
        limit,
        total: totalItems,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    })
  } catch (error) {
    console.error("Error fetching projects with unfulfilled items:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch projects with unfulfilled items" },
      { status: 500 }
    )
  }
}

