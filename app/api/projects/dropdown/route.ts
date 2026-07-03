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
    const search = searchParams.get("search")
    const limit = Number.parseInt(searchParams.get("limit") || "50")

    // Build where clause
    const where: any = {
      companyId: user.companyId,
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { clientName: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ]
    }

    // Get projects for dropdown
    const projects = await prisma.project.findMany({
      where,
      select: {
        id: true,
        name: true,
        clientName: true,
        status: true,
        projectType: true,
      },
      orderBy: { name: "asc" },
      take: limit,
    })

    return NextResponse.json({
      success: true,
      data: projects.map(project => ({
        id: project.id,
        name: project.name,
        label: `${project.name} - ${project.clientName}`,
        clientName: project.clientName,
        status: project.status,
        projectType: project.projectType,
      })),
    })
  } catch (error) {
    console.error("Get projects dropdown error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
