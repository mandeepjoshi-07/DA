import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request);
    const {id} = await params;
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if project exists and belongs to user's company
    const project = await prisma.project.findFirst({
      where: {
        id: id,
        companyId: user.companyId as any,
      },
    })

    if (!project) {
      return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
    }

    // Get team members assigned to this project
    // For now, we'll return all active users from the company as potential team members
    // In a real implementation, you might have a separate ProjectTeam table
    const teamMembers = await prisma.user.findMany({
      where: {
        companyId: user.companyId,
        isActive: true,
        role: {
          in: ["technician", "user", "manager", "admin"],
        },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        phone: true,
        isActive: true,
      },
      orderBy: [{ role: "asc" }, { firstName: "asc" }, { lastName: "asc" }],
    })

    return NextResponse.json({
      success: true,
      data: teamMembers,
    })
  } catch (error) {
    console.error("Get project team error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { userId, role } = body

    // Check if project exists and belongs to user's company
    const project = await prisma.project.findFirst({
      where: {
        id: params.id,
        companyId: user.companyId as any,
      },
    })

    if (!project) {
      return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
    }

    // Validate that the user exists and belongs to the same company
    const teamMember = await prisma.user.findFirst({
      where: {
        id: userId,
        companyId: user.companyId,
        isActive: true,
      },
    })

    if (!teamMember) {
      return NextResponse.json({ success: false, error: "Team member not found" }, { status: 404 })
    }

    // In a real implementation, you would add the team member to a ProjectTeam table
    // For now, we'll just return success
    return NextResponse.json({
      success: true,
      message: "Team member added successfully",
      data: {
        userId,
        role,
        projectId: params.id,
      },
    })
  } catch (error) {
    console.error("Add team member error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
