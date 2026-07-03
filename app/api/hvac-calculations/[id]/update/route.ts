import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { updateHvacCalculationSchema } from "@/lib/validations/hvac-calculation";
import { HvacCalculationService } from "@/lib/services/hvac-calculation";
import { formatCalculationResults } from "@/lib/utils/number-formatting";
const hvacService = new HvacCalculationService()
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const {id} = await params;
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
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
        { success: false, error: "HVAC calculation not found" },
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
      spaceInput: updatedInput,
      spaceOutput: spaceOutput as any,
      // Note: stageId is preserved from existing calculation, no need to update it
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

    // Update task summary if this calculation is linked to a workflow task
    const stageId = (existingCalculation as any).stageId
    if (stageId) {
      try {
        // Find the linked task in the Heat Load Calculation stage
        const linkedTask = await prisma.workflowTask.findFirst({
          where: {
            stageId: stageId,
            title: { contains: "Execution" },
          },
        })

        if (linkedTask) {
          // Compute an overall summary for this project's HVAC calculations
          const allCalcs = await prisma.hvacCalculation.findMany({
            where: { projectId: updatedCalculation.projectId },
            select: { spaceOutput: true, sizeSqrft: true },
          })
          
          const spacesCount = allCalcs.length
          let totalArea = 0
          let totalSummerCooling = 0
          let totalMonsoonCooling = 0
          let totalWinterCooling = 0
          
          for (const c of allCalcs) {
            const out = c.spaceOutput as any
            const area = c.sizeSqrft || 0
            totalArea += area
            
            // Summer calculations (main)
            if (typeof out?.TR === 'number') totalSummerCooling += out.TR

            
            // Winter calculations
            if (typeof out?.winterCal?.TR === 'number') totalWinterCooling += out.winterCal.TR

            
            // Monsoon calculations
            if (typeof out?.monsoonCal?.TRmonsoon === 'number') totalMonsoonCooling += out.monsoonCal.TRmonsoon

          }
          
          const summaryPayload = {
            projectId: updatedCalculation.projectId,
            spacesCount,
            overallResults: {
              totalSpaces: spacesCount,
              calculatedSpaces: spacesCount,
              totalArea: totalArea,
              summer: {
                totalCoolingLoad: totalSummerCooling,
                avgCoolingLoad: spacesCount > 0 ? totalSummerCooling / spacesCount : 0,
                maxCoolingLoad: totalSummerCooling,
                minCoolingLoad: totalSummerCooling,
              },
              monsoon: {
                totalCoolingLoad: totalMonsoonCooling,
                avgCoolingLoad: spacesCount > 0 ? totalMonsoonCooling / spacesCount : 0,
                maxCoolingLoad: totalMonsoonCooling,
                minCoolingLoad: totalMonsoonCooling,
              },
              winter: {
                totalCoolingLoad: totalWinterCooling,
                avgCoolingLoad: spacesCount > 0 ? totalWinterCooling / spacesCount : 0,
                maxCoolingLoad: totalWinterCooling,
                minCoolingLoad: totalWinterCooling,
              },
            },
            updatedAt: new Date().toISOString(),
          }

          // Update the task with HVAC summary in dedicated field
          const updateData: any = {
            hvacSummary: summaryPayload,
            updatedAt: new Date()
          }
          
          // Clean description field if it contains [HVAC_SUMMARY] tag (migration cleanup)
          const currentDescription: string = linkedTask.description || ''
          if (currentDescription.includes('[HVAC_SUMMARY]')) {
            const cleanedDescription = currentDescription.replace(/\n\n\[HVAC_SUMMARY\][\s\S]*$/m, '').trim()
            updateData.description = cleanedDescription
          }
          
          await prisma.workflowTask.update({
            where: { id: linkedTask.id },
            data: updateData,
          })
        }
      } catch (e) {
        // ignore if any part fails - don't break the main update
        console.error("Failed to update task summary:", e)
      }
    }

    return NextResponse.json({
      success: true,
             data: {
         id: updatedCalculation.id,
         spaceName: updatedCalculation.spaceName,
         projectId: updatedCalculation.projectId,
         projectName: (updatedCalculation as any).project?.name || null,
         userId: updatedCalculation.userId,
         sizeSqrft: updatedCalculation.sizeSqrft,
         sizeCuft: updatedCalculation.sizeCuft,
         rev: updatedCalculation.rev,
         spaceInput: updatedCalculation.spaceInput,
         spaceOutput: updatedCalculation.spaceOutput,
         createdAt: updatedCalculation.createdAt,
         updatedAt: updatedCalculation.updatedAt,
       },
      message: "HVAC calculation updated successfully",
    })
  } catch (error: any) {
    console.error("Update HVAC calculation error:", error)
    
    if (error.name === "ZodError") {
      return NextResponse.json(
        { success: false, error: error.errors.map((e: any) => e.message).join(", ") },
        { status: 400 }
      )
    } 

    return NextResponse.json(
      { success: false, error: error.message || "Failed to update HVAC calculation" },
      { status: 500 }
    )
  }
}
