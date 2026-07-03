import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import {
  createHvacCalculationSchema,
  getHvacCalculationsQuerySchema,
  type HvacCalculationApiResponse,
  type HvacCalculationListApiResponse,
} from "@/lib/validations/hvac-calculation"
import { HvacCalculationService } from "@/lib/services/hvac-calculation"

const hvacService = new HvacCalculationService()

/**
 * POST /api/hvac-calculations
 * Create a new HVAC heat load calculation
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" } as HvacCalculationApiResponse,
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const saved = searchParams.get("saved") === "true"
    const taskId = searchParams.get("taskId") || undefined

    const body = await request.json()
    const validatedData = createHvacCalculationSchema.parse(body)

    // Ensure projectName exists; if not provided, try to fetch from DB
    let resolvedProjectName: string | undefined = validatedData.projectName
    if (!resolvedProjectName && validatedData.projectId) {
      try {
        const proj = await (prisma as any).project.findUnique({
          where: { id: validatedData.projectId },
          select: { name: true },
        })
        resolvedProjectName = proj?.name || undefined
      } catch {
        resolvedProjectName = undefined
      }
    }

    // Calculate cubic feet with guards
    const sizeSqrftNum = Number(validatedData.sizeSqrft ?? 0)
    const heightNum = Number(validatedData.height ?? 0)
    const sizeCuft = sizeSqrftNum * heightNum

    // Perform HVAC calculations
    const calculationResults = await hvacService.calculateAll({
      ...validatedData,
      sizeSqrft: sizeSqrftNum,
      height: heightNum,
    } as any)

    // Determine stage linkage (Heat Load Calculation stage)
    let stageId: string | null = null
    if (validatedData.projectId) {
      try {
        const stage = await (prisma as any).workflowStage.findFirst({
          where: {
            projectId: validatedData.projectId,
            OR: [
              { name: { equals: "Heat Load Calculation" } },
              { title: { equals: "Heat Load Calculation" } },
              { order: 2 },
            ],
          },
          select: { id: true },
        })
        stageId = stage?.id || null
      } catch (e) {
        stageId = null
      }
    }

    const hvacData: any = {
      spaceName: validatedData.spaceName,
      stageId: stageId,
      companyId: user.companyId!,
      userId: user.id,
      sizeSqrft: validatedData.sizeSqrft,
      sizeCuft,
      rev: validatedData.rev,
      spaceInput: {
        projectName: resolvedProjectName,
        spaceName: validatedData.spaceName,
        space_name: validatedData.spaceName,
        size_sqrft: validatedData.sizeSqrft,
        size_cuft: sizeCuft,
        height: validatedData.height,
        rev: validatedData.rev,
        nGlass: validatedData.nGlass,
        neGlass: validatedData.neGlass,
        eGlass: validatedData.eGlass,
        seGlass: validatedData.seGlass,
        sGlass: validatedData.sGlass,
        swGlass: validatedData.swGlass,
        wGlass: validatedData.wGlass,
        nwGlass: validatedData.nwGlass,
        skyLight: validatedData.skyLight,
        nTransGainWallGlass: validatedData.nTransGainWallGlass,
        neTransGainWallGlass: validatedData.neTransGainWallGlass,
        eTransGainWallGlass: validatedData.eTransGainWallGlass,
        seTransGainWallGlass: validatedData.seTransGainWallGlass,
        sTransGainWallGlass: validatedData.sTransGainWallGlass,
        swTransGainWallGlass: validatedData.swTransGainWallGlass,
        wTransGainWallGlass: validatedData.wTransGainWallGlass,
        nwTransGainWallGlass: validatedData.nwTransGainWallGlass,
        roofSun: validatedData.roofSun,
        roofShaded: validatedData.roofShaded,
        partition: validatedData.partition,
        occupancy: validatedData.occupancy,
        lighting: validatedData.lighting,
        eqLoad: validatedData.eqLoad,
        freshAir: validatedData.freshAir,
        AirChange: validatedData.AirChange,
        outside: validatedData.outside,
        outsideWb: validatedData.outsideWb,
        outsideRh: validatedData.outsideRh,
        outsideDp: validatedData.outsideDp,
        outsideGr: validatedData.outsideGr,
        room: validatedData.room,
        roomWb: validatedData.roomWb,
        roomRh: validatedData.roomRh,
        roomDp: validatedData.roomDp,
        roomGr: validatedData.roomGr,
        outsideWinterDb: validatedData.outsideWinterDb,
        outsideWinterWb: validatedData.outsideWinterWb,
        outsideWinterRh: validatedData.outsideWinterRh,
        outsideWinterDp: validatedData.outsideWinterDp,
        outsideWinterGr: validatedData.outsideWinterGr,
        roomWinterDb: validatedData.roomWinterDb,
        roomWinterWb: validatedData.roomWinterWb,
        roomWinterRh: validatedData.roomWinterRh,
        roomWinterDp: validatedData.roomWinterDp,
        roomWinterGr: validatedData.roomWinterGr,
        outsideMonsoonDb: validatedData.outsideMonsoonDb,
        outsideMonsoonWb: validatedData.outsideMonsoonWb,
        outsideMonsoonRh: validatedData.outsideMonsoonRh,
        outsideMonsoonDp: validatedData.outsideMonsoonDp,
        outsideMonsoonGr: validatedData.outsideMonsoonGr,
        roomMonsoonDb: validatedData.roomMonsoonDb,
        roomMonsoonWb: validatedData.roomMonsoonWb,
        roomMonsoonRh: validatedData.roomMonsoonRh,
        roomMonsoonDp: validatedData.roomMonsoonDp,
        roomMonsoonGr: validatedData.roomMonsoonGr,
        indicated: 55,
        selected: 54,
      },
      spaceOutput: calculationResults,
    }

    // Handle project relation properly
    if (validatedData.projectId) {
      hvacData.project = {
        connect: { id: validatedData.projectId }
      };
    }

    if (saved) {
      // Save to database
      const savedCalculation = await (prisma as any).hvacCalculation.create({
        data: {
          ...hvacData,
          spaceInput: JSON.stringify(hvacData.spaceInput), // Convert object to JSON string
          spaceOutput: JSON.stringify(hvacData.spaceOutput), // Convert object to JSON string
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
          stage: {
            select: { id: true, title: true, name: true },
          },
        },
      })

      // Optionally mark a workflow task complete and persist summary when a calculation is saved
      if (taskId) {
        try {
          // Mark task as completed
          await (prisma as any).workflowTask.update({
            where: { id: taskId },
            data: { status: "completed" },
          })

          // Compute an overall summary for this project's HVAC calculations
          if (validatedData.projectId) {
            const allCalcs = await (prisma as any).hvacCalculation.findMany({
              where: { projectId: validatedData.projectId },
              select: { spaceOutput: true, sizeSqrft: true },
            })
            const spacesCount = allCalcs.length
            let totalArea = 0
            let totalSummerCooling = 0
            let totalMonsoonCooling = 0
            let totalWinterCooling = 0
            
            for (const c of allCalcs) {
              const out = typeof c.spaceOutput === 'string'
                ? (() => { try { return JSON.parse(c.spaceOutput) } catch { return {} } })()
                : (c.spaceOutput || {})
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
              projectId: validatedData.projectId,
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
            const task = await (prisma as any).workflowTask.findFirst({ where: { id: taskId } })
            if (task) {
              const updateData: any = {
                hvacSummary: summaryPayload,
                updatedAt: new Date()
              }
              
              // Clean description field if it contains [HVAC_SUMMARY] tag (migration cleanup)
              const currentDescription: string = task.description || ''
              if (currentDescription.includes('[HVAC_SUMMARY]')) {
                const cleanedDescription = currentDescription.replace(/\n\n\[HVAC_SUMMARY\][\s\S]*$/m, '').trim()
                updateData.description = cleanedDescription
              }
              
              await (prisma as any).workflowTask.update({
                where: { id: taskId },
                data: updateData,
              })
            }
          }
        } catch (e) {
          // ignore if any part fails
        }
      }

      return NextResponse.json({
        success: true,
        data: {
          id: savedCalculation.id,
          spaceName: savedCalculation.spaceName,
          projectId: savedCalculation.projectId,
          projectName: savedCalculation.project?.name || null,
          userId: savedCalculation.userId,
          sizeSqrft: savedCalculation.sizeSqrft,
          sizeCuft: savedCalculation.sizeCuft,
          rev: savedCalculation.rev,
          spaceInput: savedCalculation.spaceInput ? JSON.parse(savedCalculation.spaceInput) : {},
          spaceOutput: savedCalculation.spaceOutput ? JSON.parse(savedCalculation.spaceOutput) : {},
          createdAt: savedCalculation.createdAt,
          updatedAt: savedCalculation.updatedAt,
          stageId: savedCalculation.stageId,
        },
        message: "HVAC calculation completed and saved successfully",
      } as HvacCalculationApiResponse)
    } else {
      // Return calculation without saving
      return NextResponse.json({
        success: true,
        data: {
          id: "temp-" + Date.now(),
          spaceName: hvacData.spaceName,
          projectId: hvacData.projectId,
          projectName: undefined,
          userId: hvacData.userId,
          sizeSqrft: hvacData.sizeSqrft,
          sizeCuft: hvacData.sizeCuft,
          rev: hvacData.rev,
          spaceInput: hvacData.spaceInput,
          spaceOutput: hvacData.spaceOutput,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        message: "HVAC calculation completed successfully",
      })
    }
  } catch (error) {
    console.error("HVAC calculation error:", error)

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
 * GET /api/hvac-calculations
 * Get all HVAC calculations with pagination and filtering
 */
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" } as HvacCalculationListApiResponse,
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const query: any = {
      projectId: searchParams.get("projectId"),
      page: parseInt(searchParams.get("page") || "1"),
      limit: parseInt(searchParams.get("limit") || "20"),
      search: searchParams.get("search"),
    }

    // Ensure page and limit are valid numbers
    if (isNaN(query.page) || query.page < 1) query.page = 1
    if (isNaN(query.limit) || query.limit < 1) query.limit = 20

    const skip = (query.page - 1) * query.limit

    // Build where clause
    const where: any = {

    }

    if (query.projectId) {
      where.projectId = query.projectId
    }

    if (query.search) {
      where.spaceName = {
        contains: query.search,
        mode: "insensitive",
      }
    }

    // Get calculations with pagination
    const [calculations, totalCount] = await Promise.all([
      (prisma as any).hvacCalculation.findMany({
        where,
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
        orderBy: { createdAt: "desc" },
        skip,
        take: query.limit,
      }),
      (prisma as any).hvacCalculation.count({ where }),
    ])

    const totalPages = Math.ceil(totalCount / query.limit)

    return NextResponse.json({
      success: true,
      data: {
        calculations: calculations.map((calc: any) => ({
          id: calc.id,
          spaceName: calc.spaceName,
          projectId: calc.projectId,
          projectName: calc.project?.name || null,
          userId: calc.userId,
          sizeSqrft: calc.sizeSqrft,
          sizeCuft: calc.sizeCuft,
          rev: calc.rev,
          spaceInput: calc.spaceInput ? JSON.parse(calc.spaceInput) : {},
          spaceOutput: calc.spaceOutput ? JSON.parse(calc.spaceOutput) : {},
          createdAt: calc.createdAt,
          updatedAt: calc.updatedAt,
        })),
        pagination: {
          page: query.page,
          limit: query.limit,
          totalCount,
          totalPages,
          hasNext: query.page < totalPages,
          hasPrev: query.page > 1,
        },
      },
      message: "HVAC calculations retrieved successfully",
    } as HvacCalculationListApiResponse)
  } catch (error) {
    console.error("Get HVAC calculations error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" } as HvacCalculationListApiResponse,
      { status: 500 }
    )
  }
}
