import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

function toCsvValue(value: any): string {
  if (value === null || value === undefined) return ""
  const str = String(value)
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return '"' + str.replace(/"/g, '""') + '"'
  }
  return str
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const tab = searchParams.get("tab") || "ac-systems"
    const category = searchParams.get("category")
    const supplierId = searchParams.get("supplierId")
    const status = searchParams.get("status")
    const search = searchParams.get("search")
    const priceMinRaw = searchParams.get("priceMin")
    const priceMaxRaw = searchParams.get("priceMax")
    const priceMin = priceMinRaw !== null && priceMinRaw !== "" ? Number(priceMinRaw) : undefined
    const priceMax = priceMaxRaw !== null && priceMaxRaw !== "" ? Number(priceMaxRaw) : undefined

    const where: any = { companyId: user.companyId }

    // Build inventoryItem filter
    const inventoryItemWhere: any = {}
    
    // Handle tab-based category filtering
    if (tab === "ac-systems") {
      inventoryItemWhere.category = {
        in: ["AC Systems", "VRF", "VRV", "Chiller", "Split System", "Package Unit"],
      }
    } else if (tab === "other-items") {
      inventoryItemWhere.category = {
        notIn: ["AC Systems", "VRF", "VRV", "Chiller", "Split System", "Package Unit"],
      }
    }
    
    if (category && category !== "all") {
      inventoryItemWhere.category = category
    }

    if (status && status !== "all") {
      inventoryItemWhere.status = status
    }

    if (search) {
      inventoryItemWhere.OR = [
        { name: { contains: search } },
        { description: { contains: search } },
        { sku: { contains: search } },
        { brand: { contains: search } },
        { model: { contains: search } },
      ]
    }

    if (supplierId && supplierId !== "all") {
      where.supplierId = supplierId
    }

    if (Object.keys(inventoryItemWhere).length > 0) {
      where.inventoryItem = inventoryItemWhere
    }

    if (typeof priceMin === 'number' || typeof priceMax === 'number') {
      where.unitPrice = {}
      if (typeof priceMin === 'number') where.unitPrice.gte = priceMin
      if (typeof priceMax === 'number') where.unitPrice.lte = priceMax
    }

    const items = await (prisma as any).inventory.findMany({
      where,
      include: {
        supplier: {
          select: { id: true, name: true },
        },
        inventoryItem: {
          select: {
            id: true,
            name: true,
            category: true,
            sku: true,
            unit: true,
            minStock: true,
            location: true,
            status: true,
            brand: true,
            model: true,
            specifications: true,
            description: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    })

    const headers = [
      "ID",
      "Name",
      "Category",
      "SKU",
      "Unit",
      "Quantity",
      "MinStock",
      "UnitPrice",
      "LatestPrice",
      "SupplierName",
      "SupplierID",
      "MasterItemID",
      "MasterItemName",
      "Location",
      "Status",
      "Brand",
      "Model",
      "Specifications",
      "Description",
      "SerialNumbersCount",
      "SerialNumbers",
      "UpdatedAt",
      "CreatedAt",
    ]

    const rows = items.map((item:any) => [
      item.id,
      item.inventoryItem?.name || "",
      item.inventoryItem?.category || "",
      item.inventoryItem?.sku || "",
      item.inventoryItem?.unit || "",
      item.quantity ?? "",
      item.inventoryItem?.minStock ?? "",
      item.unitPrice ?? "",
      item.unitPrice || "",
      item.supplier?.name || "",
      item.supplierId || "",
      item.inventoryItemId || "",
      item.inventoryItem?.name || "",
      item.inventoryItem?.location || "",
      item.inventoryItem?.status || "",
      item.inventoryItem?.brand || "",
      item.inventoryItem?.model || "",
      item.inventoryItem?.specifications || "",
      item.inventoryItem?.description || "",
      item.serialNumber ? 1 : 0,
      item.serialNumber || "",
      item.updatedAt ? new Date(item.updatedAt as any).toISOString() : "",
      item.createdAt ? new Date(item.createdAt as any).toISOString() : "",
    ])

    const csv = [headers.map(toCsvValue).join(','), ...rows.map((r:any) => r.map(toCsvValue).join(','))].join('\n')
    const bom = "\uFEFF" // Excel-friendly UTF-8 BOM
    const body = bom + csv

    const filename = `inventory-${tab}-${new Date().toISOString().slice(0,10)}.csv`

    return new NextResponse(body, {
      status: 200,
      headers: new Headers({
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      }),
    })
  } catch (error) {
    console.error("Export inventory CSV error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
