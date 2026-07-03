import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { rename } from "fs/promises"
import { join } from "path"
import { existsSync } from "fs"
import { prisma } from "@/lib/db"

function getBaseUrl(request: NextRequest): string {
  const host = request.headers.get("host") || "localhost:3000"
  const proto = request.headers.get("x-forwarded-proto") || "http"
  return `${proto}://${host}`
}

// POST: Rename a project file (replaces PUT /api/projects/[id]/files)
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    if (!['admin', 'manager', 'worker'].includes(user.role)) {
      return NextResponse.json({ success: false, error: "Access denied" }, { status: 403 })
    }

    const { id: projectId } = await params
    const { searchParams } = new URL(request.url)
    const oldFileName = searchParams.get('oldFileName')
    const newFileName = searchParams.get('newFileName')
    const stageId = searchParams.get('stageId')

    if (!oldFileName || !newFileName) {
      return NextResponse.json({
        success: false,
        error: "Old file name and new file name are required"
      }, { status: 400 })
    }

    if (newFileName.includes('/') || newFileName.includes('\\')) {
      return NextResponse.json({
        success: false,
        error: "Invalid file name. File name cannot contain path separators"
      }, { status: 400 })
    }

    const publicDir = join(process.cwd(), 'public', 'files', 'projects', projectId)
    const finalDir = stageId ? join(publicDir, stageId) : publicDir
    const oldFilePath = join(finalDir, oldFileName)
    const newFilePath = join(finalDir, newFileName)

    if (!existsSync(oldFilePath)) {
      return NextResponse.json({ success: false, error: "File not found" }, { status: 404 })
    }

    if (existsSync(newFilePath)) {
      return NextResponse.json({
        success: false,
        error: "A file with this name already exists"
      }, { status: 409 })
    }

    const projectFile = await prisma.projectFile.findFirst({
      where: {
        fileName: oldFileName,
        projectId: projectId,
        companyId: user.companyId!,
        ...(stageId && { stageId: stageId })
      }
    })

    if (!projectFile) {
      return NextResponse.json({ success: false, error: "File record not found" }, { status: 404 })
    }

    const baseUrl = getBaseUrl(request)

    await rename(oldFilePath, newFilePath)

    await prisma.projectFile.update({
      where: { id: projectFile.id },
      data: {
        fileName: newFileName,
        filePath: `/files/projects/${projectId}/${stageId ? `${stageId}/` : ''}${newFileName}`
      }
    })

    return NextResponse.json({
      success: true,
      message: "File renamed successfully",
      data: {
        oldFileName,
        newFileName,
        newFilePath: `${baseUrl}/api/projects/${projectId}/files/${projectFile.id}${stageId ? `?stageId=${stageId}` : ''}`
      }
    })
  } catch (error) {
    console.error("File rename error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to rename file" },
      { status: 500 }
    )
  }
}
