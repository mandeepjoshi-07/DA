import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const connection = await prisma.tallyConnection.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!connection) {
      return NextResponse.json(
        { success: false, error: "Tally connection not found" },
        { status: 404 }
      )
    }

    // Remove password from response
    const { password, ...safeConnection } = connection

    return NextResponse.json({
      success: true,
      data: safeConnection,
    })
  } catch (error) {
    console.error("Error fetching Tally connection:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch Tally connection" },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { action, ...updateData } = body

    // Handle delete action
    if (action === "delete") {
      const connection = await prisma.tallyConnection.findFirst({
        where: {
          id,
          companyId: user.companyId,
        },
        include: {
          _count: {
            select: {
              syncs: true,
            },
          },
        },
      })

      if (!connection) {
        return NextResponse.json(
          { success: false, error: "Tally connection not found" },
          { status: 404 }
        )
      }

      // Check for related records that prevent deletion
      if (connection._count.syncs > 0) {
        return NextResponse.json(
          {
            success: false,
            error: `Cannot delete Tally connection because it is associated with ${connection._count.syncs} sync record${connection._count.syncs === 1 ? '' : 's'}. Please remove these associations first.`,
          },
          { status: 400 }
        )
      }

      try {
        await prisma.tallyConnection.delete({
          where: { id },
        })

        return NextResponse.json({
          success: true,
          message: "Tally connection deleted successfully",
        })
      } catch (deleteError: any) {
        // Handle Prisma foreign key constraint errors
        if (deleteError?.code === 'P2003') {
          return NextResponse.json(
            { 
              success: false, 
              error: "Cannot delete Tally connection because it is still referenced by other records. Please remove all associations first." 
            },
            { status: 400 }
          )
        }
        throw deleteError // Re-throw if it's a different error
      }
    }

    // Handle test connection action
    if (action === "test") {
      const connection = await prisma.tallyConnection.findFirst({
        where: {
          id,
          companyId: user.companyId,
        },
      })

      if (!connection) {
        return NextResponse.json(
          { success: false, error: "Tally connection not found" },
          { status: 404 }
        )
      }

      // Test connection based on type
      const { testTallyConnection } = await import("@/lib/tally/tally-connection-tester")
      const testResult = await testTallyConnection(connection as any)

      if (testResult.success) {
        await prisma.tallyConnection.update({
          where: { id },
          data: { lastConnectedAt: new Date() },
        })
      }

      return NextResponse.json({
        success: testResult.success,
        message: testResult.message,
      })
    }

    // Handle update action (default)
    if (action && action !== "update") {
      return NextResponse.json(
        { success: false, error: "Invalid action. Use 'update', 'delete', or 'test'" },
        { status: 400 }
      )
    }

    const connection = await prisma.tallyConnection.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!connection) {
      return NextResponse.json(
        { success: false, error: "Tally connection not found" },
        { status: 404 }
      )
    }

    // Prepare update data
    const data: any = {}
    if (updateData.connectionName !== undefined) data.connectionName = updateData.connectionName
    if (updateData.host !== undefined) data.host = updateData.host || null
    if (updateData.port !== undefined) data.port = updateData.port || null
    if (updateData.database !== undefined) data.database = updateData.database || null
    if (updateData.username !== undefined) data.username = updateData.username || null
    if (updateData.password !== undefined) data.password = updateData.password || null // Should be encrypted
    if (updateData.filePath !== undefined) data.filePath = updateData.filePath || null
    if (updateData.config !== undefined) data.config = updateData.config || null
    if (updateData.isActive !== undefined) data.isActive = updateData.isActive

    const updated = await prisma.tallyConnection.update({
      where: { id },
      data,
    })

    // Remove password from response
    const { password, ...safeConnection } = updated

    return NextResponse.json({
      success: true,
      data: safeConnection,
    })
  } catch (error: any) {
    console.error("Error updating/deleting Tally connection:", error)
    
    // Handle Prisma foreign key constraint errors
    if (error?.code === 'P2003') {
      return NextResponse.json(
        { 
          success: false, 
          error: "Cannot delete Tally connection because it is still referenced by other records. Please remove all associations first." 
        },
        { status: 400 }
      )
    }
    
    // Handle Prisma unique constraint errors
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { 
          success: false, 
          error: "A Tally connection with this name already exists. Please use a different name." 
        },
        { status: 400 }
      )
    }
    
    // Handle Prisma record not found errors
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { 
          success: false, 
          error: "Tally connection not found or has already been deleted." 
        },
        { status: 404 }
      )
    }
    
    // Default error response
    return NextResponse.json(
      { success: false, error: "Failed to process Tally connection request" },
      { status: 500 }
    )
  }
}

