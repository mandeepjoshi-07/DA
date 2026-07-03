import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import {
  updateHvacCalculationSchema,
  type HvacCalculationApiResponse,
} from "@/lib/validations/hvac-calculation"
import { HvacCalculationService } from "@/lib/services/hvac-calculation"
import { formatCalculationResults } from "@/lib/utils/number-formatting"

const hvacService = new HvacCalculationService()

/**
 * GET /api/hvac-calculations/[id]
 * Get a specific HVAC calculation by ID
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const {id} = await params;
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" } as HvacCalculationApiResponse,
        { status: 401 }
      )
    }

    const calculation = await prisma.hvacCalculation.findFirst({
      where: {
        id: id,
      },
      include: {
        project: {
          select: {
            name: true,
          },
        },
        user: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    if (!calculation) {
      return NextResponse.json(
        { success: false, error: "HVAC calculation not found" } as HvacCalculationApiResponse,
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: {
        id: calculation.id,
        spaceName: calculation.spaceName,
        projectId: calculation.projectId,
        projectName: calculation.project?.name || null,
        userId: calculation.userId,
        sizeSqrft: calculation.sizeSqrft,
        sizeCuft: calculation.sizeCuft,
        rev: calculation.rev,
        spaceInput: calculation.spaceInput ? JSON.parse(calculation.spaceInput) : {},
        spaceOutput: calculation.spaceOutput ? JSON.parse(calculation.spaceOutput) : {},
        createdAt: calculation.createdAt,
        updatedAt: calculation.updatedAt,
      },
      message: "HVAC calculation retrieved successfully",
    } as HvacCalculationApiResponse)
  } catch (error) {
    console.error("Get HVAC calculation error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" } as HvacCalculationApiResponse,
      { status: 500 }
    )
  }
}

/**
 * PUT /api/hvac-calculations/[id]
 * Update an existing HVAC calculation
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const {id} = await params;
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" } as HvacCalculationApiResponse,
        { status: 401 }
      )
    }

    const body = await request.json()
    const validatedData = updateHvacCalculationSchema.parse(body)

    // Check if calculation exists and belongs to user's company
    const existingCalculation = await prisma.hvacCalculation.findFirst({
      where: {
        id:id,
        companyId: user.companyId as any,
      },
    })

    if (!existingCalculation) {
      return NextResponse.json(
        { success: false, error: "HVAC calculation not found" } as HvacCalculationApiResponse,
        { status: 404 }
      )
    }

    // Merge existing data with updates
    const updatedInput = {
      ...existingCalculation.spaceInput as any,
      ...validatedData,
    }

    // Recalculate if any input parameters changed
    let spaceOutput = existingCalculation.spaceOutput
    const inputChanged = JSON.stringify(updatedInput) !== JSON.stringify(existingCalculation.spaceInput)

    if (inputChanged) {
      const sizeCuft = (validatedData.sizeSqrft || existingCalculation.sizeSqrft) * 
                      (updatedInput.height || (existingCalculation.spaceInput as any).height)
      
      // Calculate all conditions (summer, winter, monsoon)
      const results = hvacService.calculateAll({
        ...updatedInput,
        size_sqrft: validatedData.sizeSqrft || existingCalculation.sizeSqrft,
        size_cuft: sizeCuft,
      })
      
      // Format results into space_output structure
      const formattedResults = formatCalculationResults(results);
      
      spaceOutput = JSON.stringify({
        solarGainResult: formattedResults.summer.solarGainResult,
        solarTransGainWallresult: formattedResults.summer.solarTransGainWallresult,
        internalHeatGainResult: formattedResults.summer.internalHeatGainResult,
        transGainExceptWallResult: formattedResults.summer.transGainExceptWallResult,
        outsideAirResult: formattedResults.summer.outsideAirResult,
        mainCalculationResult: formattedResults.summer,
        winterCal: formattedResults.winter,
        monsoonCal: formattedResults.monsoon,
      })
    }

    // Prepare update data
    const updateData: any = {
      spaceName: validatedData.spaceName || existingCalculation.spaceName,
      sizeSqrft: validatedData.sizeSqrft || existingCalculation.sizeSqrft,
      sizeCuft: (validatedData.sizeSqrft || existingCalculation.sizeSqrft) * 
               (updatedInput.height || (existingCalculation.spaceInput as any).height),
      rev: validatedData.rev !== undefined ? validatedData.rev : existingCalculation.rev,
      spaceInput: JSON.stringify(updatedInput), // Convert object to JSON string
      spaceOutput: JSON.stringify(spaceOutput), // Convert object to JSON string
    };

    // Handle project relation properly
    if (validatedData.projectId !== undefined) {
      if (validatedData.projectId) {
        updateData.project = {
          connect: { id: validatedData.projectId }
        };
      } else {
        updateData.project = {
          disconnect: true
        };
      }
    }

    // Update the calculation
    const updatedCalculation = await prisma.hvacCalculation.update({
      where: { id: params.id },
      data: updateData,
      include: {
        project: {
          select: {
            name: true,
          },
        },
        user: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: {
        id: updatedCalculation.id,
        spaceName: updatedCalculation.spaceName,
        projectId: updatedCalculation.projectId,
        projectName: updatedCalculation.project?.name || null,
        userId: updatedCalculation.userId,
        sizeSqrft: updatedCalculation.sizeSqrft,
        sizeCuft: updatedCalculation.sizeCuft,
        rev: updatedCalculation.rev,
        spaceInput: updatedCalculation.spaceInput ? JSON.parse(updatedCalculation.spaceInput) : {},
        spaceOutput: updatedCalculation.spaceOutput ? JSON.parse(updatedCalculation.spaceOutput) : {},
        createdAt: updatedCalculation.createdAt,
        updatedAt: updatedCalculation.updatedAt,
      },
      message: "HVAC calculation updated successfully",
    } as HvacCalculationApiResponse)
  } catch (error) {
    console.error("Update HVAC calculation error:", error)

    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { success: false, error: "Invalid input data" } as HvacCalculationApiResponse,
        { status: 400 }
      )
    }

    return NextResponse.json(
      { success: false, error: "Internal server error" } as HvacCalculationApiResponse,
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/hvac-calculations/[id]
 * Delete an HVAC calculation
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    const {id} = await params;
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" } as HvacCalculationApiResponse,
        { status: 401 }
      )
    }

    // Check if calculation exists and belongs to user's company
    const existingCalculation = await prisma.hvacCalculation.findFirst({
      where: {
        id: id,
        companyId: user.companyId as any,
      },
    })

    if (!existingCalculation) {
      return NextResponse.json(
        { success: false, error: "HVAC calculation not found" } as HvacCalculationApiResponse,
        { status: 404 }
      )
    }

    // Delete the calculation
    await prisma.hvacCalculation.delete({
      where: { id: params.id },
    })

    return NextResponse.json({
      success: true,
      message: "HVAC calculation deleted successfully",
    } as HvacCalculationApiResponse)
  } catch (error) {
    console.error("Delete HVAC calculation error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" } as HvacCalculationApiResponse,
      { status: 500 }
    )
  }
}

// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
