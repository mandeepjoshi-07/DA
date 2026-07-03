import { NextRequest, NextResponse } from "next/server"
import { writeFile, mkdir } from "fs/promises"
import { join } from "path"
import { v4 as uuidv4 } from "uuid"

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const files = formData.getAll("images") as File[]
    
    if (!files || files.length === 0) {
      return NextResponse.json(
        { success: false, error: "No files uploaded" },
        { status: 400 }
      )
    }
    
    // Validate files
    const validFiles = []
    for (const file of files) {
      // Check if it's actually a file
      if (!file || typeof file === "string") {
        continue
      }
      
      // Check file size (5MB limit)
      if (file.size > 5 * 1024 * 1024) {
        return NextResponse.json(
          { success: false, error: `File ${file.name} is too large. Maximum size is 5MB.` },
          { status: 400 }
        )
      }
      
      // Check file type
      if (!file.type.startsWith("image/")) {
        return NextResponse.json(
          { success: false, error: `File ${file.name} is not an image.` },
          { status: 400 }
        )
      }
      
      validFiles.push(file)
    }
    
    if (validFiles.length === 0) {
      return NextResponse.json(
        { success: false, error: "No valid image files found" },
        { status: 400 }
      )
    }
    
    if (validFiles.length > 3) {
      return NextResponse.json(
        { success: false, error: "Maximum 3 images allowed" },
        { status: 400 }
      )
    }
    
    // Create feedback uploads directory if it doesn't exist
    const uploadsDir = join(process.cwd(), "uploads", "feedback")
    
    try {
      await mkdir(uploadsDir, { recursive: true })
    } catch (error) {
      // Directory might already exist, that's fine
    }
    
    const imageUrls: string[] = []
    
    // Process each file
    for (const file of validFiles) {
      try {
        // Generate unique filename
        const fileExtension = file.name.split('.').pop()?.toLowerCase()
        const fileName = `${Date.now()}-${uuidv4()}.${fileExtension}`
        const filePath = join(uploadsDir, fileName)
        
        // Convert file to buffer and save
        const bytes = await file.arrayBuffer()
        const buffer = Buffer.from(bytes)
        await writeFile(filePath, buffer)
        
        // Create full URL for the uploaded file
        const protocol = request.headers.get('x-forwarded-proto') || 'http'
        const host = request.headers.get('host') || 'localhost:3000'
        const baseUrl = `${protocol}://${host}`
        const imageUrl = `${baseUrl}/api/uploads/feedback/${fileName}`
        imageUrls.push(imageUrl)
        
        console.log(`File uploaded: ${fileName} (${file.size} bytes)`)
        
      } catch (error) {
        console.error(`Error saving file ${file.name}:`, error)
        return NextResponse.json(
          { success: false, error: `Failed to save file ${file.name}` },
          { status: 500 }
        )
      }
    }
    
    return NextResponse.json({
      success: true,
      imageUrls,
      message: `Successfully uploaded ${imageUrls.length} image(s)`
    })
    
  } catch (error) {
    console.error("Error in image upload:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
