import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

// Schema for a single location log entry
const locationLogEntrySchema = z.object({
  workSessionId: z.string().optional().nullable(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().optional().nullable(),
  altitude: z.number().optional().nullable(),
  speed: z.number().optional().nullable(),
  heading: z.number().optional().nullable(),
  timestamp: z.string().datetime().optional(), // ISO datetime string for offline sync
})

// Schema for the batch request
const batchLocationLogsSchema = z.object({
  userId: z.string(), // User ID in request body
  locationLogs: z.array(locationLogEntrySchema).min(1).max(1000), // Limit to 1000 logs per batch
})

export async function POST(request: NextRequest) {
  try {
    console.log("[Location Logs Batch] Request received")
    
    const user = await getAuthenticatedUser(request)
    
    if (!user) {
      console.log("[Location Logs Batch] Authentication failed")
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }
    
    console.log("[Location Logs Batch] User authenticated:", user.id)

    if (user.role !== "worker") {
      return NextResponse.json(
        { success: false, error: "Associate access required" },
        { status: 403 }
      )
    }

    if (!user.companyId) {
      return NextResponse.json(
        { success: false, error: "User must be associated with a company" },
        { status: 400 }
      )
    }

    const body = await request.json()
    const validatedData = batchLocationLogsSchema.parse(body)

    const { locationLogs, userId: requestedUserId } = validatedData
    const authenticatedUserId = user.id
    const companyId = user.companyId as string

    // Validate that the requested userId matches the authenticated user
    if (requestedUserId !== authenticatedUserId) {
      return NextResponse.json(
        {
          success: false,
          error: "User ID in request does not match authenticated user",
        },
        { status: 403 }
      )
    }

    const userId = requestedUserId

    // Filter out logs with workSessionId and validate them
    const logsWithWorkSession = locationLogs.filter(log => log.workSessionId)
    const workSessionIds = Array.from(new Set(logsWithWorkSession.map(log => log.workSessionId!)))
    
    // Validate work sessions only if provided
    if (workSessionIds.length > 0) {
      console.log("[Location Logs Batch] Validating work sessions:", {
        workSessionIds,
        userId,
        companyId
      })
      
      // First check if work sessions exist at all (regardless of worker)
      const allWorkSessions = await prisma.workSession.findMany({
        where: {
          id: { in: workSessionIds },
          companyId: companyId, // Must be in same company
        },
        select: {
          id: true,
          workerId: true,
          status: true,
        },
      })
      
      console.log("[Location Logs Batch] Found work sessions:", allWorkSessions.map(s => ({
        id: s.id,
        workerId: s.workerId,
        status: s.status
      })))
      
      // Filter to only sessions that belong to the authenticated user
      const validWorkSessions = allWorkSessions.filter(s => s.workerId === userId)
      const validWorkSessionIds = new Set(validWorkSessions.map(s => s.id))
      const invalidWorkSessionIds = workSessionIds.filter(id => !validWorkSessionIds.has(id))
      
      // Check if invalid sessions exist but belong to different workers
      const invalidButExist = allWorkSessions.filter(s => 
        invalidWorkSessionIds.includes(s.id) && s.workerId !== userId
      )
      
      if (invalidWorkSessionIds.length > 0) {
        console.log("[Location Logs Batch] Invalid work sessions:", {
          invalidWorkSessionIds,
          invalidButExist: invalidButExist.map(s => ({ id: s.id, workerId: s.workerId })),
          requestedBy: userId
        })
        
        // If sessions exist but belong to different workers, provide more specific error
        if (invalidButExist.length > 0) {
          return NextResponse.json(
            {
              success: false,
              error: `Work sessions belong to different workers. Requested by: ${userId}, but sessions belong to: ${invalidButExist.map(s => s.workerId).join(", ")}`,
              details: {
                invalidSessions: invalidButExist.map(s => ({ id: s.id, workerId: s.workerId })),
                requestedBy: userId
              }
            },
            { status: 403 }
          )
        }
        
        // If sessions don't exist at all
        return NextResponse.json(
          {
            success: false,
            error: `Work sessions not found or do not belong to your company: ${invalidWorkSessionIds.join(", ")}`,
          },
          { status: 404 }
        )
      }
    }

    // Prepare location logs for batch insert with duplicate check
    const result = await prisma.$transaction(async (tx) => {
      const createdLogs = []
      const skippedLogs = []
      
      for (const log of locationLogs) {
        const timestamp = log.timestamp ? new Date(log.timestamp) : new Date()
        
        // Get the start and end of the day for duplicate checking
        const dayStart = new Date(timestamp)
        dayStart.setHours(0, 0, 0, 0)
        const dayEnd = new Date(timestamp)
        dayEnd.setHours(23, 59, 59, 999)
        
        // Check for duplicate: same userId, same day, same lat/long
        // Use a small tolerance for floating point comparison (0.0001 degrees ≈ 11 meters)
        const tolerance = 0.0001
        const existingLog = await tx.locationLog.findFirst({
          where: {
            userId,
            timestamp: {
              gte: dayStart,
              lte: dayEnd,
            },
            latitude: {
              gte: log.latitude - tolerance,
              lte: log.latitude + tolerance,
            },
            longitude: {
              gte: log.longitude - tolerance,
              lte: log.longitude + tolerance,
            },
          },
        })
        
        if (existingLog) {
          console.log("[Location Logs Batch] Skipping duplicate log:", {
            userId,
            latitude: log.latitude,
            longitude: log.longitude,
            timestamp,
            existingLogId: existingLog.id,
          })
          skippedLogs.push({
            latitude: log.latitude,
            longitude: log.longitude,
            timestamp,
            reason: "duplicate",
          })
          continue
        }
        
        // Build log data conditionally - only include workSessionId if provided
        const logData = {
          userId,
          latitude: log.latitude,
          longitude: log.longitude,
          accuracy: log.accuracy ?? null,
          altitude: log.altitude ?? null,
          speed: log.speed ?? null,
          heading: log.heading ?? null,
          timestamp,
          companyId,
          ...(log.workSessionId ? { workSessionId: log.workSessionId } : { workSessionId: null }),
        } as {
          userId: string
          workSessionId: string | null
          latitude: number
          longitude: number
          accuracy: number | null
          altitude: number | null
          speed: number | null
          heading: number | null
          timestamp: Date
          companyId: string
        }
        
        const created = await tx.locationLog.create({
          data: logData as any, // Type assertion needed until Prisma client is regenerated
          select: {
            id: true,
            timestamp: true,
            latitude: true,
            longitude: true,
          },
        })
        createdLogs.push(created)
      }
      
      return { createdLogs, skippedLogs }
    })

    return NextResponse.json({
      success: true,
      message: `Successfully saved ${result.createdLogs.length} location logs${result.skippedLogs.length > 0 ? `, skipped ${result.skippedLogs.length} duplicates` : ""}`,
      data: {
        savedCount: result.createdLogs.length,
        skippedCount: result.skippedLogs.length,
        logs: result.createdLogs.map((log) => ({
          id: log.id,
          timestamp: log.timestamp,
          latitude: Number(log.latitude),
          longitude: Number(log.longitude),
        })),
        skipped: result.skippedLogs,
      },
    })
  } catch (error) {
    console.error("Error saving batch location logs:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation error",
          details: error.errors,
        },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

