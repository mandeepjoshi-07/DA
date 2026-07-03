import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { writeFile, mkdir } from "fs/promises"
import { join } from "path"
import { existsSync } from "fs"
import { prisma } from "@/lib/db"

// Allowed file types for receipts (JPG, PNG, PDF only)
const ALLOWED_FILE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
]

// Maximum file size (5MB)
const MAX_FILE_SIZE = 5 * 1024 * 1024

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id: stockOutId } = await params

    // Verify stock out exists and belongs to user's company
    const stockOut = await prisma.stockOut.findFirst({
      where: {
        id: stockOutId,
        companyId: user.companyId,
      },
    })

    if (!stockOut) {
      return NextResponse.json(
        { success: false, error: "Stock out not found" },
        { status: 404 }
      )
    }

    // Check permissions - same as stock out create/edit
    // Users who can create/edit stock out can upload receipts
    if (!['admin', 'manager', 'super_admin'].includes(user.role)) {
      return NextResponse.json(
        { success: false, error: "Access denied. Only admins and managers can upload receipts." },
        { status: 403 }
      )
    }

    // Get form data
    const formData = await request.formData()
    const files = formData.getAll('files') as File[]

    if (!files || files.length === 0) {
      return NextResponse.json(
        { success: false, error: "No files provided" },
        { status: 400 }
      )
    }

    // Validate all files
    const validFiles: File[] = []
    for (const file of files) {
      // Check if it's actually a file
      if (!file || typeof file === "string") {
        continue
      }

      // Validate file type
      if (!ALLOWED_FILE_TYPES.includes(file.type)) {
        return NextResponse.json(
          {
            success: false,
            error: "Only JPG, PNG or PDF files are allowed.",
          },
          { status: 400 }
        )
      }

      // Validate file size
      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          {
            success: false,
            error: `File size exceeds the allowed limit of 5 MB.`,
          },
          { status: 400 }
        )
      }

      validFiles.push(file)
    }

    if (validFiles.length === 0) {
      return NextResponse.json(
        { success: false, error: "No valid files found" },
        { status: 400 }
      )
    }

    // Create upload directory if it doesn't exist
    const uploadDir = join(process.cwd(), "public", "uploads", "stock-out", stockOutId)
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true })
    }

    const uploadedReceipts = []

    // Process each file
    for (const file of validFiles) {
      // Generate unique filename
      const timestamp = Date.now()
      const randomString = Math.random().toString(36).substring(2, 15)
      const fileExtension = file.name.split('.').pop()
      const fileName = `receipt_${timestamp}_${randomString}.${fileExtension}`
      const filePath = join(uploadDir, fileName)
      const publicUrl = `/uploads/stock-out/${stockOutId}/${fileName}`

      // Save file to disk
      const bytes = await file.arrayBuffer()
      const buffer = Buffer.from(bytes)
      await writeFile(filePath, buffer)

      // Save file info to database
      const receipt = await prisma.stockOutReceipt.create({
        data: {
          fileName: fileName,
          originalName: file.name,
          fileType: file.type,
          fileSize: file.size,
          filePath: publicUrl,
          stockOutId: stockOutId,
          companyId: user.companyId,
          uploadedById: user.id,
        },
        include: {
          uploadedBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      })

      uploadedReceipts.push(receipt)
    }

    return NextResponse.json({
      success: true,
      data: uploadedReceipts,
      message: `${uploadedReceipts.length} file(s) uploaded successfully`,
    })
  } catch (error: any) {
    console.error("Error uploading receipts:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Could not upload the file. Please try again.",
      },
      { status: 500 }
    )
  }
}

