import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth } from "@/lib/auth"
import { writeFile, mkdir, access, stat } from "fs/promises"
import { join } from "path"
import { existsSync, fsync } from "fs"

export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const user = await requireAuth(request)
    if (!user || user instanceof Response) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has company
    if (!user.companyId) {
      return NextResponse.json({ success: false, error: "User company not found" }, { status: 404 })
    }

    // Parse form data
    const formData = await request.formData()
    const file = formData.get("logo") as File

    if (!file) {
      return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 })
    }

    // Validate file type
    if (!file.type.startsWith("image/")) {
      return NextResponse.json({ success: false, error: "File must be an image" }, { status: 400 })
    }

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      return NextResponse.json({ success: false, error: "File size must be less than 2MB" }, { status: 400 })
    }

    // Create uploads directory if it doesn't exist
    // Try multiple possible locations for production
    let uploadsDir = join(process.cwd(), "public", "uploads", "company-logos")


    try {
      // Check if directory exists, if not create it
      if (!existsSync(uploadsDir)) {
        await mkdir(uploadsDir, { recursive: true })
      } else {
        console.log(`Uploads directory already exists: ${uploadsDir}`)
      }

      // Verify directory is writable
      await access(uploadsDir, 2) // Check write permission
    } catch (dirError) {
      const errorMessage = dirError instanceof Error ? dirError.message : 'Unknown directory error'

      // In production, try alternative approaches if file system access fails
      if (process.env.NODE_ENV === 'production') {

        // Try multiple alternative locations
        const alternativePaths = [
          join(process.cwd(), "uploads", "company-logos"),           // Outside public
          join(process.cwd(), "..", "uploads", "company-logos"),      // Parent directory
          join("/tmp", "uploads", "company-logos"),                  // Temp directory (serverless)
          join(process.cwd(), "static", "uploads", "company-logos"), // Static directory
        ]

        let success = false
        for (const altPath of alternativePaths) {
          try {
            if (!existsSync(altPath)) {
              await mkdir(altPath, { recursive: true })
            }
            await access(altPath, 2)
            uploadsDir = altPath
            success = true
            break
          } catch (altError) {
            console.log(`Failed to use ${altPath}:`, altError instanceof Error ? altError.message : String(altError))
            continue
          }
        }

        if (!success) {
          console.error("All alternative directory creation attempts failed")
          return NextResponse.json({
            success: false,
            error: `File system access denied. Please contact support. Original error: ${errorMessage}`
          }, { status: 500 })
        }
      } else {
        return NextResponse.json({
          success: false,
          error: `Failed to create or access uploads directory: ${errorMessage}`
        }, { status: 500 })
      }
    }

    // Generate unique filename with cache-busting
    const fileExtension = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const timestamp = Date.now()
    const randomString = Math.random().toString(36).substring(2, 15)
    const fileName = `${user.companyId}_${timestamp}_${randomString}.${fileExtension}`
    const filePath = join(uploadsDir, fileName)

    // Convert file to buffer and save with IIS-specific handling
    try {
      const bytes = await file.arrayBuffer()
      const buffer = Buffer.from(bytes)
      console.log(`Attempting to write file: ${filePath}`)

      // Write file with explicit options for IIS
      await writeFile(filePath, buffer, {
        flag: 'w', // Explicit write mode
        mode: 0o644 // Set proper permissions
      })

      // Force file system sync for IIS
      const fd = await import('fs').then(fs => fs.promises.open(filePath, 'r+'))
      await fd.sync()
      await fd.close()

      // Verify file was written and is accessible
      const fileStats = await stat(filePath)
      console.log(`File written successfully: ${fileName}, size: ${fileStats.size} bytes`)

      // Additional verification for IIS
      if (fileStats.size === 0) {
        throw new Error('File was written but has zero size')
      }

    } catch (writeError) {
      console.error("File write error:", writeError)
      const errorMessage = writeError instanceof Error ? writeError.message : 'Unknown write error'
      return NextResponse.json({
        success: false,
        error: `Failed to save file: ${errorMessage}`
      }, { status: 500 })
    }

    // Generate public URL with cache-busting for IIS
    let logoUrl: string
    const cacheBuster = ``

    if (uploadsDir.includes('public')) {
      // File is in public directory - served directly with cache busting
      logoUrl = `/uploads/company-logos/${fileName}${cacheBuster}`
    } else if (uploadsDir.includes('/tmp')) {
      // File is in temp directory - might need special handling
      logoUrl = `/uploads/company-logos/${fileName}${cacheBuster}`
      console.log(`Warning: File stored in temp directory: ${uploadsDir}`)
    } else {
      // File is in alternative directory - might need custom serving
      logoUrl = `/uploads/company-logos/${fileName}${cacheBuster}`
      console.log(`File stored in alternative directory: ${uploadsDir}`)
    }

    console.log(`Generated logo URL: ${logoUrl}`)

    // Update company logo in database
    try {
      console.log(`Updating company logo in database for company: ${user.companyId}`)
      await prisma.company.update({
        where: { id: user.companyId },
        data: { logoUrl }
      })
    } catch (dbError) {
      console.error("Database update error:", dbError)
      const errorMessage = dbError instanceof Error ? dbError.message : 'Unknown database error'
      // Even if database update fails, we should still return success since file was uploaded
      // The file exists and can be accessed, just the database reference failed
      return NextResponse.json({
        success: true,
        message: "Logo uploaded successfully, but database update failed. Please try again.",
        logoUrl,
        warning: `Database update failed: ${errorMessage}`
      })
    }

    const response = NextResponse.json({
      success: true,
      message: "Logo uploaded successfully",
      logoUrl,
      fileName,
      fileSize: (await stat(filePath)).size,
      timestamp
    })

    // Add headers to prevent IIS caching issues
    response.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate')
    response.headers.set('Pragma', 'no-cache')
    response.headers.set('Expires', '0')

    return response
  } catch (error) {
    console.error("Logo upload error:", error)

    // Provide more specific error messages based on the error type
    let errorMessage = "Internal server error"
    let statusCode = 500

    if (error instanceof Error) {
      if (error.message.includes("ENOENT")) {
        errorMessage = "File system error: Directory not found"
      } else if (error.message.includes("EACCES")) {
        errorMessage = "Permission denied: Cannot write to uploads directory"
      } else if (error.message.includes("ENOSPC")) {
        errorMessage = "No space left on device"
      } else if (error.message.includes("EMFILE") || error.message.includes("ENFILE")) {
        errorMessage = "Too many open files"
      } else {
        errorMessage = `Upload failed: ${error.message}`
      }
    } else {
      errorMessage = `Upload failed: ${String(error)}`
    }

    return NextResponse.json(
      {
        success: false,
        error: errorMessage,
        details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
      },
      { status: statusCode }
    )
  }
}
