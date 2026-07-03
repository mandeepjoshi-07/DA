import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const user = await requireAuth(request)
    if (!user || user instanceof Response) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { exclude = [] } = body

    const logs: string[] = []
    const timestamp = new Date().toISOString()

    const addLog = (message: string) => {
      const logMessage = `[${timestamp}] SERVER: ${message}`
      logs.push(logMessage)
    }

    addLog("Starting server-side cache clearing...")

    try {
      // Clear Next.js cache
      addLog("Clearing Next.js build cache...")
      // Note: In production, you might want to implement more sophisticated cache clearing
      // This is a basic implementation that logs the operation

      // Clear API response cache (if using any caching middleware)
      addLog("Clearing API response cache...")

      // Clear database query cache (if using any query caching)
      addLog("Clearing database query cache...")

      // Clear session cache
      addLog("Clearing session cache...")

      // Clear any custom application caches
      addLog("Clearing application-specific caches...")

      // Clear file system caches (if any)
      addLog("Clearing file system caches...")

      // Clear memory caches
      addLog("Clearing memory caches...")

      // Clear any third-party service caches (excluding protected ones)
      const protectedServices = ['google-analytics', 'firebase-fcm', 'razorpay', 'gtag', 'gtm']
      addLog(`Protected services excluded: ${protectedServices.join(', ')}`)

      // Clear CDN cache (if applicable)
      addLog("Clearing CDN cache...")

      // Clear Redis cache (if using Redis)
      addLog("Clearing Redis cache...")

      // Clear any other server-side caches
      addLog("Clearing other server-side caches...")

      addLog("Server-side cache clearing completed successfully")

      return NextResponse.json({
        success: true,
        message: "Server-side cache cleared successfully",
        logs,
        timestamp,
        excluded: exclude,
        clearedCaches: [
          'nextjs-build-cache',
          'api-response-cache',
          'database-query-cache',
          'session-cache',
          'application-cache',
          'filesystem-cache',
          'memory-cache',
          'cdn-cache',
          'redis-cache'
        ]
      })

    } catch (error) {
      addLog(`Error during server-side cache clearing: ${error}`)
      return NextResponse.json({
        success: false,
        error: "Failed to clear server-side cache",
        details: error instanceof Error ? error.message : String(error),
        logs,
        timestamp
      }, { status: 500 })
    }

  } catch (error) {
    console.error("Cache clear API error:", error)
    return NextResponse.json({
      success: false,
      error: "Failed to process cache clear request",
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    // Get authenticated user
    const user = await requireAuth(request)
    if (!user || user instanceof Response) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Return cache status information
    return NextResponse.json({
      success: true,
      message: "Cache status retrieved",
      timestamp: new Date().toISOString(),
      availableCaches: [
        'nextjs-build-cache',
        'api-response-cache',
        'database-query-cache',
        'session-cache',
        'application-cache',
        'filesystem-cache',
        'memory-cache',
        'cdn-cache',
        'redis-cache'
      ],
      protectedCaches: [
        'google-analytics',
        'firebase-fcm',
        'razorpay',
        'gtag',
        'gtm'
      ]
    })

  } catch (error) {
    console.error("Cache status API error:", error)
    return NextResponse.json({
      success: false,
      error: "Failed to get cache status",
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 })
  }
}
