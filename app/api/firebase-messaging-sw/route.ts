import { NextResponse } from 'next/server'
import { readFileSync } from 'fs'
import { join } from 'path'

/**
 * API Route to serve Firebase Messaging Service Worker with correct MIME type
 * This fixes the issue where the service worker isn't served with application/javascript Content-Type
 */
export async function GET() {
  try {
    // Read the service worker file from public folder
    const filePath = join(process.cwd(), 'public', 'firebase-messaging-sw.js')
    const fileContents = readFileSync(filePath, 'utf-8')

    // Return with proper Content-Type header for service workers
    return new NextResponse(fileContents, {
      status: 200,
      headers: {
        'Content-Type': 'application/javascript',
        'Service-Worker-Allowed': '/',
        'Cache-Control': 'public, max-age=0, must-revalidate',
      },
    })
  } catch (error) {
    console.error('Error serving service worker:', error)
    return new NextResponse(
      `// Service worker file not found\nconsole.error('Firebase service worker not available');`,
      {
        status: 404,
        headers: {
          'Content-Type': 'application/javascript',
        },
      }
    )
  }
}

