import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import * as ExcelJS from "exceljs"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get("projectId")
    const supplierId = searchParams.get("supplierId")
    const dateFrom = searchParams.get("dateFrom")
    const dateTo = searchParams.get("dateTo")

    // Build where clause (same as list API)
    const where: any = {
      companyId: user.companyId,
    }

    if (projectId) {
      where.projectId = projectId
    }

    if (supplierId) {
      where.items = {
        some: {
          supplierId: supplierId,
        },
      }
    }

    if (dateFrom || dateTo) {
      where.issuedAt = {}
      if (dateFrom) {
        where.issuedAt.gte = new Date(dateFrom)
      }
      if (dateTo) {
        const dateToEnd = new Date(dateTo)
        dateToEnd.setHours(23, 59, 59, 999)
        where.issuedAt.lte = dateToEnd
      }
    }

    const companyDateFormat = await getCompanyDateFormat(user.companyId as string)

    // Fetch all stock outs with relations (no pagination for export)
    const stockOuts = await prisma.stockOut.findMany({
      where,
      include: {
        project: {
          select: { id: true, name: true, clientName: true, status: true },
        },
        amc: {
          select: { id: true, contractNo: true },
        },
        client: {
          select: { id: true, name: true },
        },
        invoice: {
          select: { id: true, invoiceNumber: true, clientName: true },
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
          include: {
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
      },
      orderBy: {
        issuedAt: "desc",
      },
    })

    // Create Excel workbook
    const workbook = new ExcelJS.Workbook()
    workbook.creator = "Duct Architect"
    workbook.created = new Date()
    workbook.modified = new Date()

    // Create main worksheet
    const worksheet = workbook.addWorksheet("Stock Out Records")

    // Define columns
    worksheet.columns = [
      { header: "Date", key: "date", width: 20 },
      { header: "Project", key: "project", width: 30 },
      { header: "Client Name", key: "clientName", width: 25 },
      { header: "Item Category", key: "itemCategory", width: 20 },
      { header: "Item Name", key: "itemName", width: 30 },
      { header: "Quantity Issued", key: "quantityIssued", width: 18 },
      { header: "Unit", key: "unit", width: 12 },
      { header: "Available Qty (Before)", key: "availableBefore", width: 22 },
      { header: "Available Qty (After)", key: "availableAfter", width: 22 },
      { header: "Serial Number", key: "serialNumber", width: 20 },
      { header: "Supplier", key: "supplier", width: 25 },
      { header: "Issued By", key: "issuedBy", width: 25 },
      { header: "Remarks", key: "remarks", width: 30 },
    ]

    // Style header row
    worksheet.getRow(1).font = { bold: true }
    worksheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE0E0E0" },
    }
    worksheet.getRow(1).alignment = { vertical: "middle", horizontal: "center" }

    // Flatten stock outs (one row per item) and add rows
    const rows: any[] = []
    for (const stockOut of stockOuts) {
      for (const item of stockOut.items) {
        // Calculate available quantity before (we need to add the issued quantity back)
        const availableBefore = (item.inventory.quantity || 0) + item.quantity
        const availableAfter = item.inventory.quantity || 0

        // Derive project/reference and clientName based on stock-out type
        let projectRef = ""
        let clientName = ""
        if (stockOut.project) {
          projectRef = stockOut.project.name
          clientName = stockOut.project.clientName || ""
        } else if ((stockOut as any).amc) {
          projectRef = (stockOut as any).amc.contractNo
          clientName = (stockOut as any).client?.name || ""
        } else if ((stockOut as any).invoice) {
          projectRef = (stockOut as any).invoice.invoiceNumber
          clientName = (stockOut as any).invoice.clientName || ""
        }

        rows.push({
          date: new Date(stockOut.issuedAt),
          project: projectRef,
          clientName: clientName,
          itemCategory:
            item.procurementItem?.itemCategory || item.inventory.inventoryItem.category,
          itemName: item.procurementItem?.itemName || item.inventory.inventoryItem.name,
          quantityIssued: item.quantity,
          unit: item.procurementItem?.unit || item.inventory.inventoryItem.unit,
          availableBefore: availableBefore,
          availableAfter: availableAfter,
          serialNumber: item.serialNumber,
          supplier: item.supplier?.name || item.inventory.supplier?.name || "",
          issuedBy: `${stockOut.issuedBy.firstName} ${stockOut.issuedBy.lastName}`,
          remarks: item.remarks || "",
        })
      }
    }

    // Add data rows
    worksheet.addRows(rows)

    // Format date column - use Excel date format
    const dateColumn = worksheet.getColumn("date")
    // Use a standard Excel date format that's widely compatible
    dateColumn.numFmt = "mm/dd/yyyy"
    dateColumn.width = 20
    
    // Ensure dates are properly recognized by Excel
    // Iterate through rows and set date values explicitly as Excel date numbers
    for (let i = 2; i <= worksheet.rowCount; i++) {
      const row = worksheet.getRow(i)
      const dateCell = row.getCell("date")
      if (dateCell.value instanceof Date) {
        // ExcelJS will automatically convert Date objects to Excel serial numbers
        // Just ensure it's a proper Date object
        dateCell.value = dateCell.value
      } else if (dateCell.value) {
        // If it's not a Date, try to convert it
        const dateValue = new Date(dateCell.value as any)
        if (!isNaN(dateValue.getTime())) {
          dateCell.value = dateValue
        }
      }
    }

    // Add summary sheet
    const summarySheet = workbook.addWorksheet("Summary")
    summarySheet.columns = [
      { header: "Field", key: "field", width: 30 },
      { header: "Value", key: "value", width: 40 },
    ]

    summarySheet.addRows([
      { field: "Export Date", value: formatDateServer(new Date().toISOString(), companyDateFormat) },
      { field: "Exported By", value: `${user.firstName} ${user.lastName}` },
      { field: "Total Stock Out Records", value: stockOuts.length },
      { field: "Total Items Issued", value: rows.length },
      {
        field: "Date Range",
        value:
          dateFrom && dateTo
            ? `${dateFrom} to ${dateTo}`
            : dateFrom
              ? `From ${dateFrom}`
              : dateTo
                ? `Until ${dateTo}`
                : "All dates",
      },
    ])

    summarySheet.getRow(1).font = { bold: true }
    summarySheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE0E0E0" },
    }

    // Generate Excel buffer
    const buffer = await workbook.xlsx.writeBuffer()
    const filename = `Stock_Out_Records_${new Date().toISOString().split("T")[0]}.xlsx`

    return new NextResponse(buffer as any, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": buffer.byteLength.toString(),
      },
    })
  } catch (error) {
    console.error("Error exporting stock out:", error)
    return NextResponse.json(
      { success: false, error: "Failed to export stock out data" },
      { status: 500 }
    )
  }
}

