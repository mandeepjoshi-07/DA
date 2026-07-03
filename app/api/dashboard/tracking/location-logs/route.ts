import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth'
import { prisma } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      )
    }
    
    if (!user.companyId) {
      return NextResponse.json(
        { success: false, error: 'User not associated with a company' },
        { status: 400 }
      )
    }

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get('projectId')
    const workerId = searchParams.get('workerId')
    const from = searchParams.get('from')
    const to = searchParams.get('to')
    
    // Pagination parameters
    const page = parseInt(searchParams.get('page') || '1', 10)
    const limit = parseInt(searchParams.get('limit') || '10', 10)
    const skip = (page - 1) * limit

    // Build where clause for location logs
    // Include both logs with workSessionId and logs with null workSessionId
    const whereClause: any = {
      companyId: user.companyId,
      OR: [],
    }

    // Get valid work session IDs for filtering (if projectId is provided)
    if (projectId) {
      const workSessionWhere: any = {
        companyId: user.companyId,
        projectId: projectId,
      }
      
      // If filtering by worker, only get work sessions for that worker
      if (workerId) {
        workSessionWhere.workerId = workerId
      }
      
      const workSessions = await prisma.workSession.findMany({
        where: workSessionWhere,
        select: {
          id: true,
        },
      })
      const workSessionIds = workSessions.map((ws) => ws.id)
      
      // Add logs with valid workSessionIds for this project
      if (workSessionIds.length > 0) {
        whereClause.OR.push({
          workSessionId: {
            in: workSessionIds,
          },
        })
      }
    } else {
      // If no projectId, include all logs with non-null workSessionId
      whereClause.OR.push({
        workSessionId: {
          not: null,
        },
      })
    }

    // Always include logs with null workSessionId, filtered by userId and companyId
    const nullWorkSessionFilter: any = {
      workSessionId: null,
    }

    // Add worker filter for null workSessionId logs
    if (workerId) {
      nullWorkSessionFilter.userId = workerId
    }

    whereClause.OR.push(nullWorkSessionFilter)

    // Add worker filter to the main query (applies to all OR conditions)
    if (workerId) {
      whereClause.userId = workerId
    }

    // Add date range filter
    if (from || to) {
      whereClause.timestamp = {}
      if (from) {
        whereClause.timestamp.gte = new Date(from)
      }
      if (to) {
        whereClause.timestamp.lte = new Date(to)
      }
    }

    // Get total count for pagination
    const total = await prisma.locationLog.count({
      where: whereClause,
    })

    // Get location logs with related data (paginated)
    const locationLogs = await prisma.locationLog.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        },
        workSession: {
          select: {
            id: true,
            projectId: true,
            project: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      },
      orderBy: {
        timestamp: 'desc'
      },
      skip: skip,
      take: limit
    })

    // Format the response - handle both logs with and without workSession
    const formattedLogs = locationLogs.map(log => ({
      id: log.id,
      workerId: log.userId,
      workerName: `${log.user.firstName} ${log.user.lastName}`,
      workerEmail: log.user.email,
      workSessionId: log.workSessionId,
      projectId: log.workSession?.projectId || null,
      projectName: log.workSession?.project?.name || 'No Project',
      latitude: Number(log.latitude),
      longitude: Number(log.longitude),
      accuracy: log.accuracy,
      altitude: log.altitude,
      speed: log.speed,
      heading: log.heading,
      timestamp: log.timestamp,
      createdAt: log.createdAt
    }))

    const totalPages = Math.ceil(total / limit)

    return NextResponse.json({
      success: true,
      data: formattedLogs,
      pagination: {
        total: total,
        page: page,
        limit: limit,
        totalPages: totalPages,
      },
    })
  } catch (error) {
    console.error('Error fetching location logs:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch location logs' },
      { status: 500 }
    )
  }
}


// ----------------------------Oldd----------------------------------
// import { NextRequest, NextResponse } from 'next/server'
// import { getAuthenticatedUser } from '@/lib/auth'
// import { prisma } from '@/lib/db'

// export async function GET(request: NextRequest) {
//   try {
//     const user = await getAuthenticatedUser(request)
    
//     if (!user) {
//       return NextResponse.json(
//         { success: false, error: 'Unauthorized' },
//         { status: 401 }
//       )
//     }
    
//     if (!user.companyId) {
//       return NextResponse.json(
//         { success: false, error: 'User not associated with a company' },
//         { status: 400 }
//       )
//     }

//     const { searchParams } = new URL(request.url)
//     const projectId = searchParams.get('projectId')
//     const workerId = searchParams.get('workerId')
//     const from = searchParams.get('from')
//     const to = searchParams.get('to')
    
//     // Pagination parameters
//     const page = parseInt(searchParams.get('page') || '1', 10)
//     const limit = parseInt(searchParams.get('limit') || '10', 10)
//     const skip = (page - 1) * limit

//     // Always get valid work session IDs to filter out any location logs with null workSessionId
//     // This prevents Prisma errors when there are data integrity issues
//     let workSessionIds: string[] = []
    
//     // Build work session where clause
//     const workSessionWhere: any = {
//       companyId: user.companyId,
//     }
    
//     // If filtering by worker, only get work sessions for that worker
//     if (workerId) {
//       workSessionWhere.workerId = workerId
//     }
    
//     if (projectId) {
//       // If filtering by project, get work session IDs for that project
//       workSessionWhere.projectId = projectId
//     }
    
//     const workSessions = await prisma.workSession.findMany({
//       where: workSessionWhere,
//       select: {
//         id: true,
//       },
//     })
//     workSessionIds = workSessions.map((ws) => ws.id)
    
//     // If no work sessions found, return empty array with pagination metadata
//     if (workSessionIds.length === 0) {
//       return NextResponse.json({
//         success: true,
//         data: [],
//         pagination: {
//           total: 0,
//           page: 1,
//           limit: limit,
//           totalPages: 0,
//         },
//       })
//     }

//     // Build where clause for location logs
//     const whereClause: any = {
//       companyId: user.companyId,
//       // Always filter by valid workSessionIds to avoid null values
//       workSessionId: {
//         in: workSessionIds,
//       },
//     }

//     // Add worker filter
//     if (workerId) {
//       whereClause.userId = workerId
//     }

//     // Add date range filter
//     if (from || to) {
//       whereClause.timestamp = {}
//       if (from) {
//         whereClause.timestamp.gte = new Date(from)
//       }
//       if (to) {
//         whereClause.timestamp.lte = new Date(to)
//       }
//     }

//     // Get total count for pagination
//     const total = await prisma.locationLog.count({
//       where: whereClause,
//     })

//     // Get location logs with related data (paginated)
//     const locationLogs = await prisma.locationLog.findMany({
//       where: whereClause,
//       include: {
//         user: {
//           select: {
//             id: true,
//             firstName: true,
//             lastName: true,
//             email: true
//           }
//         },
//         workSession: {
//           select: {
//             id: true,
//             projectId: true,
//             project: {
//               select: {
//                 id: true,
//                 name: true
//               }
//             }
//           }
//         }
//       },
//       orderBy: {
//         timestamp: 'desc'
//       },
//       skip: skip,
//       take: limit
//     })

//     // Format the response - filter out any logs with missing workSession (safety check)
//     const formattedLogs = locationLogs
//       .filter(log => log.workSession && log.workSession.project)
//       .map(log => ({
//         id: log.id,
//         workerId: log.userId,
//         workerName: `${log.user.firstName} ${log.user.lastName}`,
//         workerEmail: log.user.email,
//         workSessionId: log.workSessionId,
//         projectId: log.workSession!.projectId,
//         projectName: log.workSession!.project.name,
//         latitude: Number(log.latitude),
//         longitude: Number(log.longitude),
//         accuracy: log.accuracy,
//         altitude: log.altitude,
//         speed: log.speed,
//         heading: log.heading,
//         timestamp: log.timestamp,
//         createdAt: log.createdAt
//       }))

//     const totalPages = Math.ceil(total / limit)

//     return NextResponse.json({
//       success: true,
//       data: formattedLogs,
//       pagination: {
//         total: total,
//         page: page,
//         limit: limit,
//         totalPages: totalPages,
//       },
//     })
//   } catch (error) {
//     console.error('Error fetching location logs:', error)
//     return NextResponse.json(
//       { success: false, error: 'Failed to fetch location logs' },
//       { status: 500 }
//     )
//   }
// }
