import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { writeFile, mkdir } from "fs/promises"
import { join } from "path"
import { existsSync } from "fs"
import { NotificationService } from "@/lib/services/notification.service"

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = await params
    const user = await getAuthenticatedWorker(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    // Verify task ownership
    const task = await prisma.workflowTask.findFirst({
      where: {
        id: id,
        assigneeId: user.id,
        companyId: user.companyId!
      },
      include: {
        stage: {
          include: {
            project: {
              select: {
                id: true,
                name: true,
                projectManagerId: true,
                createdById: true
              }
            }
          }
        }
      }
    })

    if (!task) {
      return NextResponse.json(
        { success: false, error: "Task not found or access denied" },
        { status: 404 }
      )
    }

    const formData = await request.formData()
    const file = formData.get("file") as File
    const description = formData.get("description") as string

    if (!file) {
      return NextResponse.json(
        { success: false, error: "No file provided" },
        { status: 400 }
      )
    }

    // Validate file size (10MB limit)
    const maxSize = 10 * 1024 * 1024 // 10MB
    if (file.size > maxSize) {
      return NextResponse.json(
        { success: false, error: "File size too large. Maximum 10MB allowed." },
        { status: 400 }
      )
    }

    // Validate file type
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
      'application/zip',
      'application/x-rar-compressed'
    ]

    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { success: false, error: "File type not allowed" },
        { status: 400 }
      )
    }

    // Create upload directory if it doesn't exist
    const uploadDir = join(process.cwd(), "public", "uploads", "tasks", id)
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true })
    }

    // Generate unique filename
    const timestamp = Date.now()
    const fileExtension = file.name.split('.').pop()
    const fileName = `task_${id}_${timestamp}.${fileExtension}`
    const filePath = join(uploadDir, fileName)
    const publicUrl = `/uploads/tasks/${id}/${fileName}`

    // Save file to disk
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(filePath, buffer)

    // Save file info to database
    const projectFile = await prisma.projectFile.create({
      data: {
        fileName: file.name,
        originalName: file.name,
        filePath: publicUrl,
        fileSize: file.size,
        fileType: file.type,
        projectId: task.stage.project.id,
        uploadedById: user.id,
        companyId: user.companyId!,
        stageId: task.stage.id
      }
    })

    // Create activity log
    await prisma.activityLog.create({
      data: {
        action: "file_uploaded",
        description: `File "${file.name}" uploaded to task "${task.title}"`,
        metadata: JSON.stringify({
          taskId: id,
          fileId: projectFile.id,
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type,
          uploadedBy: user.id
        }),
        projectId: task.stage.project.id,
        userId: user.id,
        companyId: user.companyId!
      }
    })

    // Send push notifications using NotificationService
    const notificationRecipients = [
      task.stage.project.projectManagerId,
      task.stage.project.createdById
    ].filter(Boolean)

    for (const recipientId of notificationRecipients) {
      if (recipientId && recipientId !== user.id) {
        try {
          // Send push notification (includes database logging)
          await NotificationService.sendToUser(recipientId, {
            title: "File Uploaded to Task",
            body: `New file "${file.name}" uploaded to task "${task.title}" by ${user.firstName} ${user.lastName}`,
            data: {
              type: "file_upload",
              actionUrl: `/projects/${task.stage.project.id}`,
              taskId: id,
              projectId: task.stage.project.id,
              fileId: projectFile.id,
              fileName: file.name,
              fileSize: file.size.toString(),
              fileType: file.type,
              uploadedBy: user.id,
              projectName: task.stage.project.name,
              uploadedAt: new Date().toISOString()
            }
          })
          console.log(`📱 Push notification sent for file upload to user ${recipientId}`)
        } catch (notificationError) {
          console.error("Failed to send file upload push notification:", notificationError)
          // Continue with other notifications even if one fails
        }
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        file: {
          id: projectFile.id,
          fileName: projectFile.fileName,
          filePath: projectFile.filePath,
          fileSize: projectFile.fileSize,
          fileType: projectFile.fileType,
          uploadedAt: projectFile.createdAt,
          uploadedBy: {
            id: user.id,
            firstName: user.firstName,
            lastName: user.lastName
          }
        }
      },
      message: "File uploaded successfully and push notifications sent"
    })

  } catch (error) {
    console.error("Task file upload error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = await params
    const user = await getAuthenticatedWorker(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    // Verify task ownership
    const task = await prisma.workflowTask.findFirst({
      where: {
        id: id,
        assigneeId: user.id,
        companyId: user.companyId!
      },
      include: {
        stage: {
          include: {
            project: {
              select: {
                id: true
              }
            }
          }
        }
      }
    })

    if (!task) {
      return NextResponse.json(
        { success: false, error: "Task not found or access denied" },
        { status: 404 }
      )
    }

    // Get task files (files uploaded to this stage)
    const files = await prisma.projectFile.findMany({
      where: {
        projectId: task.stage.project.id,
        stageId: task.stage.id
      },
      include: {
        uploadedBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        files: files.map(file => ({
          id: file.id,
          fileName: file.fileName,
          filePath: file.filePath,
          fileSize: file.fileSize,
          fileType: file.fileType,
          uploadedAt: file.createdAt,
          uploadedBy: file.uploadedBy
        }))
      }
    })

  } catch (error) {
    console.error("Task files fetch error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
