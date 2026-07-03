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
    const accountGroupId = searchParams.get("accountGroupId")
    const accountType = searchParams.get("accountType") // "debit" or "credit"
    const isActive = searchParams.get("isActive") // "true" or "false"
    const search = searchParams.get("search") || ""

    const where: any = {
      companyId: user.companyId,
    }

    if (accountGroupId) {
      where.accountGroupId = accountGroupId
    }

    if (accountType) {
      where.accountType = accountType
    }

    if (isActive !== null) {
      where.isActive = isActive === "true"
    }

    if (search) {
      // MySQL is case-insensitive by default with utf8mb4_unicode_ci collation
      where.OR = [
        { name: { contains: search } },
        { code: { contains: search } },
      ]
    }

    const accountHeads = await prisma.accountHead.findMany({
      where,
      include: {
        accountGroup: {
          select: {
            id: true,
            name: true,
            code: true,
            type: true,
          },
        },
        ledger: {
          select: {
            id: true,
            openingBalance: true,
            openingBalanceType: true,
            isActive: true,
          },
        },
        _count: {
          select: {
            voucherEntries: true,
          },
        },
      },
      orderBy: [
        { accountGroup: { name: "asc" } },
        { name: "asc" },
      ],
    })

    return NextResponse.json({
      success: true,
      data: accountHeads,
    })
  } catch (error) {
    console.error("Error fetching account heads:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch account heads" },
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
    const {
      name,
      code,
      accountGroupId,
      accountType,
      openingBalance,
      openingBalanceType,
      notes,
    } = body

    // Validation
    if (!name || !accountGroupId || !accountType) {
      return NextResponse.json(
        { success: false, error: "Name, account group, and account type are required" },
        { status: 400 }
      )
    }

    // Validate account type
    const validAccountTypes = ["debit", "credit"]
    if (!validAccountTypes.includes(accountType)) {
      return NextResponse.json(
        { success: false, error: "Invalid account type. Must be 'debit' or 'credit'" },
        { status: 400 }
      )
    }

    // Validate account group exists
    const accountGroup = await prisma.accountGroup.findFirst({
      where: {
        id: accountGroupId,
        companyId: user.companyId,
      },
    })

    if (!accountGroup) {
      return NextResponse.json(
        { success: false, error: "Account group not found" },
        { status: 400 }
      )
    }

    // Check if code is unique (if provided)
    if (code) {
      const existing = await prisma.accountHead.findFirst({
        where: {
          code,
          companyId: user.companyId,
        },
      })
      if (existing) {
        return NextResponse.json(
          { success: false, error: "Account head code already exists" },
          { status: 400 }
        )
      }
    }

    // Validate opening balance type
    const validBalanceTypes = ["debit", "credit"]
    const balanceType = openingBalanceType || "debit"
    if (openingBalanceType && !validBalanceTypes.includes(openingBalanceType)) {
      return NextResponse.json(
        { success: false, error: "Invalid opening balance type" },
        { status: 400 }
      )
    }

    const accountHead = await prisma.accountHead.create({
      data: {
        name,
        code: code || null,
        accountGroupId,
        companyId: user.companyId,
        accountType,
        openingBalance: openingBalance ? parseFloat(openingBalance) : 0,
        openingBalanceType: balanceType,
        notes: notes || null,
        isSystem: false,
        isActive: true,
      },
      include: {
        accountGroup: {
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
      data: accountHead,
    }, { status: 201 })
  } catch (error) {
    console.error("Error creating account head:", error)
    return NextResponse.json(
      { success: false, error: "Failed to create account head" },
      { status: 500 }
    )
  }
}

