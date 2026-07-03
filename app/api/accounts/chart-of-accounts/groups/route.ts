import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const type = searchParams.get("type") // Optional filter by type

    const where: any = {
      companyId: user.companyId,
    }

    if (type) {
      where.type = type
    }

    const accountGroups = await prisma.accountGroup.findMany({
      where,
      include: {
        parent: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        children: {
          select: {
            id: true,
            name: true,
            code: true,
            type: true,
          },
        },
        accountHeads: {
          select: {
            id: true,
            name: true,
            code: true,
            isActive: true,
          },
        },
        _count: {
          select: {
            accountHeads: true,
            children: true,
          },
        },
      },
      orderBy: [
        { type: "asc" },
        { name: "asc" },
      ],
    })

    return NextResponse.json({
      success: true,
      data: accountGroups,
    })
  } catch (error) {
    console.error("Error fetching account groups:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch account groups" },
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
    const { name, code, type, parentId } = body

    // Validation
    if (!name || !type) {
      return NextResponse.json(
        { success: false, error: "Name and type are required" },
        { status: 400 }
      )
    }

    // Validate type
    const validTypes = ["assets", "liabilities", "income", "expenses", "capital"]
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { success: false, error: "Invalid account group type" },
        { status: 400 }
      )
    }

    // Check if code is unique (if provided)
    if (code) {
      const existing = await prisma.accountGroup.findFirst({
        where: {
          code,
          companyId: user.companyId,
        },
      })
      if (existing) {
        return NextResponse.json(
          { success: false, error: "Account group code already exists" },
          { status: 400 }
        )
      }
    }

    // Validate parent exists (if provided)
    if (parentId) {
      const parent = await prisma.accountGroup.findFirst({
        where: {
          id: parentId,
          companyId: user.companyId,
        },
      })
      if (!parent) {
        return NextResponse.json(
          { success: false, error: "Parent account group not found" },
          { status: 400 }
        )
      }
    }

    const accountGroup = await prisma.accountGroup.create({
      data: {
        name,
        code: code || null,
        type,
        parentId: parentId || null,
        companyId: user.companyId,
        isSystem: false,
      },
      include: {
        parent: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        children: {
          select: {
            id: true,
            name: true,
            code: true,
            type: true,
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: accountGroup,
    }, { status: 201 })
  } catch (error) {
    console.error("Error creating account group:", error)
    return NextResponse.json(
      { success: false, error: "Failed to create account group" },
      { status: 500 }
    )
  }
}

