import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { readFile } from "fs/promises"
import { join } from "path"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; fileId: string }> }
) {
  try {
    const { id: projectId, fileId } = await params
    const { searchParams } = new URL(request.url)
    const isPreview = searchParams.get("preview") === "true"
    const stageId = searchParams.get("stageId")


    // Get file record
    const projectFile = await prisma.projectFile.findFirst({
      where: {
        id: fileId,
        projectId,
        ...(stageId && { stageId: stageId }),
      },
    })

    if (!projectFile) {
      return NextResponse.json({ success: false, error: "File not found" }, { status: 404 })
    }

    let fileBuffer: Buffer

    if (projectFile.filePath.startsWith('database://')) {
      // File is stored in database as base64
      if (!projectFile.fileData) {
        console.error(`❌ File data not found in database for file: ${fileId}`)
        return NextResponse.json({ success: false, error: "File data not found" }, { status: 404 })
      }
      fileBuffer = Buffer.from(projectFile.fileData, 'base64')
    } else {
      // File is stored on disk - use the stored filePath
      const filePath = join(process.cwd(), 'public', projectFile.filePath)

      try {
        fileBuffer = await readFile(filePath)
      } catch (error) {
        console.error(`❌ File not found on disk: ${filePath}`, error)
        // If file doesn't exist on disk, check if it's stored in database
        if (projectFile.fileData) {
          fileBuffer = Buffer.from(projectFile.fileData, 'base64')
        } else {
          console.error(`❌ No file data available for file: ${fileId}`)
          return NextResponse.json({ success: false, error: "File not found on disk and no database backup" }, { status: 404 })
        }
      }
    }

    // Set appropriate headers
    const headers = new Headers()
    headers.set("Content-Type", projectFile.fileType)

    // Add caching headers for better performance
    headers.set("Cache-Control", "public, max-age=31536000, immutable")
    headers.set("Expires", new Date(Date.now() + 31536000000).toUTCString())

    if (isPreview) {
      // For preview, don't set Content-Disposition to allow inline viewing
      headers.set("Cache-Control", "public, max-age=3600")
    } else {
      // For download, set Content-Disposition to trigger download
      headers.set("Content-Disposition", `attachment; filename="${projectFile.originalName}"`)
      // Keep the long cache for downloads too
      headers.set("Cache-Control", "public, max-age=31536000, immutable")
    }

    headers.set("Content-Length", projectFile.fileSize.toString())

    return new NextResponse(fileBuffer as any, {
      status: 200,
      headers,
    })
  } catch (error) {
    console.error("Error downloading file:", error)
    return NextResponse.json(
      { success: false, error: "Failed to download file" },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; fileId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id: projectId, fileId } = await params

    // Get file record
    const projectFile = await prisma.projectFile.findFirst({
      where: {
        id: fileId,
        projectId,
        companyId: user.companyId as any,
      },
    })

    if (!projectFile) {
      return NextResponse.json({ success: false, error: "File not found" }, { status: 404 })
    }

    // Delete file from database
    await prisma.projectFile.delete({
      where: {
        id: fileId,
      },
    })

    // Note: In production, you might want to also delete the physical file from disk
    // For now, we'll just remove the database record

    return NextResponse.json({
      success: true,
      message: "File deleted successfully",
    })
  } catch (error) {
    console.error("Error deleting file:", error)
    return NextResponse.json(
      { success: false, error: "Failed to delete file" },
      { status: 500 }
    )
  }
}
