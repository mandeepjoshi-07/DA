import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { existsSync } from 'fs'
import { isSegmentSafe, isPathSafe } from '@/lib/path-security'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path } = await params

    // Reject any segment containing traversal sequences
    if (!path.every(isSegmentSafe)) {
      return NextResponse.json({ error: 'Invalid path' }, { status: 400 })
    }

    const filePath = path.join('/')

    // Check public/uploads first (new uploads), then root uploads (legacy)
    const publicPath = join(process.cwd(), 'public', 'uploads', filePath)
    const rootPath = join(process.cwd(), 'uploads', filePath)
    const fullPath = existsSync(publicPath) ? publicPath : rootPath

    // Security check — ensure resolved path stays within allowed directories
    const cwd = process.cwd()
    if (!isPathSafe(fullPath, [join(cwd, 'public', 'uploads'), join(cwd, 'uploads')])) {
      return NextResponse.json({ error: 'Invalid path' }, { status: 400 })
    }

    // Check if file exists in either location
    if (!existsSync(fullPath)) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 })
    }

    // Read the file
    const fileBuffer = await readFile(fullPath)
    
    // Get file extension to determine content type
    const extension = filePath.split('.').pop()?.toLowerCase()
    let contentType = 'application/octet-stream'
    
    switch (extension) {
      case 'jpg':
      case 'jpeg':
        contentType = 'image/jpeg'
        break
      case 'png':
        contentType = 'image/png'
        break
      case 'gif':
        contentType = 'image/gif'
        break
      case 'webp':
        contentType = 'image/webp'
        break
      case 'svg':
        contentType = 'image/svg+xml'
        break
    }

    // Return the file with appropriate headers
    return new NextResponse(fileBuffer as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  } catch (error) {
    console.error('Error serving file:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}