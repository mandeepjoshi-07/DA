import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const taskId = searchParams.get("taskId") || undefined

    const body = await request.json()
    const { id, productName, unit, ductData } = body

    if (!id) {
      return NextResponse.json({
        success: false,
        error: "Project ID is required"
      }, { status: 400 })
    }

    if (!productName) {
      return NextResponse.json({
        success: false,
        error: "Product name is required"
      }, { status: 400 })
    }

    // Verify the duct project exists and belongs to the user's company
    const ductProject = await prisma.ductProject.findFirst({
      where: {
        projectId: id,
        companyId: user.companyId,
      },
    })

    if (!ductProject) {
      return NextResponse.json({
        success: false,
        error: "Duct project not found"
      }, { status: 404 })
    }

    // Find Ductwork Planning stage for linkage
    let stageId: string | null = null
    try {
      const stage = await prisma.workflowStage.findFirst({
        where: {
          projectId: ductProject.projectId || undefined,
          OR: [
            { name: { equals: "Ductwork Planning" } },
            { title: { equals: "Ductwork Planning" } },
            { order: 5 },
          ],
        },
        select: { id: true },
      })
      stageId = stage?.id || null
    } catch (e) {
      stageId = null
    }

    // Check if calculation already exists
    const existingCalculation = await prisma.ductCalculation.findFirst({
      where: {
        projectId: ductProject.id,
      },
    })

    let calculation

    if (existingCalculation) {
      // Update existing calculation
      calculation = await prisma.ductCalculation.update({
        where: { id: existingCalculation.id },
        data: {
          unit,
          ductData,
          productName,
          stageId: stageId || existingCalculation.stageId,
        },
        include: {
          ductProject: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      })
    } else {
      // Create new calculation
      calculation = await prisma.ductCalculation.create({
        data: {
          projectId: ductProject.id,
          unit,
          ductData,
          productName,
          stageId: stageId || undefined,
        },
        include: {
          ductProject: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      })
    }

    
    return NextResponse.json({
      success: true,
      data: calculation,
      statusCode: existingCalculation ? 200 : 201,
    }, { status: existingCalculation ? 200 : 201 })
  } catch (error) {
    console.error("Error creating/updating calculation:", error)
    return NextResponse.json({
      success: false,
      error: "Failed to save calculation"
    }, { status: 500 })
  }
}
