import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { requireActivePlan } from "@/lib/middleware/plan-check"

function generateQuotationNumber(): string {
  const year = new Date().getFullYear()
  const timestamp = String(Date.now()).slice(-6)
  return `QT-${year}-${timestamp}`
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search") || ""
    const dateFrom = searchParams.get("dateFrom")
    const dateTo = searchParams.get("dateTo")
    const status = searchParams.get("status")
    const enquiryId = searchParams.get("enquiryId")

    const skip = (page - 1) * limit

    const where: any = {
      companyId: user.companyId,
    }

    if (search) {
      where.OR = [
        { quotationNumber: { contains: search } },
        { clientName: { contains: search } },
      ]
    }

    if (status && status !== "all") {
      where.status = status
    }

    if (dateFrom || dateTo) {
      where.createdAt = {
        ...(dateFrom && { gte: new Date(dateFrom) }),
        ...(dateTo && { lte: new Date(`${dateTo}T23:59:59.999Z`) }),
      }
    }

    if (enquiryId) {
      where.enquiryId = enquiryId
    }

    const [quotations, totalCount] = await Promise.all([
      prisma.quotation.findMany({
        where,
        include: {
          enquiry: {
            select: {
              enquiryNumber: true,
              projectType: true,
              budget: true,
            },
          },
          company: {
            select: {
              name: true,
              email: true,
              phone: true,
              address: true,
              city: true,
              state: true,
              website: true,
              logoUrl: true,
              taxRegistrationNumber: true,
            },
          },
          creator: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.quotation.count({ where }),
    ])

    return NextResponse.json({
      success: true,
      data: {
        quotations,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit),
        },
      },
    })
  } catch (error: any) {
    console.error("Error fetching quotations:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch quotations" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const planCheck = await requireActivePlan(request)
    if (planCheck) return planCheck

    const body = await request.json()

    const {
      quotationNumber,
      enquiryId,
      clientName,
      clientEmail,
      clientPhone,
      clientCompany,
      clientAddress,
      quotationDate,
      dueDate,
      paymentTerms,
      currency,
      budget,
      items,
      notes,
      termsAndConditions,
      status = "draft",
      taxRate = 18,
      discountType = "percentage",
      discountValue = 0,
    } = body

    if (!clientName) {
      return NextResponse.json({ success: false, error: "Client name is required" }, { status: 400 })
    }

    if (!dueDate) {
      return NextResponse.json({ success: false, error: "Due date is required" }, { status: 400 })
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ success: false, error: "At least one line item is required" }, { status: 400 })
    }

    // Generate quotation number if not provided
    let finalQuotationNumber = quotationNumber
    if (!finalQuotationNumber) {
      finalQuotationNumber = generateQuotationNumber()
    }

    // Check uniqueness
    const existing = await prisma.quotation.findUnique({
      where: { quotationNumber: finalQuotationNumber },
    })
    if (existing) {
      return NextResponse.json(
        { success: false, error: `Quotation number ${finalQuotationNumber} already exists` },
        { status: 409 }
      )
    }

    // Calculate totals
    const subtotal = items.reduce((sum: number, item: any) => {
      return sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0)
    }, 0)
    const tax = Math.round(subtotal * (Number(taxRate) / 100) * 100) / 100
    const discountAmount = discountType === "percentage"
      ? Math.round(subtotal * (Number(discountValue) / 100) * 100) / 100
      : Math.round(Number(discountValue) * 100) / 100
    const total = subtotal + tax - discountAmount

    const quotation = await prisma.$transaction(async (tx) => {
      const created = await tx.quotation.create({
        data: {
          quotationNumber: finalQuotationNumber,
          enquiryId: enquiryId || null,
          clientName,
          clientEmail: clientEmail || null,
          clientPhone: clientPhone || null,
          clientCompany: clientCompany || null,
          clientAddress: clientAddress || null,
          quotationDate: quotationDate ? new Date(quotationDate) : new Date(),
          dueDate: new Date(dueDate),
          paymentTerms: paymentTerms || null,
          currency: currency || null,
          budget: budget != null ? Number(budget) : null,
          subtotal,
          tax,
          taxRate,
          discountType: discountType || "percentage",
          discountValue: Number(discountValue) || 0,
          total,
          notes: notes || null,
          termsAndConditions: termsAndConditions || null,
          status,
          companyId: user.companyId!,
          createdBy: user.id,
          items: {
            create: items.map((item: any) => ({
              description: item.description || "",
              quantity: Number(item.quantity) || 1,
              unitPrice: Number(item.unitPrice) || 0,
              total: (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
              section: item.section || null,
            })),
          },
        },
        include: {
          items: true,
          enquiry: {
            select: {
              enquiryNumber: true,
              projectType: true,
              budget: true,
              clientPhone: true,
            },
          },
          company: {
            select: {
              name: true,
              email: true,
              phone: true,
              address: true,
              city: true,
              state: true,
              website: true,
              logoUrl: true,
              taxRegistrationNumber: true,
            },
          },
          creator: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
        },
      })
      return created
    })

    return NextResponse.json({ success: true, data: quotation }, { status: 201 })
  } catch (error: any) {
    console.error("Error creating quotation:", error?.message, error?.code, error?.meta)
    return NextResponse.json({
      success: false,
      error: "Failed to create quotation",
      detail: error?.message || String(error),
    }, { status: 500 })
  }
}
