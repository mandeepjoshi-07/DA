import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { writeFile, mkdir, unlink, readdir, stat, rename } from "fs/promises"
import { join } from "path"
import { existsSync } from "fs"
import { prisma } from "@/lib/db"
import { NotificationService } from "@/lib/services/notification.service"

// Allowed file types for security
const ALLOWED_FILE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'application/zip',
  'application/x-rar-compressed',
  'application/acad',
  'application/x-acad',
  'application/autocad_dwg',
  'image/vnd.dwg',
  'drawing/dwg',
  '',  // DWG files often have empty MIME type in browsers
]

// Maximum file size (10MB)
const MAX_FILE_SIZE = 10 * 1024 * 1024

// Helper function to get base URL from request
function getBaseUrl(request: NextRequest): string {
  const protocol = request.headers.get('x-forwarded-proto') || 'http'
  const host = request.headers.get('host') || 'localhost:3000'
  return `${protocol}://${host}`
}

// Helper function to get file type from filename
function getFileType(filename: string): string {
  const extension = filename.split('.').pop()?.toLowerCase()
  const typeMap: { [key: string]: string } = {
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'webp': 'image/webp',
    'pdf': 'application/pdf',
    'doc': 'application/msword',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'xls': 'application/vnd.ms-excel',
    'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'txt': 'text/plain',
    'zip': 'application/zip',
    'rar': 'application/x-rar-compressed',
    'dwg': 'application/acad',
    'svg': 'image/svg+xml',
  }
  return typeMap[extension || ''] || 'application/octet-stream'
}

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
    if (!['admin', 'manager', 'worker'].includes(user.role)) {
      return NextResponse.json({ success: false, error: "Access denied" }, { status: 403 })
    }

    const { id: projectId } = await params

    // Get form data
    const formData = await request.formData()
    const file = formData.get('file') as File
    const stageId = formData.get('stageId') as string

    if (!file) {
      return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 })
    }

    // Validate file type — check by MIME type or .dwg extension (browsers often misreport DWG MIME)
    const isDwg = file.name.toLowerCase().endsWith('.dwg')
    if (!ALLOWED_FILE_TYPES.includes(file.type) && !isDwg) {
      return NextResponse.json({
        success: false,
        error: "File type not allowed. Allowed types: images, PDF, Word, Excel, DWG, text files, archives"
      }, { status: 400 })
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ 
        success: false, 
        error: "File too large. Maximum size is 10MB" 
      }, { status: 400 })
    }

    // Create public directory if it doesn't exist
    const publicDir = join(process.cwd(), 'public', 'files', 'projects', projectId)
    if (!existsSync(publicDir)) {
      await mkdir(publicDir, { recursive: true })
    }

    // Generate unique filename
    const timestamp = Date.now()
    const randomString = Math.random().toString(36).substring(2, 15)
    const fileExtension = file.name.split('.').pop()
    const fileName = `${timestamp}_${randomString}.${fileExtension}`
    
    // Create stage-specific directory if stageId provided
    const finalUploadDir = stageId ? join(publicDir, stageId) : publicDir
    if (!existsSync(finalUploadDir)) {
      await mkdir(finalUploadDir, { recursive: true })
    }

    // Save file to disk
    const filePath = join(finalUploadDir, fileName)
    const fileBuffer = await file.arrayBuffer()
    await writeFile(filePath, Buffer.from(fileBuffer))

    // Get base URL from request
    const baseUrl = getBaseUrl(request)

    // Store file information in database
    const projectFile = await prisma.projectFile.create({
      data: {
        fileName: fileName,
        originalName: file.name,
        fileType: file.type,
        fileSize: file.size,
        filePath: `/files/projects/${projectId}/${stageId ? `${stageId}/` : ''}${fileName}`,
        projectId: projectId,
        stageId: stageId || null,
        companyId: user.companyId!,
        uploadedById: user.id
      },
      include: {
        uploadedBy: {
          select: {
            firstName: true,
            lastName: true
          }
        }
      }
    })

    // Get project details for notifications
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: {
        name: true,
        projectManagerId: true,
        createdById: true,
        company: {
          select: {
            name: true
          }
        }
      }
    })

    if (project) {
      // Send push notification to project manager and creator
      const notificationTargets = [
        project.projectManagerId,
        project.createdById
      ].filter(Boolean) as string[]

      // Send notifications to all targets
      await Promise.all(
        notificationTargets.map(async (targetUserId) => {
          if (targetUserId !== user.id) { // Don't notify the uploader
            try {
              // Database notification
              await NotificationService.createNotification({
                companyId: user.companyId!,
                userId: targetUserId,
                title: "New File Uploaded",
                message: `${user.firstName} ${user.lastName} uploaded "${file.name}" to project "${project.name}"`,
                type: "info",
                actionUrl: `/projects/${projectId}`,
                metadata: JSON.stringify({
                  projectId: projectId,
                  projectName: project.name,
                  fileName: file.name,
                  fileType: file.type,
                  fileSize: file.size,
                  uploadedBy: {
                    id: user.id,
                    name: `${user.firstName} ${user.lastName}`
                  },
                  uploadedAt: new Date().toISOString()
                })
              })

              // Push notification
              await NotificationService.sendToUser(targetUserId, {
                title: "New File Uploaded",
                body: `${user.firstName} ${user.lastName} uploaded "${file.name}" to project "${project.name}"`,
                data: {
                  type: 'file_upload',
                  projectId: projectId,
                  projectName: project.name,
                  fileName: file.name,
                  actionUrl: `/projects/${projectId}`
                }
              })
            } catch (error) {
              console.error('Error sending file upload notification:', error)
            }
          }
        })
      )
    }

    // Return file information
    const fileInfo = {
      id: projectFile.id,
      originalName: projectFile.originalName,
      fileName: projectFile.fileName,
      fileType: projectFile.fileType,
      fileSize: projectFile.fileSize,
      filePath: `${baseUrl}/api/projects/${projectId}/files/${projectFile.id}${stageId ? `?stageId=${stageId}` : ''}`,
      uploadedBy: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName
      },
      uploadedAt: projectFile.createdAt.toISOString(),
      projectId: projectId,
      stageId: stageId || null
    }

    return NextResponse.json({
      success: true,
      data: fileInfo,
      message: "File uploaded successfully"
    })

  } catch (error) {
    console.error("File upload error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to upload file" },
      { status: 500 }
    )
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has access to the project (admin, manager, or worker)
    if (!['admin', 'manager', 'worker'].includes(user.role)) {
      return NextResponse.json({ success: false, error: "Access denied" }, { status: 403 })
    }

    const { id: projectId } = await params
    const { searchParams } = new URL(request.url)
    const stageId = searchParams.get('stageId')

    // Get files from database
    const files = await prisma.projectFile.findMany({
      where: {
        projectId: projectId,
        companyId: user.companyId!,
        ...(stageId && { stageId: stageId })
      },
      include: {
        uploadedBy: {
          select: {
            firstName: true,
            lastName: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    // Get base URL from request
    const baseUrl = getBaseUrl(request)

    const fileList = files.map(file => ({
      id: file.id,
      originalName: file.originalName,
      fileName: file.fileName,
      fileType: file.fileType,
      fileSize: file.fileSize,
      filePath: `${baseUrl}/api/projects/${projectId}/files/${file.id}${stageId ? `?stageId=${stageId}` : ''}`,
      uploadedBy: {
        id: file.uploadedById,
        firstName: file.uploadedBy.firstName,
        lastName: file.uploadedBy.lastName
      },
      uploadedAt: file.createdAt.toISOString(),
      projectId: file.projectId,
      stageId: file.stageId
    }))

    return NextResponse.json({
      success: true,
      data: fileList,
      message: "Files retrieved successfully"
    })

  } catch (error) {
    console.error("File retrieval error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to retrieve files" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has access to the project (admin, manager, or worker)
    if (!['admin', 'manager', 'worker'].includes(user.role)) {
      return NextResponse.json({ success: false, error: "Access denied" }, { status: 403 })
    }

    const { id: projectId } = await params
    const { searchParams } = new URL(request.url)
    const fileId = searchParams.get('fileId')

    if (!fileId) {
      return NextResponse.json({ success: false, error: "File ID required" }, { status: 400 })
    }

    // Get file from database
    const projectFile = await prisma.projectFile.findFirst({
      where: {
        id: fileId,
        projectId: projectId,
        companyId: user.companyId!
      }
    })

    if (!projectFile) {
      return NextResponse.json({ success: false, error: "File not found" }, { status: 404 })
    }

    // Construct file path
    const publicDir = join(process.cwd(), 'public')
    const filePath = join(publicDir, projectFile.filePath)

    // Delete file from disk if it exists
    if (existsSync(filePath)) {
      await unlink(filePath)
    }

    // Delete file record from database
    await prisma.projectFile.delete({
      where: {
        id: fileId
      }
    })

    return NextResponse.json({
      success: true,
      message: "File deleted successfully"
    })

  } catch (error) {
    console.error("File deletion error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to delete file" },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has access to the project (admin, manager, or worker)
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

    // Validate new file name (basic validation)
    if (newFileName.includes('/') || newFileName.includes('\\')) {
      return NextResponse.json({ 
        success: false, 
        error: "Invalid file name. File name cannot contain path separators" 
      }, { status: 400 })
    }

    // Construct file paths
    const publicDir = join(process.cwd(), 'public', 'files', 'projects', projectId)
    const finalDir = stageId ? join(publicDir, stageId) : publicDir
    const oldFilePath = join(finalDir, oldFileName)
    const newFilePath = join(finalDir, newFileName)

    // Check if old file exists
    if (!existsSync(oldFilePath)) {
      return NextResponse.json({ success: false, error: "File not found" }, { status: 404 })
    }

    // Check if new file name already exists
    if (existsSync(newFilePath)) {
      return NextResponse.json({ 
        success: false, 
        error: "A file with this name already exists" 
      }, { status: 409 })
    }

    // Get the file record to get the fileId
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

    // Get base URL from request
    const baseUrl = getBaseUrl(request)

    // Rename file
    await rename(oldFilePath, newFilePath)

    // Update the database record with new file name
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