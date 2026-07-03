import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has access to the project (admin, manager, or worker)
   

    const { id: projectId } = await params
    const body = await request.json()
    const { fileId, fileName, stageId } = body

    if (!fileId && !fileName) {
      return NextResponse.json({ 
        success: false, 
        error: "Either fileId or fileName must be provided" 
      }, { status: 400 })
    }

    // Delete file by fileId (individual file deletion)
    if (fileId) {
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

      await prisma.projectFile.delete({
        where: {
          id: fileId,
        },
      })

      return NextResponse.json({
        success: true,
        message: "File deleted successfully",
      })
    }

    // Delete file by fileName and stageId (bulk file deletion)
    if (fileName) {
      const whereClause: any = {
        fileName,
        projectId,
        companyId: user.companyId as any,
      }

      if (stageId) {
        whereClause.stageId = stageId
      }

      const projectFile = await prisma.projectFile.findFirst({
        where: whereClause,
      })

      if (!projectFile) {
        return NextResponse.json({ success: false, error: "File not found" }, { status: 404 })
      }

      await prisma.projectFile.delete({
        where: {
          id: projectFile.id,
        },
      })

      return NextResponse.json({
        success: true,
        message: "File deleted successfully",
      })
    }

    return NextResponse.json({ 
      success: false, 
      error: "Invalid request parameters" 
    }, { status: 400 })

  } catch (error) {
    console.error("Error deleting file:", error)
    return NextResponse.json(
      { success: false, error: "Failed to delete file" },
      { status: 500 }
    )
  }
}
