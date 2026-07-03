import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { serviceEntryId } = body

    if (!serviceEntryId)
      return NextResponse.json({ success: false, error: "serviceEntryId is required" }, { status: 400 })

    const entry = await prisma.machineServiceEntry.findFirst({
      where: { id: serviceEntryId, companyId: user.companyId },
      include: {
        machineContract: true,
        technician: { select: { firstName: true, lastName: true } },
      },
    })

    if (!entry) return NextResponse.json({ success: false, error: "Service entry not found" }, { status: 404 })

    // Duplicate prevention — return existing invoice if already generated
    if (entry.invoiceId) {
      return NextResponse.json({ success: true, data: { invoiceId: entry.invoiceId }, alreadyExists: true })
    }

    const contract = entry.machineContract
    const parts = Array.isArray(entry.partsReplaced) ? (entry.partsReplaced as any[]) : []

    const itemsData: { description: string; quantity: number; unitPrice: number; total: number }[] = []

    const serviceCharge = Number(entry.serviceCharge ?? 0)
    if (serviceCharge > 0) {
      itemsData.push({
        description: `${entry.serviceType} — ${contract.machineName} (${contract.machineNo})`,
        quantity: 1,
        unitPrice: serviceCharge,
        total: serviceCharge,
      })
    }

    for (const part of parts) {
      const qty = Number(part.qty) || 1
      const price = Number(part.price) || 0
      if (part.partName && price > 0) {
        itemsData.push({
          description: `Part: ${part.partName}`,
          quantity: qty,
          unitPrice: price,
          total: qty * price,
        })
      }
    }

    if (itemsData.length === 0) {
      const fallback = Number(entry.cost ?? 0)
      itemsData.push({
        description: `${entry.serviceType} — ${contract.machineName} (${contract.machineNo})`,
        quantity: 1,
        unitPrice: fallback,
        total: fallback,
      })
    }

    const subtotal = itemsData.reduce((s, i) => s + i.total, 0)
    const invoiceNumber = `MF-${Date.now().toString().slice(-8)}`
    const now = new Date()
    const dueDate = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000)
    const companyDateFormat = await getCompanyDateFormat(user.companyId)

    const invoice = await prisma.invoice.create({
      data: {
        companyId: user.companyId,
        invoiceNumber,
        issueDate: now,
        dueDate,
        status: "draft",
        invoiceType: "INDIVIDUAL",
        clientName: contract.clientName,
        clientEmail: contract.clientEmail || "",
        clientPhone: contract.clientPhone || "",
        clientAddress: contract.location || "",
        subtotal,
        tax: 0,
        total: subtotal,
        notes: `Service for ${contract.machineNo} — ${contract.machineName}. Technician: ${entry.technician ? `${entry.technician.firstName} ${entry.technician.lastName}` : "N/A"}. Date: ${formatDateServer(entry.serviceDate, companyDateFormat)}`,
        createdBy: user.id,
        items: {
          create: itemsData.map((item) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            total: item.total,
            receivedAmount: 0,
          })),
        },
      },
    })

    // Link invoice back to service entry to prevent duplicates
    await prisma.machineServiceEntry.update({
      where: { id: serviceEntryId },
      data: { invoiceId: invoice.id },
    })

    return NextResponse.json({ success: true, data: { invoiceId: invoice.id }, alreadyExists: false }, { status: 201 })
  } catch (error: any) {
    console.error("MF generate-invoice error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
