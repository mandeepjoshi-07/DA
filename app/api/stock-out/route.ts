import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"
import { createMaintenanceTasksAndRecords } from "@/lib/utils/maintenance-scheduler"

const stockOutQuerySchema = z.object({
  page: z.string().optional().default("1"),
  limit: z.string().optional().default("20"),
  projectId: z.string().optional(),
  itemId: z.string().optional(),
  supplierId: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  search: z.string().optional(),
  sortBy: z.string().optional().default("issuedAt"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
  stockOutType: z.enum(["PROJECT", "INDIVIDUAL", "SERVICE"]).optional(),
  assignedToId: z.string().optional(),
  amcId: z.string().optional(),
})

const stockOutItemSchema = z.object({
  procurementItemId: z.string().optional().nullable(),
  inventoryId: z.string().min(1, "Inventory ID is required"),
  quantity: z.number().int().min(1, "Quantity must be at least 1"),
  serialNumbers: z.array(z.string()).optional(),
  serialNumber: z.string().optional().default(""),
  supplierId: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
  templateId: z.string().optional().nullable(),
  templateName: z.string().optional().nullable(),
})

function generateServiceVisits(template: any, installationDate: Date): any[] {
  const base = new Date(installationDate)
  let vpy: number
  if (template.visitsPerYear && template.visitsPerYear > 0) {
    vpy = template.visitsPerYear
  } else {
    switch (template.frequency) {
      case "daily":     vpy = 365; break
      case "weekly":    vpy = 52;  break
      case "monthly":   vpy = 12;  break
      case "quarterly": vpy = 4;   break
      case "yearly":    vpy = 1;   break
      case "custom":
        vpy = template.frequencyDays && template.frequencyDays > 0
          ? Math.round(365 / template.frequencyDays) : 12
        break
      default: vpy = 4
    }
  }
  const intervalDays = Math.round(365 / vpy)
  return Array.from({ length: vpy }, (_, i) => ({
    visitNo:     i + 1,
    date:        new Date(base.getTime() + intervalDays * (i + 1) * 86400000).toISOString().split("T")[0],
    assignedTo:  null,
    assignedName: null,
    status:      "pending",
  }))
}

// Project type - projectId required
const createProjectStockOutSchema = z.object({
  stockOutType: z.literal("PROJECT"),
  projectId: z.string().min(1, "Project is required"),
  assignedToId: z.string().optional().nullable(),
  items: z.array(stockOutItemSchema).min(1, "At least one item is required"),
})

// Individual type - invoice, client optional
const createIndividualStockOutSchema = z.object({
  stockOutType: z.literal("INDIVIDUAL"),
  clientId: z.string().optional().nullable(),
  invoiceId: z.string().optional().nullable(),
  assignedToId: z.string().optional().nullable(),
  items: z.array(stockOutItemSchema).min(1, "At least one item is required"),
})

// Service type - amcId required
const createServiceStockOutSchema = z.object({
  stockOutType: z.literal("SERVICE"),
  amcId: z.string().min(1, "AMC is required"),
  invoiceId: z.string().optional().nullable(),
  assignedToId: z.string().optional().nullable(),
  items: z.array(stockOutItemSchema).min(1, "At least one item is required"),
})

// Union discriminated by stockOutType (fallback to PROJECT for legacy requests)
const createStockOutSchema = z.discriminatedUnion("stockOutType", [
  createProjectStockOutSchema,
  createIndividualStockOutSchema,
  createServiceStockOutSchema,
]).or(
  // Legacy: no stockOutType field → treat as PROJECT
  z.object({
    projectId: z.string().min(1, "Project is required"),
    assignedToId: z.string().optional().nullable(),
    items: z.array(stockOutItemSchema).min(1, "At least one item is required"),
  }).transform((d) => ({ ...d, stockOutType: "PROJECT" as const }))
)

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const queryParams = {
      page: searchParams.get("page") || "1",
      limit: searchParams.get("limit") || "20",
      projectId: searchParams.get("projectId") || undefined,
      itemId: searchParams.get("itemId") || undefined,
      supplierId: searchParams.get("supplierId") || undefined,
      dateFrom: searchParams.get("dateFrom") || undefined,
      dateTo: searchParams.get("dateTo") || undefined,
      search: searchParams.get("search") || undefined,
      sortBy: searchParams.get("sortBy") || "issuedAt",
      sortOrder: (searchParams.get("sortOrder") || "desc") as "asc" | "desc",
      stockOutType: searchParams.get("stockOutType") as "PROJECT" | "INDIVIDUAL" | "SERVICE" | undefined || undefined,
      assignedToId: searchParams.get("assignedToId") || undefined,
      amcId: searchParams.get("amcId") || undefined,
    }

    const validatedQuery = stockOutQuerySchema.parse(queryParams)

    const page = Number.parseInt(validatedQuery.page)
    const limit = Number.parseInt(validatedQuery.limit)
    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {
      companyId: user.companyId,
    }

    if (validatedQuery.projectId) {
      where.projectId = validatedQuery.projectId
    }

    if (validatedQuery.supplierId) {
      where.items = {
        some: {
          supplierId: validatedQuery.supplierId,
        },
      }
    }

    if (validatedQuery.itemId) {
      where.items = {
        some: {
          OR: [
            { inventoryId: validatedQuery.itemId },
            { procurementItemId: validatedQuery.itemId },
          ],
        },
      }
    }

    if (validatedQuery.dateFrom || validatedQuery.dateTo) {
      where.issuedAt = {}
      if (validatedQuery.dateFrom) {
        where.issuedAt.gte = new Date(validatedQuery.dateFrom)
      }
      if (validatedQuery.dateTo) {
        const dateTo = new Date(validatedQuery.dateTo)
        dateTo.setHours(23, 59, 59, 999)
        where.issuedAt.lte = dateTo
      }
    }

    if (validatedQuery.stockOutType) {
      where.stockOutType = validatedQuery.stockOutType
    }

    if (validatedQuery.assignedToId) {
      where.assignedToId = validatedQuery.assignedToId
    }

    if (validatedQuery.amcId) {
      where.amcId = validatedQuery.amcId
    }

    if (validatedQuery.search) {
      where.OR = [
        { project: { name: { contains: validatedQuery.search } } },
        { project: { clientName: { contains: validatedQuery.search } } },
        { project: { clientPhone: { contains: validatedQuery.search } } },
        { client: { name: { contains: validatedQuery.search } } },
        { invoice: { invoiceNumber: { contains: validatedQuery.search } } },
        { invoice: { clientName: { contains: validatedQuery.search } } },
        { amc: { contractNo: { contains: validatedQuery.search } } },
        { items: { some: { serialNumber: { contains: validatedQuery.search } } } },
        { items: { some: { inventory: { inventoryItem: { name: { contains: validatedQuery.search } } } } } },
        { items: { some: { inventory: { inventoryItem: { category: { contains: validatedQuery.search } } } } } },
      ]
    }

    // Get total count
    const totalCount = await prisma.stockOut.count({ where })

    // Handle sorting by quantityIssued (which requires aggregation)
    const isSortingByQuantity = validatedQuery.sortBy === "quantityIssued"

    let stockOuts: any[]
    
    const stockOutInclude = {
      project: {
        select: {
          id: true,
          name: true,
          clientName: true,
          clientPhone: true,
          status: true,
        },
      },
      client: {
        select: { id: true, name: true, phone: true },
      },
      amc: {
        select: { id: true, contractNo: true, startDate: true, endDate: true },
      },
      invoice: {
        select: { id: true, invoiceNumber: true, clientName: true, status: true, total: true },
      },
      assignedTo: {
        select: { id: true, firstName: true, lastName: true, email: true },
      },
      issuedBy: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      },
      items: {
        select: {
          id: true,
          procurementItemId: true,
          inventoryId: true,
          quantity: true,
          serialNumber: true,
          supplierId: true,
          remarks: true,
          returnItems: { select: { quantity: true } },
          procurementItem: {
            select: {
              id: true,
              itemCategory: true,
              itemName: true,
              unit: true,
            },
          },
          inventory: {
            include: {
              inventoryItem: {
                select: {
                  id: true,
                  name: true,
                  category: true,
                  unit: true,
                  capacity: true,
                },
              },
              supplier: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          supplier: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      receipts: {
        select: {
          id: true,
          fileName: true,
          originalName: true,
          fileType: true,
          fileSize: true,
          filePath: true,
          createdAt: true,
          uploadedBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      },
    }

    if (isSortingByQuantity) {
      const allStockOuts = await prisma.stockOut.findMany({
        where,
        include: stockOutInclude,
      })

      // Calculate total quantity for each stock out and sort
      const stockOutsWithQuantity = allStockOuts.map((stockOut) => ({
        ...stockOut,
        totalQuantity: stockOut.items.reduce((sum, item) => sum + item.quantity, 0),
      }))

      stockOutsWithQuantity.sort((a, b) => {
        const comparison = a.totalQuantity - b.totalQuantity
        return validatedQuery.sortOrder === "asc" ? comparison : -comparison
      })

      // Apply pagination
      stockOuts = stockOutsWithQuantity.slice(skip, skip + limit)
    } else {
      stockOuts = await prisma.stockOut.findMany({
        where,
        include: stockOutInclude,
        orderBy: {
          [validatedQuery.sortBy]: validatedQuery.sortOrder,
        },
        skip,
        take: limit,
      })

      stockOuts = stockOuts.map((stockOut) => ({
        ...stockOut,
        totalQuantity: stockOut.items.reduce((sum:any, item:any) => sum + item.quantity, 0),
      }))
    }

    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      success: true,
      data: {
        items: stockOuts,
        pagination: {
          page,
          limit,
          totalCount,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.issues },
        { status: 400 }
      )
    }
    console.error("Error fetching stock outs:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch stock outs" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = createStockOutSchema.parse(body)

    const stockOutType = (validatedData as any).stockOutType || "PROJECT"
    const projectId = (validatedData as any).projectId || null
    const clientId = (validatedData as any).clientId || null
    const amcId = (validatedData as any).amcId || null
    const invoiceId = (validatedData as any).invoiceId || null
    const assignedToId = (validatedData as any).assignedToId || null

    // Group items by procurementItemId, falling back to inventoryId so each
    // distinct item gets its own deduction pass when no procurement link exists.
    const itemsByProcurement = new Map<string, typeof validatedData.items>()
    validatedData.items.forEach((item) => {
      const key = item.procurementItemId || `no-procurement:${item.inventoryId || 'unknown'}`
      if (!itemsByProcurement.has(key)) {
        itemsByProcurement.set(key, [])
      }
      itemsByProcurement.get(key)!.push(item)
    })

    // For PROJECT type verify project belongs to company
    let project: any = null
    if (stockOutType === "PROJECT" && projectId) {
      project = await prisma.project.findFirst({
        where: { id: projectId, companyId: user.companyId },
      })
      if (!project) {
        return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
      }
    }

    // For SERVICE type verify AMC belongs to company
    if (stockOutType === "SERVICE" && amcId) {
      const amc = await prisma.amc.findFirst({
        where: { id: amcId, companyId: user.companyId },
      })
      if (!amc) {
        return NextResponse.json({ success: false, error: "AMC not found" }, { status: 404 })
      }
    }

    // Pre-fetch all procurement items
    const procurementItemIds = Array.from(itemsByProcurement.keys())
      .filter((id) => !id.startsWith('no-procurement'))

    const procurementItemsMap = new Map<string, any>()
    if (procurementItemIds.length > 0) {
      const procurementItems = await prisma.procurementItem.findMany({
        where: {
          id: { in: procurementItemIds },
          companyId: user.companyId,
        },
      })
      procurementItems.forEach((item) => {
        procurementItemsMap.set(item.id, item)
      })
    }

    // Use transaction to ensure data consistency
    const result = await prisma.$transaction(
      async (tx) => {
        // Create stock out record
        const stockOut = await tx.stockOut.create({
          data: {
            stockOutType,
            projectId: projectId || undefined,
            clientId: clientId || undefined,
            amcId: amcId || undefined,
            invoiceId: invoiceId || undefined,
            assignedToId: assignedToId || undefined,
            companyId: user.companyId as string,
            issuedById: user.id,
            issuedAt: new Date(),
          },
        })

        const stockOutItems = []
        const procurementItemUpdates = new Map<string, number>()

        // Process each procurement item group
        for (const [procurementItemId, items] of itemsByProcurement.entries()) {
          // Calculate total quantity for this procurement item
          const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0)
          
          // Collect all serial numbers from all items in this group
          // Serial numbers come as comma-separated string from frontend
          const allSerialNumbers: string[] = []
          items.forEach((item) => {
            if (item.serialNumber && item.serialNumber.trim() !== "") {
              // Split comma-separated serial numbers
              const serials = item.serialNumber.split(',').map(s => s.trim()).filter(s => s)
              allSerialNumbers.push(...serials)
            } else if (item.serialNumbers && Array.isArray(item.serialNumbers) && item.serialNumbers.length > 0) {
              // Handle array format (legacy)
              allSerialNumbers.push(...item.serialNumbers.map(s => String(s).trim()).filter(s => s))
            }
          })
          
          // Remove duplicates
          const uniqueSerialNumbers = Array.from(new Set(allSerialNumbers))

          // Get procurement item if exists
          const procurementItem = !procurementItemId.startsWith('no-procurement')
            ? procurementItemsMap.get(procurementItemId)
            : null

          // Get inventoryItemId from first item or procurement item
          let inventoryItemId: string | null = null
          if (procurementItem) {
            inventoryItemId = procurementItem.inventoryItemId
          } else if (items[0].inventoryId) {
            const firstInventory = await tx.inventory.findUnique({
              where: { id: items[0].inventoryId },
              select: { inventoryItemId: true },
            })
            inventoryItemId = firstInventory?.inventoryItemId || null
          }

          // Handle serial numbers: mark those inventory records as sold out
          const serialNumberInventoryIds: string[] = []
          if (uniqueSerialNumbers.length > 0 && inventoryItemId) {
            // Find inventory records by serial numbers
            const inventoryWithSerials = await tx.inventory.findMany({
              where: {
                inventoryItemId: inventoryItemId,
                serialNumber: { in: uniqueSerialNumbers },
                companyId: user.companyId as string,
                isSoldOut: false,
              },
            })

            // Mark serial numbers as sold out
            for (const inv of inventoryWithSerials) {
              await tx.inventory.update({
                where: { id: inv.id },
                data: {
                  isSoldOut: true,
                  quantity: 0, // Serial number items are sold individually
                },
              })
              serialNumberInventoryIds.push(inv.id)
            }
          }

          // Calculate remaining quantity after serial numbers
          // If we have 5 total quantity and 3 serial numbers, remaining = 2 (non-serialized)
          const serialNumberQty = uniqueSerialNumbers.length
          const remainingQty = Math.max(0, totalQuantity - serialNumberQty)

          // Handle remaining quantity (non-serialized or additional quantity)
          if (remainingQty > 0 && inventoryItemId) {
            // Get available inventory records (non-serialized, not sold out)
            const availableInventory = await tx.inventory.findMany({
              where: {
                inventoryItemId: inventoryItemId,
                companyId: user.companyId as string,
                isSoldOut: false,
                serialNumber: null, // Non-serialized items
              },
              orderBy: {
                createdAt: 'asc', // FIFO
              },
            })

            // Distribute remaining quantity across inventory records
            let qtyToDistribute = remainingQty
            for (const inv of availableInventory) {
              if (qtyToDistribute <= 0) break

              const qtyToTake = Math.min(qtyToDistribute, inv.quantity)
              const newQuantity = inv.quantity - qtyToTake

              await tx.inventory.update({
                where: { id: inv.id },
                data: {
                  quantity: newQuantity,
                  isSoldOut: newQuantity <= 0,
                },
              })

              qtyToDistribute -= qtyToTake
            }

            if (qtyToDistribute > 0) {
              throw new Error(
                `Insufficient quantity. Requested: ${totalQuantity}, Available: ${totalQuantity - qtyToDistribute}`
              )
            }
          }

          // Create single stock out item for this procurement item
          // Ensure inventoryId is a string (required by Prisma)
          const inventoryId = items[0].inventoryId
          if (!inventoryId) {
            throw new Error(`inventoryId is required for stock out item`)
          }

          const stockOutItem = await tx.stockOutItem.create({
            data: {
              stockOutId: stockOut.id,
              procurementItemId: !procurementItemId.startsWith('no-procurement') ? procurementItemId : null,
              inventoryId: inventoryId, // Now guaranteed to be a string
              quantity: totalQuantity, // Total quantity for this procurement item (includes serial + non-serial)
              serialNumber: uniqueSerialNumbers.length > 0 ? uniqueSerialNumbers.join(', ') : "", // All serial numbers comma-separated
              supplierId: items[0].supplierId || null,
              remarks: items[0].remarks || null,
              companyId: user.companyId as string,
            },
          })

          stockOutItems.push(stockOutItem)

          // Release blockQty from procurement item
          if (!procurementItemId.startsWith('no-procurement') && procurementItem) {
            const toRelease = Math.min(totalQuantity, procurementItem.blockedQuantity || 0)
            if (toRelease > 0) {
              const newBlockedQuantity = Math.max(0, (procurementItem.blockedQuantity || 0) - toRelease)
              await tx.procurementItem.update({
                where: { id: procurementItemId },
                data: {
                  blockedQuantity: newBlockedQuantity,
                },
              })
            }
          }
        }

        // Batch update procurement items
        for (const [procurementItemId, quantityToAdd] of procurementItemUpdates.entries()) {
          const procurementItem = procurementItemsMap.get(procurementItemId)
          if (procurementItem) {
            // Get current blockedQuantity (may have been decremented by FIFO logic above)
            const currentProcurementItem = await tx.procurementItem.findUnique({
              where: { id: procurementItemId },
              select: {
                blockedQuantity: true,
              },
            })
            const currentBlockedQty = currentProcurementItem?.blockedQuantity || 0
            
            // Calculate total quantityIssued from all stock out items (including newly created ones)
            const allStockOutItems = await tx.stockOutItem.findMany({
              where: {
                procurementItemId: procurementItemId,
                companyId: user.companyId as string,
              },
            })
            const totalQuantityIssued = allStockOutItems.reduce(
              (sum: number, item: any) => sum + (item.quantity || 0),
              0
            )
            
            // Recalculate remainingQuantity: requiredQuantity - (blockedQuantity + quantityIssued)
            // This accounts for both blocked and issued quantities
            const newRemainingQuantity = procurementItem.requiredQuantity - (currentBlockedQty + totalQuantityIssued)

            // Update remainingQuantity and status (blockedQuantity already decremented by FIFO logic above)
            await tx.procurementItem.update({
              where: { id: procurementItemId },
              data: {
                remainingQuantity: newRemainingQuantity,
                status:
                  totalQuantityIssued >= procurementItem.requiredQuantity
                    ? "fully_issued"
                    : newRemainingQuantity <= 0
                    ? "completed"
                    : procurementItem.status,
              },
            })
          }
        }

        // Fetch created stock out with all relations
        const createdStockOut = await tx.stockOut.findUnique({
          where: { id: stockOut.id },
          include: {
            project: {
              select: { id: true, name: true, clientName: true, clientPhone: true, status: true, currency: true },
            },
            client: { select: { id: true, name: true } },
            amc: { select: { id: true, contractNo: true } },
            assignedTo: { select: { id: true, firstName: true, lastName: true } },
            issuedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
            items: {
              select: {
                id: true,
                procurementItemId: true,
                inventoryId: true,
                quantity: true,
                serialNumber: true,
                supplierId: true,
                remarks: true,
                procurementItem: { select: { id: true, itemCategory: true, itemName: true, unit: true } },
                inventory: {
                  include: {
                    inventoryItem: {
                      select: { id: true, name: true, category: true, unit: true, capacity: true, maintenanceTemplateId: true },
                    },
                    supplier: { select: { id: true, name: true } },
                  },
                },
                supplier: { select: { id: true, name: true } },
              },
            },
          },
        })

        if (!createdStockOut) {
          throw new Error("Failed to create stock out")
        }

        const maintenanceItems: Array<{ inventoryId: string; itemName: string; quantity: number; stockOutItemId: string }> = []
        for (const stockOutItem of createdStockOut.items) {
          if (stockOutItem.inventory?.inventoryItem?.maintenanceTemplateId) {
            for (let i = 0; i < stockOutItem.quantity; i++) {
              maintenanceItems.push({
                inventoryId: stockOutItem.inventoryId,
                itemName: stockOutItem.inventory.inventoryItem.name,
                quantity: 1,
                stockOutItemId: stockOutItem.id,
              })
            }
          }
        }

        // Collect items that have a templateId for project-service creation
        const templateItems: Array<{ stockOutItemId: string; inventoryId: string; itemName: string; itemCategory: string; itemUnit: string; quantity: number; templateId: string; templateName: string }> = []
        const allItems = validatedData.items as any[]
        for (const submitted of allItems) {
          if (submitted.templateId) {
            const matchedItem = stockOutItems.find(si => si.inventoryId === submitted.inventoryId)
            if (matchedItem) {
              const invItem = createdStockOut.items.find(ci => ci.id === matchedItem.id)
              templateItems.push({
                stockOutItemId: matchedItem.id,
                inventoryId:    submitted.inventoryId,
                itemName:       invItem?.inventory?.inventoryItem?.name || invItem?.procurementItem?.itemName || "Item",
                itemCategory:   invItem?.inventory?.inventoryItem?.category || invItem?.procurementItem?.itemCategory || "AC Systems",
                itemUnit:       invItem?.inventory?.inventoryItem?.unit || invItem?.procurementItem?.unit || "units",
                quantity:       submitted.quantity,
                templateId:     submitted.templateId,
                templateName:   submitted.templateName || "",
              })
            }
          }
        }

        // For INDIVIDUAL type, fetch invoice client info for MachineContract creation
        let invoiceClient: { clientName: string | null; clientEmail: string | null; clientPhone: string | null; clientId: string | null } | null = null
        if (stockOutType === "INDIVIDUAL" && invoiceId) {
          const inv = await tx.invoice.findUnique({
            where: { id: invoiceId },
            select: {
              invoiceNumber: true,
              clientName:    true,
              clientEmail:   true,
              clientAddress: true,
              projectId:     true,
              project:       { select: { id: true, clientName: true, clientPhone: true, clientEmail: true } },
            },
          })
          if (inv) invoiceClient = {
            clientName:    inv.clientName || inv.project?.clientName || null,
            clientEmail:   inv.clientEmail || inv.project?.clientEmail || null,
            clientPhone:   inv.project?.clientPhone || null,
            clientId:      null,
            invoiceNumber: inv.invoiceNumber || null,
          } as any
        }

        return { stockOut, items: stockOutItems, maintenanceItems, templateItems, project: createdStockOut.project || null, invoiceClient, userId: user.id, companyId: user.companyId as string }
      },
      {
        timeout: 30000,
      }
    )

    // Create maintenance records for all stock out items (outside transaction)
    const maintenanceWarnings: string[] = []
    const maintenanceErrors: string[] = []
    let maintenanceCreated = 0

    if (result.maintenanceItems && result.maintenanceItems.length > 0 && result.companyId) {
      try {
        console.log(`[Stock Out] Processing ${result.maintenanceItems.length} items for maintenance scheduling`)
        
        // Create maintenance records directly without requiring workflow stage
        // For project-based stock-outs, pass the project. For individual stock-outs, pass null.
        const maintenanceResult = await createMaintenanceTasksAndRecords(
          result.maintenanceItems,
          result.project || null, // Can be null for individual stock-outs
          null, // No longer require workflow stage ID
          result.companyId,
          result.userId
        )

        if (maintenanceResult) {
          maintenanceCreated = maintenanceResult.maintenanceRecords?.length || 0
          const tasksCreated = maintenanceResult.workflowTasks?.length || 0
          console.log(`[Stock Out] Created ${maintenanceCreated} maintenance records${tasksCreated > 0 ? ` and ${tasksCreated} workflow tasks` : ''}`)
          
          if (maintenanceResult.warnings && maintenanceResult.warnings.length > 0) {
            maintenanceWarnings.push(...maintenanceResult.warnings)
          }
        }
      } catch (maintenanceError: any) {
        const errorMsg = `Error creating maintenance tasks and records: ${maintenanceError?.message || String(maintenanceError)}`
        console.error(`[Stock Out] ${errorMsg}`, maintenanceError)
        maintenanceErrors.push(errorMsg)
        // Don't fail the stock out creation if maintenance creation fails
      }
    } else {
      if (result.items && result.items.length > 0) {
        console.log(`[Stock Out] No maintenance items to process. Items may not have maintenance templates.`)
      }
    }

    // Auto-create project-type MachineContracts for items that have a templateId
    if (result.templateItems && result.templateItems.length > 0 && result.companyId) {
      try {
        const stockOutDate = result.stockOut.issuedAt
        const yymm = `${String(stockOutDate.getFullYear()).slice(-2)}${String(stockOutDate.getMonth() + 1).padStart(2, "0")}`

        for (const tItem of result.templateItems) {
          const template = await prisma.maintenanceTemplate.findUnique({ where: { id: tItem.templateId } })
          if (!template) continue

          const visits = generateServiceVisits(template, stockOutDate)
          const count = await prisma.machineContract.count({ where: { companyId: result.companyId } })
          const serviceNo = `SRV-${yymm}-${String(count + 1).padStart(4, "0")}`

          const isIndividual = result.stockOut.stockOutType === "INDIVIDUAL"
          const clientName  = result.project?.clientName || result.project?.name || result.invoiceClient?.clientName || "—"
          const clientEmail = result.invoiceClient?.clientEmail || null
          const clientPhone = result.invoiceClient?.clientPhone || null
          const clientId    = result.invoiceClient?.clientId || null

          await prisma.machineContract.create({
            data: {
              companyId:        result.companyId,
              machineNo:        serviceNo,
              machineName:      tItem.itemName,
              source:           isIndividual ? "Individual" : "Project",
              clientId:         clientId,
              clientName:       clientName,
              clientPhone:      clientPhone,
              clientEmail:      clientEmail,
              installationDate: stockOutDate,
              warrantyEndDate:  null,
              freeMonths:       12,
              freeServiceCount: visits.length,
              alertDays:        7,
              projectName:      result.project?.name || null,
              location:         (result.project as any)?.locationAddress || null,
              latitude:         (result.project as any)?.latitude  != null ? Number((result.project as any).latitude)  : null,
              longitude:        (result.project as any)?.longitude != null ? Number((result.project as any).longitude) : null,
              notes:            null,
              createdById:      result.userId,
              paidConfig: {
                type:            isIndividual ? "individual" : "project",
                templateId:      template.id,
                templateName:    template.name,
                serviceType:     (template as any).serviceType || "free",
                projectId:       result.stockOut.projectId || null,
                invoiceId:       isIndividual ? (result.stockOut.invoiceId || null) : null,
                invoiceNumber:   isIndividual ? (result.invoiceClient as any)?.invoiceNumber || null : null,
                projectCurrency: (result.project as any)?.currency || null,
                stockOutId:      result.stockOut.id,
                stockOutItemId:  tItem.stockOutItemId,
                serviceItems:    [{ name: tItem.itemName, category: tItem.itemCategory, qty: tItem.quantity, unit: tItem.itemUnit }],
                scheduledVisits: visits,
              },
            },
          })
        }
      } catch (err: any) {
        console.error("[Stock Out] Error creating project service contracts:", err?.message)
        // Don't fail the stock out if contract creation fails
      }
    }

    // Build response with warnings/errors if any
    const response: any = {
      success: true,
      data: result.stockOut,
      message: "Stock out created successfully",
    }

    if (maintenanceCreated > 0) {
      response.maintenanceCreated = maintenanceCreated
    }

    if (maintenanceWarnings.length > 0) {
      response.warnings = maintenanceWarnings
    }

    if (maintenanceErrors.length > 0) {
      response.errors = maintenanceErrors
    }

    return NextResponse.json(response)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.issues },
        { status: 400 }
      )
    }
    console.error("Error creating stock out:", error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to create stock out",
      },
      { status: 500 }
    )
  }
}

