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

    const financialYear = await prisma.financialYear.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!financialYear) {
      return NextResponse.json(
        { success: false, error: "Financial year not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: financialYear,
    })
  } catch (error) {
    console.error("Error fetching financial year:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch financial year" },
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
    const { action, name, startDate, endDate, isActive, isLocked } = body

    const financialYear = await prisma.financialYear.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!financialYear) {
      return NextResponse.json(
        { success: false, error: "Financial year not found" },
        { status: 404 }
      )
    }

    // Handle activate action
    if (action === "activate") {
      // Deactivate other active years
      await prisma.financialYear.updateMany({
        where: {
          companyId: user.companyId,
          isActive: true,
          id: { not: id },
        },
        data: {
          isActive: false,
        },
      })

      const updated = await prisma.financialYear.update({
        where: { id },
        data: { isActive: true },
      })

      return NextResponse.json({
        success: true,
        data: updated,
      })
    }

    // Handle lock action
    if (action === "lock") {
      if (financialYear.isLocked) {
        return NextResponse.json(
          { success: false, error: "Financial year is already locked" },
          { status: 400 }
        )
      }

      const updated = await prisma.financialYear.update({
        where: { id },
        data: { isLocked: true },
      })

      return NextResponse.json({
        success: true,
        data: updated,
      })
    }

    // Handle update action
    if (action === "update" || !action) {
      // Cannot update locked year
      if (financialYear.isLocked) {
        return NextResponse.json(
          { success: false, error: "Cannot update locked financial year" },
          { status: 400 }
        )
      }

      const updateData: any = {}

      if (name !== undefined && name !== financialYear.name) {
        // Check if new name is unique
        const nameExists = await prisma.financialYear.findFirst({
          where: {
            name,
            companyId: user.companyId,
            id: { not: id },
          },
        })

        if (nameExists) {
          return NextResponse.json(
            { success: false, error: "Financial year with this name already exists" },
            { status: 400 }
          )
        }

        updateData.name = name
      }

      if (startDate !== undefined) updateData.startDate = new Date(startDate)
      if (endDate !== undefined) updateData.endDate = new Date(endDate)

      // Validate dates if both are provided
      if (updateData.startDate && updateData.endDate) {
        if (updateData.startDate >= updateData.endDate) {
          return NextResponse.json(
            { success: false, error: "Start date must be before end date" },
            { status: 400 }
          )
        }
      }

      if (isActive !== undefined) {
        if (isActive) {
          // Deactivate other active years
          await prisma.financialYear.updateMany({
            where: {
              companyId: user.companyId,
              isActive: true,
              id: { not: id },
            },
            data: {
              isActive: false,
            },
          })
        }
        updateData.isActive = isActive
      }

      const updated = await prisma.financialYear.update({
        where: { id },
        data: updateData,
      })

      return NextResponse.json({
        success: true,
        data: updated,
      })
    }

    return NextResponse.json(
      { success: false, error: "Invalid action" },
      { status: 400 }
    )
  } catch (error) {
    console.error("Error updating financial year:", error)
    return NextResponse.json(
      { success: false, error: "Failed to update financial year" },
      { status: 500 }
    )
  }
}

