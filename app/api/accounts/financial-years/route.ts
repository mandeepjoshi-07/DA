import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const financialYears = await prisma.financialYear.findMany({
      where: {
        companyId: user.companyId,
      },
      orderBy: {
        startDate: "desc",
      },
    })

    return NextResponse.json({
      success: true,
      data: financialYears,
    })
  } catch (error) {
    console.error("Error fetching financial years:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch financial years" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { name, startDate, endDate, isActive } = body

    // Validation
    if (!name || !startDate || !endDate) {
      return NextResponse.json(
        { success: false, error: "Name, start date, and end date are required" },
        { status: 400 }
      )
    }

    const start = new Date(startDate)
    const end = new Date(endDate)

    if (start >= end) {
      return NextResponse.json(
        { success: false, error: "Start date must be before end date" },
        { status: 400 }
      )
    }

    // Check if name is unique for company
    const existing = await prisma.financialYear.findFirst({
      where: {
        name,
        companyId: user.companyId,
      },
    })

    if (existing) {
      return NextResponse.json(
        { success: false, error: "Financial year with this name already exists" },
        { status: 400 }
      )
    }

    // If setting as active, deactivate other active years
    if (isActive) {
      await prisma.financialYear.updateMany({
        where: {
          companyId: user.companyId,
          isActive: true,
        },
        data: {
          isActive: false,
        },
      })
    }

    const financialYear = await prisma.financialYear.create({
      data: {
        name,
        startDate: start,
        endDate: end,
        companyId: user.companyId,
        isActive: isActive || false,
        isLocked: false,
      },
    })

    return NextResponse.json({
      success: true,
      data: financialYear,
    }, { status: 201 })
  } catch (error) {
    console.error("Error creating financial year:", error)
    return NextResponse.json(
      { success: false, error: "Failed to create financial year" },
      { status: 500 }
    )
  }
}

