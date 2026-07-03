import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import bcrypt from "bcryptjs"
import { getDefaultPermissions } from "@/lib/constants/role-permissions"

export async function GET(request: NextRequest) {
  try {
    const currentUser = await getAuthenticatedUser(request)
    if (!currentUser) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Admin users can only see users from their own company
    if (!currentUser.companyId) {
      return NextResponse.json(
        { success: false, error: "You must be associated with a company to view users" },
        { status: 403 }
      )
    }

    // Get query parameters for filtering and pagination
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1', 10)
    const pageSize = parseInt(searchParams.get('pageSize') || '10', 10)
    const search = searchParams.get('search') || ''
    const role = searchParams.get('role') || ''
    const status = searchParams.get('status') || ''

    // Build base where clause (used for stats - without search filter)
    let baseWhereClause: any = {
      companyId: currentUser.companyId,
      id: {
        not: currentUser.id, // Exclude current user
      },
    }

    // Filter by role if provided
    if (role && role !== 'all') {
      baseWhereClause.role = role
    }

    // Filter by status if provided
    if (status === 'active') {
      baseWhereClause.isActive = true
    } else if (status === 'inactive') {
      baseWhereClause.isActive = false
    }

    // Build where clause for query (includes search filter)
    let whereClause = { ...baseWhereClause }

    // Add search filter if provided
    // MySQL is case-insensitive by default with utf8mb4_unicode_ci collation
    if (search) {
      whereClause.OR = [
        { firstName: { contains: search } },
        { lastName: { contains: search } },
        { email: { contains: search } },
      ]
    }

    // Get total count for pagination (with search filter)
    const totalCount = await prisma.user.count({
      where: whereClause,
    })

    // Fetch company's userLimit set by super admin
    const companyData = await prisma.company.findUnique({
      where: { id: currentUser.companyId },
      select: { userLimit: true },
    })

    // Get stats counts (without search filter, but with role filter)
    // allUsersCount includes the current logged-in user (for userLimit badge accuracy)
    const [totalUsers, activeUsers, suspendedUsers, ownerUsers, allUsersCount] = await Promise.all([
      prisma.user.count({ where: baseWhereClause }),
      prisma.user.count({
        where: { ...baseWhereClause, isActive: true }
      }),
      prisma.user.count({
        where: { ...baseWhereClause, isActive: false }
      }),
      prisma.user.count({
        where: { ...baseWhereClause, role: 'owner' }
      }),
      prisma.user.count({ where: { companyId: currentUser.companyId } }),
    ])

    // Calculate pagination
    const skip = (page - 1) * pageSize
    const totalPages = Math.ceil(totalCount / pageSize)

    // Fetch all custom roles for this company to get default permissions.
    // Wrapped because the hrms_roles table / defaultPermissions column may be
    // missing on older databases — we don't want a missing custom-role lookup
    // to break the entire users list. We fall back to role defaults below.
    let hrmsRoles: any[] = []
    try {
      hrmsRoles = await (prisma as any).hrmsRole.findMany({
        where: { companyId: currentUser.companyId }
      })
    } catch (e) {
      console.error("hrmsRole.findMany failed; falling back to role defaults:", e)
    }

    const users = await prisma.user.findMany({
      where: whereClause,
      include: {
        company: {
          select: {
            id: true,
            name: true,
            onboardingCompleted: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      skip: skip,
      take: pageSize,
    })

    const formattedUsers = users.map((user:any) => {
      // Parse permissions from JSON if it exists, otherwise return role defaults
      let permissions: string[] = []
      if (user.permissions) {
        try {
          permissions = Array.isArray(user.permissions) ? user.permissions : JSON.parse(user.permissions as string)
        } catch (e) {
          permissions = []
        }
      }

      // Fallback if empty
      if (permissions.length === 0) {
        const companyDefaults = hrmsRoles.find(r => r.slug === user.role)?.defaultPermissions;
        if (companyDefaults) {
          permissions = Array.isArray(companyDefaults) ? companyDefaults : JSON.parse(companyDefaults as string);
        } else {
          permissions = getDefaultPermissions(user.role)
        }
      }
      
      return {
        id: user.id,
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Unknown User',
        email: user.email,
        role: user.role,
        phone: user?.phone || "",
        department: user?.department || "",
        status: user.isActive ? "Active" : "Suspended",
        lastLogin: user.lastLogin?.toISOString().split("T")[0] || "Never",
        joinDate: user.createdAt.toISOString().split("T")[0],
        permissions: permissions,
        onboardingCompleted: user.company?.onboardingCompleted ?? false,
      }
    })

    return NextResponse.json({
      success: true,
      data: formattedUsers,
      pagination: {
        page,
        pageSize,
        totalCount,
        totalPages,
      },
      stats: {
        totalUsers,
        activeUsers,
        suspendedUsers,
        ownerUsers,
        allUsersCount,
        userLimit: companyData?.userLimit ?? null,
      },
    })
  } catch (error) {
    console.error("Error fetching users:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    // Check if user is logged in
    const currentUser = await getAuthenticatedUser(request)
    if (!currentUser) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Admin users can only create users in their own company
    if (!currentUser.companyId) {
      return NextResponse.json(
        { success: false, error: "You must be associated with a company to create users" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { name, email, role, permissions, phone, department, password } = body

    // Enforce per-tenant user limit set by super admin
    const company = await prisma.company.findUnique({
      where: { id: currentUser.companyId },
      select: { userLimit: true },
    })
    if (company?.userLimit != null) {
      const currentUserCount = await prisma.user.count({
        where: { companyId: currentUser.companyId },
      })
      if (currentUserCount >= company.userLimit) {
        return NextResponse.json(
          { success: false, error: `User limit reached. Your plan allows a maximum of ${company.userLimit} users. Please contact support to increase your limit.` },
          { status: 403 }
        )
      }
    }

    // Check if user with email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    })

    if (existingUser) {
      return NextResponse.json(
        { success: false, error: "A user with this email already exists" },
        { status: 409 }
      )
    }

    // Prevent admin users from creating super_admin users
    if (currentUser.role !== 'super_admin' && role === 'super_admin') {
      return NextResponse.json(
        { success: false, error: "You cannot create super admin users" },
        { status: 403 }
      )
    }

    const [firstName, ...lastNameParts] = name.split(" ")
    const lastName = lastNameParts.join(" ")

    const hashedPassword = await bcrypt.hash(password || "password123", 12) // Default password

    // Save permissions for all roles (including worker if custom permissions are set)
    const permissionsData: any = (permissions && Array.isArray(permissions) && permissions.length > 0)
      ? permissions
      : null

    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase(),
        firstName,
        lastName: lastName || "",
        password: hashedPassword,
        role,
        permissions: permissionsData,
        companyId: currentUser.companyId, // Always use current user's company
        phone: phone || null,
        department: department || "General",
        emailVerified: true,
        emailVerifiedAt: new Date(),
        isActive: true, // Set users as active by default
      } as any,
    })

    return NextResponse.json({ success: true, data: user })
  } catch (error) {
    console.error("Error creating user:", error)
    
    // Handle Prisma unique constraint errors
    if ((error as any).code === 'P2002') {
      return NextResponse.json(
        { success: false, error: "A user with this email already exists" },
        { status: 409 }
      )
    }
    
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

