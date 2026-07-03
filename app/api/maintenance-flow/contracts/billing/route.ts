import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"))
    const limit = Math.min(100, parseInt(searchParams.get("limit") || "10"))
    const skip = (page - 1) * limit
    const search = searchParams.get("search") || ""

    const where: any = { companyId: user.companyId }
    if (search) {
      where.OR = [
        { machineNo: { contains: search } },
        { machineName: { contains: search } },
        { clientName: { contains: search } },
      ]
    }

    const [contracts, total] = await Promise.all([
      prisma.machineContract.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          machineNo: true,
          machineName: true,
          machineType: true,
          clientName: true,
          clientPhone: true,
          clientEmail: true,
          location: true,
          installationDate: true,
          warrantyEndDate: true,
          freeServiceCount: true,
          status: true,
          paidConfig: true,
          client: {
            select: { id: true, name: true, email: true, phone: true, address: true },
          },
        },
      }),
      prisma.machineContract.count({ where }),
    ])

    // Fetch SERVICE invoices for these contracts separately (avoids relation dependency)
    const contractIds = contracts.map((c: any) => c.id)
    const [existingInvoices, serviceEntries] = await Promise.all([
      contractIds.length > 0
        ? (prisma.invoice as any).findMany({
            where: {
              machineContractId: { in: contractIds },
              invoiceType: 'SERVICE',
              companyId: user.companyId,
            },
            select: { id: true, invoiceNumber: true, invoiceType: true, status: true, machineContractId: true },
          })
        : Promise.resolve([]),
      // Fetch service entries with parts (from worker checkout) per contract
      contractIds.length > 0
        ? (prisma.machineServiceEntry as any).findMany({
            where: {
              machineContractId: { in: contractIds },
              companyId: user.companyId,
            },
            select: { machineContractId: true, assignmentId: true, partsReplaced: true },
          })
        : Promise.resolve([]),
    ])

    // Group invoices by contractId
    const invoicesByContract: Record<string, any[]> = {}
    for (const inv of existingInvoices) {
      const key = inv.machineContractId
      if (!invoicesByContract[key]) invoicesByContract[key] = []
      invoicesByContract[key].push(inv)
    }

    // Group service entry parts by contractId + assignmentId for merging into visits
    const entryPartsByContract: Record<string, any[]> = {}
    for (const entry of serviceEntries) {
      const key = entry.machineContractId
      if (!entryPartsByContract[key]) entryPartsByContract[key] = []
      if (entry.partsReplaced) entryPartsByContract[key].push({ assignmentId: entry.assignmentId, parts: entry.partsReplaced })
    }

    const data = contracts.map((c: any) => {
      const pc = c.paidConfig as any
      const visits = Array.isArray(pc?.scheduledVisits) ? pc.scheduledVisits : []
      const contractEntryParts = entryPartsByContract[c.id] || []

      // Merge service entry parts into visit data (matched by assignmentId if available, otherwise pool all parts)
      const mergedVisits = visits.map((v: any) => {
        if (v.parts || v.partsReplaced) return v // already has parts from admin route
        // Try to find matching service entry by assignmentId
        const matchedEntry = v.assignmentId
          ? contractEntryParts.find((e: any) => e.assignmentId === v.assignmentId)
          : null
        if (matchedEntry) return { ...v, serviceEntryParts: matchedEntry.parts }
        return v
      })

      const updatedPc = pc ? { ...pc, scheduledVisits: mergedVisits } : pc
      return {
        ...c,
        paidConfig: updatedPc,
        invoices: invoicesByContract[c.id] || [],
      }
    })

    return NextResponse.json({
      success: true,
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.error("Error fetching maintenance billing:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch billing data" }, { status: 500 })
  }
}
