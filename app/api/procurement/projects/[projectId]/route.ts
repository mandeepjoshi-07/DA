import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { projectId } = await params

    // Verify project belongs to company
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        companyId: user.companyId,
      },
    })

    if (!project) {
      return NextResponse.json(
        { success: false, error: "Project not found" },
        { status: 404 }
      )
    }

    // Get procurements for this project
    const procurements = await prisma.procurement.findMany({
      where: {
        projectId,
        companyId: user.companyId,
      },
      include: {
        stage: {
          select: {
            id: true,
            name: true,
            title: true,
          },
        },
        items: {
          include: {
            inventory: {
              select: {
                id: true,
                name: true,
                category: true,
                quantity: true,
                unit: true,
              },
            },
          } as any,
          orderBy: {
            createdAt: "asc",
          },
        },
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    return NextResponse.json({
      success: true,
      data: procurements,
    })
  } catch (error) {
    console.error("Error fetching project procurements:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch project procurements" },
      { status: 500 }
    )
  }
}

