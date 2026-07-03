import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { updateInvoiceSchema } from "@/lib/validations/invoice.validation"
import { getAuthenticatedUser } from "@/lib/auth"
import { promises as fs } from "fs"
import path from "path"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    
    let validatedData: any
    let files: File[] = []
    let deletedDocumentIds: string[] = []

    const contentType = request.headers.get("content-type") || ""
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData()
      const dataStr = formData.get("data") as string
      if (!dataStr) {
        return NextResponse.json({ success: false, error: "Data is required" }, { status: 400 })
      }
      validatedData = updateInvoiceSchema.parse(JSON.parse(dataStr))
      files = formData.getAll("proofs") as File[]
      
      const deletedDocsStr = formData.get("deletedDocumentIds") as string
      if (deletedDocsStr) {
        deletedDocumentIds = JSON.parse(deletedDocsStr)
      }
    } else {
      const body = await request.json()
      validatedData = updateInvoiceSchema.parse(body)
      if (body.deletedDocumentIds) {
        deletedDocumentIds = body.deletedDocumentIds
      }
    }

    // Check if invoice exists
    const existingInvoice = await prisma.invoice.findUnique({
      where: { id: id },
      include: { items: true }
    })

    if (!existingInvoice) {
      return NextResponse.json(
        { success: false, error: "Invoice not found" },
        { status: 404 }
      )
    }

    // Check if invoice number is being changed and if it already exists
    if (validatedData.invoiceNumber && validatedData.invoiceNumber !== existingInvoice.invoiceNumber) {
      const duplicateInvoice = await prisma.invoice.findFirst({
        where: { 
          invoiceNumber: validatedData.invoiceNumber,
          companyId: user.companyId as any,
          id: { not: id }
        }
      })

      if (duplicateInvoice) {
        return NextResponse.json(
          { success: false, error: "Invoice number already exists" },
          { status: 400 }
        )
      }
    }

    // Validate and pre-read all file buffers before opening the DB transaction
    const allowedTypes = ["image/jpeg", "image/png", "application/pdf", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel"]
    const maxSize = 5 * 1024 * 1024

    if (files.length > 0) {
      for (const file of files) {
        if (!allowedTypes.includes(file.type)) {
          return NextResponse.json({ success: false, error: `File type ${file.type} not allowed` }, { status: 400 })
        }
        if (file.size > maxSize) {
          return NextResponse.json({ success: false, error: `File ${file.name} exceeds 5MB limit` }, { status: 400 })
        }
      }
    }

    const fileBuffers = files.length > 0
      ? await Promise.all(files.map(async (file) => ({
          file,
          buffer: Buffer.from(await file.arrayBuffer()),
          fileName: `${Date.now()}-${Math.random().toString(36).slice(2)}-${file.name.replace(/\s+/g, "_")}`,
        })))
      : []

    const updatedInvoice = await prisma.$transaction(async (tx) => {
      // 1. Handle deleted documents
      if (deletedDocumentIds.length > 0) {
        const docsToDelete = await tx.invoiceDocument.findMany({
          where: {
            id: { in: deletedDocumentIds },
            invoiceId: id,
          },
        })

        for (const doc of docsToDelete) {
          try {
            const fullPath = path.join(process.cwd(), "public", doc.filePath)
            await fs.unlink(fullPath).catch(() => {}) // Ignore if file already gone
          } catch (e) {
            console.error("Error deleting file:", e)
          }
        }

        await tx.invoiceDocument.deleteMany({
          where: {
            id: { in: deletedDocumentIds },
            invoiceId: id,
          },
        })
      }

      // 2. Prepare update data
      const updateData: any = {}
      
      if (validatedData.projectId) updateData.projectId = validatedData.projectId
      if (validatedData.invoiceNumber) updateData.invoiceNumber = validatedData.invoiceNumber
      if (validatedData.invoiceDate) updateData.issueDate = new Date(validatedData.invoiceDate)
      if (validatedData.dueDate) updateData.dueDate = new Date(validatedData.dueDate)
      if (validatedData.status) updateData.status = validatedData.status
      if (validatedData.milestone !== undefined) updateData.milestone = validatedData.milestone
      if (validatedData.paymentTerms !== undefined) updateData.paymentTerms = validatedData.paymentTerms
      if (validatedData.clientName !== undefined) updateData.clientName = validatedData.clientName
      if (validatedData.clientEmail !== undefined) updateData.clientEmail = validatedData.clientEmail
      if (validatedData.clientAddress !== undefined) updateData.clientAddress = validatedData.clientAddress
      if (validatedData.notes !== undefined) updateData.notes = validatedData.notes
      if (validatedData.currency !== undefined) updateData.currency = validatedData.currency || null
      
      // Calculate totals
      let subtotal = Number(existingInvoice.subtotal)
      if (validatedData.items) {
        subtotal = validatedData.items.reduce((sum: number, item: any) => sum + item.totalPrice, 0)
        updateData.subtotal = subtotal
        
        // Delete existing items
        await tx.invoiceItem.deleteMany({ where: { invoiceId: id } })
        
        // Create new items
        updateData.items = {
          create: validatedData.items.map((item: any) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            total: item.totalPrice,
            receivedAmount: item.receivedAmount || 0,
            inventoryItemId: item.inventoryItemId
          }))
        }
      }

      // Handle tax
      let tax = Number(existingInvoice.tax)
      if (validatedData.taxAmount !== undefined && validatedData.taxAmount !== null) {
        tax = validatedData.taxAmount
      } else if (validatedData.items) {
        const company = await tx.company.findUnique({
          where: { id: user.companyId as any },
          select: { taxRateDefault: true }
        })
        if (company?.taxRateDefault) {
          const taxRate = Number(company.taxRateDefault)
          tax = Math.round(subtotal * (taxRate / 100) * 100) / 100
        }
      }
      updateData.tax = tax
      updateData.total = subtotal + tax

      // 3. Perform main update
      const invoice = await tx.invoice.update({
        where: { id },
        data: updateData,
        include: { items: true }
      })

      return invoice
    })

    // Write files to disk in parallel (outside transaction)
    if (fileBuffers.length > 0) {
      const uploadDir = path.join(process.cwd(), "public", "uploads", "invoices", id, "proofs")
      await fs.mkdir(uploadDir, { recursive: true })

      await Promise.all(fileBuffers.map(async ({ file, buffer, fileName }) => {
        const filePath = path.join(uploadDir, fileName)
        await fs.writeFile(filePath, buffer)
        const relativePath = `/uploads/invoices/${id}/proofs/${fileName}`
        await prisma.invoiceDocument.create({
          data: {
            invoiceId: id,
            companyId: user.companyId as any,
            uploadedById: user.id,
            fileName,
            originalName: file.name,
            fileType: file.type,
            fileSize: file.size,
            filePath: relativePath,
          },
        })
      }))
    }

    return NextResponse.json({
      success: true,
      data: updatedInvoice
    })
  } catch (error: any) {
    console.error("Error updating invoice:", error)
    if (error.name === "ZodError") {
      return NextResponse.json(
        { success: false, error: error.errors.map((e: any) => e.message).join(", ") },
        { status: 400 }
      )
    }
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update invoice" },
      { status: 500 }
    )
  }
}