import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

export async function GET(
  request: NextRequest,
  params: Promise<{ id: string }>
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const invoice = await prisma.invoice.findFirst({
      where: {
        id,
        companyId: user.companyId as any,
      },
      include: {
        items: true,
        company: true,
        project: true,
      },
    })

    if (!invoice) {
      return NextResponse.json({ success: false, error: "Invoice not found" }, { status: 404 })
    }

    const companyDateFormat = await getCompanyDateFormat(user.companyId as string)
    const contentLines: string[] = []
    contentLines.push("INVOICE")
    contentLines.push("=======")
    contentLines.push("")
    contentLines.push(`Invoice ID: ${invoice.id}`)
    contentLines.push(`Invoice Number: ${invoice.invoiceNumber}`)
    contentLines.push(`Date: ${formatDateServer(invoice.issueDate, companyDateFormat)}`)
    contentLines.push(`Due Date: ${formatDateServer(invoice.dueDate, companyDateFormat)}`)
    contentLines.push(`Status: ${invoice.status}`)
    contentLines.push("")
    contentLines.push("Company")
    contentLines.push("-------")
    contentLines.push(`Name: ${invoice.company?.name || ''}`)
    contentLines.push(`Email: ${invoice.company?.email || ''}`)
    contentLines.push(`Phone: ${invoice.company?.phone || ''}`)
    contentLines.push(`Address: ${invoice.company?.address || ''}`)
    contentLines.push("")
    if (invoice.project) {
      contentLines.push("Project")
      contentLines.push("-------")
      contentLines.push(`Name: ${invoice.project.name}`)
      contentLines.push("")
    }
    contentLines.push("Items")
    contentLines.push("-----")
    for (const item of invoice.items) {
      contentLines.push(`- ${item.description} | Qty: ${item.quantity} | Unit: ${item.unitPrice} | Total: ${item.total}`)
    }
    contentLines.push("")
    contentLines.push(`Subtotal: ${invoice.subtotal}`)
    contentLines.push(`Tax: ${invoice.tax}`)
    contentLines.push(`Total: ${invoice.total}`)
    contentLines.push("")
    contentLines.push(`Generated on: ${formatDateServer(new Date().toISOString(), companyDateFormat)}`)

    const content = contentLines.join("\n")

    return new NextResponse(content, {
      headers: {
        'Content-Type': 'text/plain',
        'Content-Disposition': `attachment; filename="invoice-${invoice.invoiceNumber || id}.txt"`
      }
    })
  } catch (error) {
    console.error("Download invoice error:", error)
    return NextResponse.json({ success: false, error: "Failed to download invoice" }, { status: 500 })
  }
}


