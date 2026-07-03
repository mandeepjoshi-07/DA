import { prisma } from "@/lib/db"
import { NextResponse, type NextRequest } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const ductProject = await prisma.ductProject.findFirst({
      where: {
        projectId: id,
        companyId: user.companyId,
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
    if (!ductProject) {
      // create a new duct project
      if (id) {
        const project = await prisma.project.findFirst({
          where: {
            id: id,
            companyId: user.companyId as any,
          },
        })

        if (!project) {
          return NextResponse.json({
            success: false,
            error: "Invalid project selected"
          }, { status: 400 })
        }


        const ductProject = await prisma.ductProject.create({
          data: {
            name: project.name,
            description: project.description || "",
            unit: "Imperial",
            status: "active",
            projectId: project.id,
            companyId: user.companyId,
            createdById: user.id,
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

          },
        })


        return NextResponse.json({
          success: true,
          data: ductProject,
        })
      } else {
        return NextResponse.json({
          success: false,
          error: "Invalid project selected"
        }, { status: 400 })
      }
    } else {
      return NextResponse.json({
        success: true,
        data: ductProject,
      })
    }
  } catch (error) {
    console.error("Error fetching duct project:", error)
    return NextResponse.json({
      success: false,
      error: "Failed to fetch duct project"
    }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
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

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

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

    // Delete duct project (cascade will handle related records)
    await prisma.ductProject.delete({
      where: { id },
    })

    return NextResponse.json({
      success: true,
      message: "Duct project deleted successfully",
    })
  } catch (error) {
    console.error("Error deleting duct project:", error)
    return NextResponse.json({
      success: false,
      error: "Failed to delete duct project"
    }, { status: 500 })
  }
}
// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
