import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser, requireSuperAdmin } from "@/lib/auth"
import bcrypt from "bcryptjs"

export async function GET(request: NextRequest) {
  try {
    const currentUser = await getAuthenticatedUser(request)
    if (!currentUser) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Get query parameters for filtering and pagination
    const { searchParams } = new URL(request.url)
    const filterPendingOnboarding = searchParams.get('pendingOnboarding') === 'true'
    const page = parseInt(searchParams.get('page') || '1', 10)
    const pageSize = parseInt(searchParams.get('pageSize') || '10', 10)
    const search = searchParams.get('search') || ''

    // Build base where clause (used for stats - without search filter)
    let baseWhereClause: any = {
      id: {
        not: currentUser.id,
      },
    }

    // If user is not super admin, only show users from their company
    if (currentUser.role !== 'super_admin') {
      if (!currentUser.companyId) {
        return NextResponse.json(
          { success: false, error: "You must be associated with a company to view users" },
          { status: 403 }
        )
      }
      baseWhereClause.companyId = currentUser.companyId
    }

    // Filter by pending onboarding if requested
    if (filterPendingOnboarding) {
      baseWhereClause.company = {
        onboardingCompleted: false,
      }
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
        { company: { name: { contains: search } } },
      ]
    }

    // Get total count for pagination (with search filter)
    const totalCount = await prisma.user.count({
      where: whereClause,
    })

    // Get stats counts (without search filter, but with other filters)
    // For pending onboarding, always check regardless of filterPendingOnboarding
    const pendingOnboardingWhereClause = {
      ...baseWhereClause,
      company: {
        onboardingCompleted: false,
      },
    }

    const [totalUsers, activeUsers, suspendedUsers, ownerUsers, pendingOnboardingUsers] = await Promise.all([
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
      prisma.user.count({
        where: pendingOnboardingWhereClause,
      }),
    ])

    // Calculate pagination
    const skip = (page - 1) * pageSize
    const totalPages = Math.ceil(totalCount / pageSize)

    const users = await prisma.user.findMany({
      where: whereClause,
      include: {
        company: {
          select: {
            id: true,
            name: true,
            onboardingCompleted: true, // Include onboarding status
            status: true
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      skip: skip,
      take: pageSize,
    })

    const formattedUsers = users.map((user: any) => {
      // Parse permissions from JSON if it exists, otherwise return empty array
      let permissions: string[] = []
      if (user.permissions) {
        try {
          permissions = Array.isArray(user.permissions) ? user.permissions : JSON.parse(user.permissions as string)
        } catch (e) {
          permissions = []
        }
      }

      let status = "Active"
      if (!user.emailVerified) {
        status = "Pending Verification"
      } else if (user.company && !user.company.onboardingCompleted) {
        status = "Pending Onboarding"
      } else if (user.company && user.company.status == "Suspended") {
        status = "Suspended"
      }

      return {
        id: user.id,
        name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Unknown User',
        email: user.email,
        role: user.role,
        phone: user?.phone || "",
        department: user?.department || "",
        tenant: user.company?.name || "No Company",
        tenantId: user.companyId || "",
        status: status,
        lastLogin: user.lastLogin?.toISOString().split("T")[0] || "Never",
        joinDate: user.createdAt.toISOString().split("T")[0],
        permissions: permissions,
        onboardingCompleted: user.company?.onboardingCompleted ?? false, // Add onboarding status
      }
    })

    return NextResponse.json({
      users: formattedUsers,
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
        pendingOnboardingUsers,
      },
    })
  } catch (error) {
    console.error("Error fetching users:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    // Check if user is logged in
    const currentUser = await getAuthenticatedUser(request)
    if (!currentUser) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { name, email, role, tenant, permissions, phone, department } = body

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

    // Determine company ID based on user role
    let companyId: string | null = null

    if (currentUser.role === 'super_admin' || currentUser.role === 'superAdmin' || currentUser.role === 'superadmin') {
      // Super admin can assign any company or no company
      companyId = tenant || null
    } else {
      // Non-super admin users can only create users within their own company
      if (!currentUser.companyId) {
        return NextResponse.json(
          { success: false, error: "You must be associated with a company to create users" },
          { status: 403 }
        )
      }
      companyId = currentUser.companyId
    }

    const [firstName, ...lastNameParts] = name.split(" ")
    const lastName = lastNameParts.join(" ")

    const hashedPassword = await bcrypt.hash(body.password || "password123", 12) // Default password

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
        companyId: companyId,
        phone: phone || null,
        department: department || "General",
        emailVerified: true,
        emailVerifiedAt: new Date(),
        isActive: true, // Set users as active by default
      } as any,
    })

    return NextResponse.json({ success: true, user })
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

// Default FeatureModule permissions per system role
// These match the sidebar's FeatureModule enum keys exactly
function getRolePermissions(role: string): string[] {
  const ALL = [
    "DASHBOARD","PROJECTS","ENQUIRIES","FINANCIAL","OPERATIONS",
    "MANAGEMENT","MOBILE_APP","WORKER_TRACKING","SUPPLIERS",
    "PURCHASE_ORDERS","RECEIVING","INVENTORY","MAINTENANCE",
    "ACCOUNTS","AI_ASSISTANT","HRMS",
  ]
  const permissions: Record<string, string[]> = {
    owner:      ALL,
    admin:      ALL,
    super_admin: ALL,
    manager:    ["DASHBOARD","PROJECTS","ENQUIRIES","OPERATIONS","WORKER_TRACKING","INVENTORY"],
    hr_admin:   ["DASHBOARD","HRMS","MANAGEMENT"],
    technician: ["DASHBOARD","PROJECTS","MOBILE_APP"],
    user:       ["DASHBOARD","PROJECTS"],
    worker:     [],
  }
  return permissions[role] || ["DASHBOARD","PROJECTS"]
}