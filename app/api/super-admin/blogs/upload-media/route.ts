import { NextRequest, NextResponse } from "next/server"
import { writeFile, mkdir } from "fs/promises"
import { join } from "path"
import { existsSync } from "fs"
import { v4 as uuidv4 } from "uuid"
import { requireSuperAdminOrBlogger } from "@/lib/auth"

const MAX_IMAGE_SIZE = 5 * 1024 * 1024 // 5MB
const MAX_VIDEO_SIZE = 50 * 1024 * 1024 // 50MB

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm']

export async function POST(request: NextRequest) {
  try {
    const user = await requireSuperAdminOrBlogger(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const formData = await request.formData()
    // CKEditor 5 sends file as 'upload', other clients send as 'file'
    const file = (formData.get('upload') || formData.get('file')) as File
    const mediaType = formData.get('type') as string || 'image'
    const isCKEditorRequest = formData.get('upload') !== null

    if (!file) {
      return NextResponse.json(
        { success: false, error: "No file provided" },
        { status: 400 }
      )
    }

    // Validate file type
    if (mediaType === 'image') {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        return NextResponse.json(
          { success: false, error: "Invalid image type. Allowed: jpg, png, webp, gif" },
          { status: 400 }
        )
      }

      // Validate file size
      if (file.size > MAX_IMAGE_SIZE) {
        return NextResponse.json(
          { success: false, error: "Image too large. Maximum size is 5MB" },
          { status: 400 }
        )
      }
    } else if (mediaType === 'video') {
      if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
        return NextResponse.json(
          { success: false, error: "Invalid video type. Allowed: mp4, webm" },
          { status: 400 }
        )
      }

      // Validate file size
      if (file.size > MAX_VIDEO_SIZE) {
        return NextResponse.json(
          { success: false, error: "Video too large. Maximum size is 50MB" },
          { status: 400 }
        )
      }
    }

    // Create upload directory if it doesn't exist
    const uploadDir = join(process.cwd(), 'public', 'uploads', 'blogs', mediaType === 'image' ? 'images' : 'videos')
    
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true })
    }

    // Generate unique filename
    const fileExtension = file.name.split('.').pop()?.toLowerCase()
    const fileName = `${Date.now()}-${uuidv4()}.${fileExtension}`
    const filePath = join(uploadDir, fileName)

    // Convert file to buffer and save
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(filePath, buffer)

    // Generate URL
    const mediaUrl = `/uploads/blogs/${mediaType === 'image' ? 'images' : 'videos'}/${fileName}`

    // Return format based on request type
    // CKEditor 5 expects: { url: "..." }
    // Other clients expect: { success: true, data: { url: "..." } }
    if (isCKEditorRequest) {
      return NextResponse.json({
        url: mediaUrl
      })
    }

    return NextResponse.json({
      success: true,
      data: {
        url: mediaUrl,
        filename: file.name,
        size: file.size,
        type: file.type
      },
      message: "File uploaded successfully"
    })
  } catch (error) {
    console.error("Error uploading media:", error)
    return NextResponse.json(
      { success: false, error: "Failed to upload file" },
      { status: 500 }
    )
  }
}

