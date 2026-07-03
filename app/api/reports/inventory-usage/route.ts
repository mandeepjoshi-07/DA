import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const category = searchParams.get("category")

    const companyFilter: any = { companyId: user.companyId }

    if (category && category !== "all") {
      companyFilter.category = category
    }

    const dateFilter: any = {}
    if (startDate) {
      dateFilter.gte = new Date(`${startDate}T00:00:00.000Z`)
    }
    if (endDate) {
      dateFilter.lte = new Date(`${endDate}T23:59:59.999Z`)
    }

    // Get inventory items with their actual stock from Inventory table
    const inventoryItems = await prisma.inventoryItem.findMany({
      where: companyFilter,
      include: {
        inventory: {
          where: { companyId: user.companyId },
          select: { quantity: true, blockQty: true, isSoldOut: true },
        },
      },
    })

    // Get valid project IDs for this company to avoid orphaned record errors
    const validProjects = await prisma.project.findMany({
      where: { companyId: user.companyId },
      select: { id: true },
    })
    const validProjectIds = validProjects.map((p) => p.id)

    // Get project inventory usage with detailed information (filtered by date for usage reports)
    const projectInventoryItems = await prisma.projectInventoryItem.findMany({
      where: {
        ...companyFilter,
        projectId: { in: validProjectIds },
        ...(Object.keys(dateFilter).length > 0 && { createdAt: dateFilter }),
      },
      include: {
        inventoryItem: {
          select: {
            id: true,
            name: true,
            category: true,
            unit: true,
            sku: true,
          },
        },
        project: {
          select: {
            id: true,
            name: true,
            clientName: true,
            status: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    })


    const usageByCategory = projectInventoryItems.reduce((acc: any, item) => {
      const category = item.inventoryItem?.category || "Uncategorized"
      if (!acc[category]) {
        acc[category] = {
          category,
          totalQuantity: 0,
          totalValue: 0,
          itemCount: 0,
          projects: new Set(),
        }
      }
      acc[category].totalQuantity += item.quantity
      acc[category].totalValue += Number(item.unitPrice || 0) * item.quantity
      acc[category].itemCount += 1
      acc[category].projects.add(item.projectId)
      return acc
    }, {})

    // Format category usage
    const categoryUsage = Object.values(usageByCategory).map((cat: any) => ({
      ...cat,
      projects: cat.projects.size,
    }))

    // Calculate usage by item
    const usageByItem = projectInventoryItems.reduce((acc: any, item) => {
      const itemId = item.inventoryItemId || "unknown"
      const itemName = item.inventoryItem?.name || "Unknown Item"

      if (!acc[itemId]) {
        acc[itemId] = {
          itemId,
          itemName,
          category: item.inventoryItem?.category || "Uncategorized",
          unit: item.inventoryItem?.unit || "unit",
          totalQuantity: 0,
          totalValue: 0,
          usageCount: 0,
          projects: new Set(),
        }
      }
      acc[itemId].totalQuantity += item.quantity
      acc[itemId].totalValue += Number(item.unitPrice || 0) * item.quantity
      acc[itemId].usageCount += 1
      acc[itemId].projects.add(item.projectId)
      return acc
    }, {})

    // Format item usage
    const itemUsage = Object.values(usageByItem).map((item: any) => ({
      ...item,
      projects: item.projects.size,
    }))

    // Calculate current stock levels from Inventory table (quantity & blockQty)
    const stockLevels = inventoryItems.map((item: any) => {
      // Sum across all inventory batches for this item
      const totalQuantity  = (item.inventory as any[]).reduce((s: number, inv: any) => s + (inv.quantity  || 0), 0)
      const totalBlockQty  = (item.inventory as any[]).reduce((s: number, inv: any) => s + (inv.blockQty  || 0), 0)
      const currentStock   = totalQuantity
      const availableStock = Math.max(0, totalQuantity - totalBlockQty)

      return {
        itemId:         item.id,
        itemName:       item.name,
        category:       item.category,
        unit:           item.unit,
        currentStock,
        blockedQty:     totalBlockQty,
        availableStock,
        lowStock:       Number(item.minStock || 0) > 0 && currentStock <= Number(item.minStock || 0),
      }
    })

    // Summary
    const totalItems = inventoryItems.length
    const totalUsed = projectInventoryItems.reduce((sum, item) => sum + item.quantity, 0)
    const totalValue = projectInventoryItems.reduce(
      (sum, item) => sum + Number(item.unitPrice || 0) * item.quantity,
      0
    )

    // Detailed usage records with project and item information
    const detailedUsage = projectInventoryItems.map((pi) => ({
      id: pi.id,
      itemName: pi.inventoryItem?.name || "Unknown",
      itemSku: pi.inventoryItem?.sku || "N/A",
      category: pi.inventoryItem?.category || "Uncategorized",
      unit: pi.inventoryItem?.unit || "unit",
      quantity: pi.quantity,
      unitPrice: Number(pi.unitPrice || 0),
      totalValue: Number(pi.unitPrice || 0) * pi.quantity,
      projectName: pi.project?.name || "Unknown Project",
      projectClient: pi.project?.clientName || "N/A",
      projectStatus: pi.project?.status || "N/A",
      supplierName: "N/A", // Supplier information not directly available on InventoryItem
      usageDate: pi.createdAt,
    }))

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          totalItems,
          totalUsed,
          totalValue: Math.round(totalValue * 100) / 100,
          lowStockItems: stockLevels.filter((s) => s.lowStock).length,
        },
        categoryUsage,
        itemUsage,
        stockLevels,
        detailedUsage, // New detailed usage records
      },
    })
  } catch (error) {
    console.error("Get inventory usage report error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

