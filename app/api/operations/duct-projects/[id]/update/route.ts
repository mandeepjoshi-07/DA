import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { name, description, unit, status, projectId } = body

    // Check if duct project exists and belongs to user's company
    const existingDuctProject = await prisma.ductProject.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!existingDuctProject) {
      return NextResponse.json({ 
        success: false, 
        error: "Duct project not found" 
      }, { status: 404 })
    }

    // Validate project if provided
    if (projectId) {
      const project = await prisma.project.findFirst({
        where: {
          id: projectId,
          companyId: user.companyId as any,
        },
      })

      if (!project) {
        return NextResponse.json({ 
          success: false, 
          error: "Invalid project selected" 
        }, { status: 400 })
      }
    }

    const updatedDuctProject = await prisma.ductProject.update({
      where: { id },
      data: {
        name,
        description,
        unit,
        status,
        projectId: projectId || null,
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            clientName: true,
          },
        },
        company: {
          select: {
            id: true,
            name: true,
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
        _count: {
          select: {
            ductCalculations: true,
            heatCalculations: true,
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: updatedDuctProject,
    })
  } catch (error) {
    console.error("Error updating duct project:", error)
    return NextResponse.json({ 
      success: false, 
      error: "Failed to update duct project" 
    }, { status: 500 })
  }
}
