import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const quotation = await prisma.quotation.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
      include: {
        items: true,
        enquiry: {
          select: {
            id: true,
            enquiryNumber: true,
            projectType: true,
            projectDescription: true,
            budget: true,
            status: true,
            notes: true,
            clientName: true,
            clientEmail: true,
            clientPhone: true,
            clientAddress: true,
          },
        },
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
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
      },
    })

    if (!quotation) {
      return NextResponse.json({ success: false, error: "Quotation not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true, data: quotation })
  } catch (error: any) {
    console.error("Error fetching quotation:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch quotation" }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const quotation = await prisma.quotation.findFirst({ where: { id, companyId: user.companyId } })
    if (!quotation) return NextResponse.json({ success: false, error: "Quotation not found" }, { status: 404 })
    if (quotation.status !== "draft") {
      return NextResponse.json({ success: false, error: "Only draft quotations can be edited" }, { status: 400 })
    }

    const body = await request.json()
    const {
      clientName, clientEmail, clientPhone, clientCompany, clientAddress,
      quotationDate, dueDate, paymentTerms, currency, budget, items,
      notes, termsAndConditions, status = "draft", taxRate = 18,
      discountType = "percentage", discountValue = 0,
    } = body

    if (!clientName) return NextResponse.json({ success: false, error: "Client name is required" }, { status: 400 })
    if (!dueDate) return NextResponse.json({ success: false, error: "Due date is required" }, { status: 400 })
    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ success: false, error: "At least one line item is required" }, { status: 400 })
    }

    const subtotal = items.reduce((sum: number, item: any) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0), 0)
    const tax = Math.round(subtotal * (Number(taxRate) / 100) * 100) / 100
    const discountAmount = discountType === "percentage"
      ? Math.round(subtotal * (Number(discountValue) / 100) * 100) / 100
      : Math.round(Number(discountValue) * 100) / 100
    const total = subtotal + tax - discountAmount

    const updated = await prisma.$transaction(async (tx) => {
      await tx.quotationItem.deleteMany({ where: { quotationId: id } })
      return tx.quotation.update({
        where: { id },
        data: {
          clientName, clientEmail: clientEmail || null, clientPhone: clientPhone || null,
          clientCompany: clientCompany || null, clientAddress: clientAddress || null,
          quotationDate: quotationDate ? new Date(quotationDate) : undefined,
          dueDate: new Date(dueDate), paymentTerms: paymentTerms || null,
          currency: currency || null, budget: budget != null ? Number(budget) : null,
          subtotal, tax, taxRate, discountType, discountValue: Number(discountValue) || 0, total,
          notes: notes || null, termsAndConditions: termsAndConditions || null, status,
          items: { create: items.map((item: any) => ({
            description: item.description || "",
            quantity: Number(item.quantity) || 1,
            unitPrice: Number(item.unitPrice) || 0,
            total: (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
            section: item.section || null,
          })) },
        },
        include: {
          items: true,
          enquiry: { select: { enquiryNumber: true, projectType: true, budget: true, status: true, notes: true, clientName: true, clientEmail: true, clientAddress: true } },
          creator: { select: { id: true, firstName: true, lastName: true } },
          company: { select: { name: true, email: true, phone: true, address: true, city: true, state: true, website: true, logoUrl: true, taxRegistrationNumber: true } },
        },
      })
    })

    return NextResponse.json({ success: true, data: updated })
  } catch (error: any) {
    console.error("Error updating quotation:", error)
    return NextResponse.json({ success: false, error: "Failed to update quotation" }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const quotation = await prisma.quotation.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!quotation) {
      return NextResponse.json({ success: false, error: "Quotation not found" }, { status: 404 })
    }

    await prisma.quotation.delete({
      where: { id },
    })

    return NextResponse.json({ success: true, message: "Quotation deleted successfully" })
  } catch (error: any) {
    console.error("Error deleting quotation:", error)
    return NextResponse.json({ success: false, error: "Failed to delete quotation" }, { status: 500 })
  }
}
