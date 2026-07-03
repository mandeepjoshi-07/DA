import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const limit = Number.parseInt(searchParams.get("limit") || "5")

    // Get recent projects (based on updated or created date)
    const projects = await prisma.project.findMany({
      where: {
        companyId: user.companyId,
      },
      select: {
        id: true,
        name: true,
        status: true,
        clientName: true,
        projectType: true,
        priority: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: [
        { updatedAt: "desc" },
        { createdAt: "desc" }
      ],
      take: limit,
    })

    return NextResponse.json({
      success: true,
      data: projects.map(project => ({
        id: project.id,
        name: project.name,
        url: `/projects/${project.id}`,
        status: project.status,
        clientName: project.clientName,
        projectType: project.projectType,
        priority: project.priority,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      })),
    })
  } catch (error) {
    console.error("Get recent projects error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
