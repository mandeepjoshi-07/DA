import { NextRequest, NextResponse } from 'next/server'
import { createInvoiceSchema, invoiceQuerySchema } from '@/lib/validations/invoice.validation'
import { getAuthenticatedUser } from '@/lib/auth'
import { NotificationHelper } from '@/lib/utils/notification-helper'
import { ActivityLogService } from '@/lib/services/activity-log.service'
import { prisma } from '@/lib/db'
import path from "path"
import fs from "fs/promises"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const queryParams = Object.fromEntries(searchParams.entries())
    const validatedParams = invoiceQuerySchema.parse(queryParams)

    const page = parseInt(validatedParams.page)
    const limit = parseInt(validatedParams.limit)
    const skip = (page - 1) * limit

    // Build where clause
    let where: any = {
      companyId: user.companyId,
    }

    if (validatedParams.search) {
      // Combine base conditions with search using AND
      where = {
        AND: [
          { companyId: user.companyId },
          {
            OR: [
              { invoiceNumber: { contains: validatedParams.search } },
              { clientName: { contains: validatedParams.search } },
              { project: { name: { contains: validatedParams.search } } },
              { project: { clientName: { contains: validatedParams.search } } },
              { project: { clientPhone: { contains: validatedParams.search } } },
            ],
          },
        ],
      }
    }

    if (validatedParams.status) {
      if (validatedParams.search) {
        // Add status to the AND array
        where.AND.push({ status: validatedParams.status })
      } else {
        where.status = validatedParams.status
      }
    }

    if (validatedParams.projectId) {
      if (validatedParams.search) {
        // Add projectId to the AND array
        where.AND.push({ projectId: validatedParams.projectId })
      } else {
        where.projectId = validatedParams.projectId
      }
    }

    if ((validatedParams as any).invoiceType) {
      const requestedType = (validatedParams as any).invoiceType as string
      if (validatedParams.search) {
        where.AND.push({ invoiceType: requestedType })
      } else {
        where.invoiceType = requestedType
      }
    }

    if (validatedParams.amcId) {
      if (validatedParams.search) {
        where.AND.push({ amcId: validatedParams.amcId })
      } else {
        where.amcId = validatedParams.amcId
      }
    }

    const machineContractId = validatedParams.machineContractId
    if (machineContractId) {
      if (validatedParams.search) {
        where.AND.push({ machineContractId })
      } else {
        where.machineContractId = machineContractId
      }
    }

    if (validatedParams.dateFrom || validatedParams.dateTo) {
      const issueDateFilter: any = {}
      if (validatedParams.dateFrom) issueDateFilter.gte = new Date(validatedParams.dateFrom)
      if (validatedParams.dateTo) issueDateFilter.lte = new Date(`${validatedParams.dateTo}T23:59:59.999Z`)
      if (validatedParams.search) {
        where.AND.push({ issueDate: issueDateFilter })
      } else {
        where.issueDate = issueDateFilter
      }
    }

    // Build orderBy clause
    const orderBy: any = {}
    if (validatedParams.sortBy === 'createdAt') {
      orderBy.createdAt = validatedParams.sortOrder
    } else if (validatedParams.sortBy === 'dueDate') {
      orderBy.dueDate = validatedParams.sortOrder
    } else if (validatedParams.sortBy === 'total') {
      orderBy.total = validatedParams.sortOrder
    } else if (validatedParams.sortBy === 'invoiceNumber') {
      orderBy.invoiceNumber = validatedParams.sortOrder
    }

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        include: {
          project: {
            select: {
              id: true,
              name: true,
              clientId: true,
              clientName: true,
              clientEmail: true,
              clientPhone: true,
            },
          },
          company: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              address: true,
              website: true,
              logoUrl: true
            }
          },
          items: {
            include: {
              inventoryItem: {
                select: {
                  id: true,
                  name: true,
                  sku: true,
                },
              },
            },
          },
        },
        orderBy,
        skip,
        take: limit,
      }),
      prisma.invoice.count({ where }),
    ])

    return NextResponse.json({
      success: true,
      data: {
        items: invoices,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    })
  } catch (error: any) {
    console.error('Get invoices error:', error)
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch invoices' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    let validatedData: any
    let files: File[] = []

    const contentType = request.headers.get("content-type") || ""
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData()
      const dataStr = formData.get("data") as string
      if (!dataStr) {
        return NextResponse.json({ success: false, error: "Data is required" }, { status: 400 })
      }
      validatedData = createInvoiceSchema.parse(JSON.parse(dataStr))
      files = formData.getAll("proofs") as File[]
    } else {
      const body = await request.json()
      validatedData = createInvoiceSchema.parse(body)
    }

    // Check if invoice number is unique
    const existingInvoice = await prisma.invoice.findFirst({
      where: {
        invoiceNumber: validatedData.invoiceNumber,
        companyId: user.companyId as any,
      },
    })

    if (existingInvoice) {
      return NextResponse.json(
        { success: false, error: 'Invoice number already exists' },
        { status: 400 }
      )
    }

    // For SERVICE invoices: block duplicate creation per AMC + quarter/contract
    const amcId = (validatedData as any).amcId
    const invoiceType = (validatedData as any).invoiceType
    if (invoiceType === 'SERVICE' && amcId) {
      const invoiceNo: string = validatedData.invoiceNumber || ''
      const prefix = invoiceNo.match(/^(AMC-CNT-|AMC-Q[1-4]-)/)?.[1]
      if (prefix) {
        const duplicate = await prisma.invoice.findFirst({
          where: {
            amcId,
            companyId: user.companyId as any,
            invoiceNumber: { startsWith: prefix },
          },
          select: { id: true, invoiceNumber: true },
        })
        if (duplicate) {
          return NextResponse.json(
            { success: true, data: duplicate, message: 'Invoice already exists' },
            { status: 200 }
          )
        }
      }
    }

    // For SERVICE invoices: block duplicate creation per MachineContract + visit
    const machineContractId = (validatedData as any).machineContractId
    if (invoiceType === 'SERVICE' && machineContractId) {
      const invoiceNo: string = validatedData.invoiceNumber || ''
      const prefix = invoiceNo.match(/^(MNT-CNT-|MNT-S\d+-)/)?.[1]
      // If prefix extracted → match by prefix; otherwise block any duplicate for this contract
      const duplicateWhere: any = prefix
        ? { machineContractId, companyId: user.companyId, invoiceNumber: { startsWith: prefix } }
        : { machineContractId, companyId: user.companyId, invoiceType: 'SERVICE' }
      const duplicate = await prisma.invoice.findFirst({
        where: duplicateWhere,
        select: { id: true, invoiceNumber: true },
      })
      if (duplicate) {
        return NextResponse.json(
          { success: true, data: duplicate, message: 'Invoice already exists' },
          { status: 200 }
        )
      }
    }

    // Verify project belongs to user's company
    if (validatedData.projectId) {
      const project = await prisma.project.findFirst({
        where: {
          id: validatedData.projectId,
          companyId: user.companyId as any,
        },
      })

      if (!project) {
        return NextResponse.json(
          { success: false, error: 'Project not found' },
          { status: 404 }
        )
      }
    }

    // Calculate totals
    const subtotal = validatedData.items.reduce((sum: number, item: any) => sum + item.totalPrice, 0)

    // Resolve currency: form input → company default → "INR"
    let resolvedCurrency = validatedData.currency || null

    // Get tax amount from request, or calculate from company tax config
    let tax = 0
    if (validatedData.taxAmount !== undefined && validatedData.taxAmount !== null) {
      if (!resolvedCurrency) {
        const company = await prisma.company.findUnique({
          where: { id: user.companyId as any },
          select: { currency: true }
        })
        resolvedCurrency = company?.currency || "INR"
      }
      // Only allow tax for INR; force 0 for all other currencies
      tax = resolvedCurrency === "INR" ? validatedData.taxAmount : 0
    } else {
      const company = await prisma.company.findUnique({
        where: { id: user.companyId as any },
        select: { taxRateDefault: true, currency: true }
      })
      if (!resolvedCurrency) resolvedCurrency = company?.currency || "INR"

      // Apply tax only for INR currency
      if (company?.taxRateDefault && resolvedCurrency === "INR") {
        const taxRate = Number(company.taxRateDefault)
        tax = Math.round(subtotal * (taxRate / 100) * 100) / 100
      }
    }
    
    const total = subtotal + tax

    // Validate and read all file buffers upfront (before DB transaction)
    const allowedTypes = ["image/jpeg", "image/png", "application/pdf", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel"]
    const maxSize = 5 * 1024 * 1024 // 5MB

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

    // Read all buffers in parallel before opening DB transaction
    const fileBuffers = files.length > 0
      ? await Promise.all(files.map(async (file) => ({
          file,
          buffer: Buffer.from(await file.arrayBuffer()),
          fileName: `${Date.now()}-${Math.random().toString(36).slice(2)}-${file.name.replace(/\s+/g, "_")}`,
        })))
      : []

    // Create invoice with items only in transaction (no file I/O inside)
    const invoice = await prisma.$transaction(async (tx) => {
      const newInvoice = await tx.invoice.create({
        data: {
          invoiceNumber: validatedData.invoiceNumber,
          status: validatedData.status,
          issueDate: new Date(validatedData.invoiceDate),
          dueDate: new Date(validatedData.dueDate),
          subtotal,
          tax,
          total,
          milestone: validatedData.milestone,
          paymentTerms: validatedData.paymentTerms,
          clientName: validatedData.clientName,
          clientEmail: validatedData.clientEmail || null,
          clientPhone: (validatedData as any).clientPhone || null,
          clientAddress: validatedData.clientAddress,
          notes: validatedData.notes,
          currency: resolvedCurrency,
          companyId: user.companyId as any,
          projectId: validatedData.projectId || null,
          invoiceType: (validatedData as any).invoiceType || "PROJECT",
          amcId: (validatedData as any).amcId || null,
          machineContractId: (validatedData as any).machineContractId || null,
          createdBy: user.id,
          items: {
            create: validatedData.items.map((item: any) => ({
              description: item.description,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              total: item.totalPrice,
              inventoryItemId: item.inventoryItemId,
            })),
          },
        },
        include: {
          project: true,
          company: true,
          items: true,
        }
      })
      return newInvoice
    })

    // Write files to disk in parallel (outside transaction)
    if (fileBuffers.length > 0) {
      const uploadDir = path.join(process.cwd(), "public", "uploads", "invoices", invoice.id, "proofs")
      await fs.mkdir(uploadDir, { recursive: true })

      await Promise.all(fileBuffers.map(async ({ file, buffer, fileName }) => {
        const filePath = path.join(uploadDir, fileName)
        await fs.writeFile(filePath, buffer)
        const relativePath = `/uploads/invoices/${invoice.id}/proofs/${fileName}`
        await prisma.invoiceDocument.create({
          data: {
            invoiceId: invoice.id,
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

    // Send notifications
    try {
      await NotificationHelper.notifyInvoiceAction(
        {
          companyId: user.companyId!,
          userId: user.id,
          userRole: user.role,
        },
        invoice.id,
        invoice.invoiceNumber,
        "created",
        parseFloat(invoice.total.toString()),
        true
      )
    } catch (notificationError) {
      console.error("Error sending invoice creation notifications:", notificationError)
    }

    // Log activity
    try {
      const { ipAddress, userAgent } = ActivityLogService.extractRequestContext(request)
      await ActivityLogService.logUserActivity({
        userId: user.id,
        action: 'invoice_created',
        description: `Created invoice ${invoice.invoiceNumber}`,
        ipAddress,
        userAgent,
        metadata: JSON.stringify({
          invoiceId: invoice.id,
          projectId: invoice.projectId || undefined,
          total: Number(invoice.total),
          status: invoice.status,
          documentsCount: files.length,
        }) as any,
      })
    } catch (e) {
      console.error('Failed to log invoice creation activity:', e)
    }

    return NextResponse.json({
      success: true,
      data: invoice,
      message: 'Invoice created successfully',
    })
  } catch (error: any) {
    console.error('Create invoice error:', error)
    if (error.name === 'ZodError') {
      const issues = error.issues ?? error.errors ?? []
      return NextResponse.json(
        { success: false, error: issues.map((e: any) => e.message).join(', ') },
        { status: 400 }
      )
    }
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to create invoice' },
      { status: 500 }
    )
  }
}
