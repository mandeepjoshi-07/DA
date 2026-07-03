import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

// Space creation schema (simplified version for space creation without calculations)
const createSpaceSchema = z.object({
  spaceName: z.string()
    .min(3, "Space name must be at least 3 characters")
    .max(55, "Space name must not exceed 55 characters")
    .trim(),
  projectId: z.string()
    .min(1, "Project ID is required"),
  sizeSqrft: z.number().optional().default(0),
  height: z.number().positive("Height must be positive").optional().default(10),
  projectName: z.string().optional(),
  rev: z.string().optional(),

  // Basic parameters with defaults
  nGlass: z.number().min(0).optional().default(0),
  neGlass: z.number().min(0).optional().default(0),
  eGlass: z.number().min(0).optional().default(0),
  seGlass: z.number().min(0).optional().default(0),
  sGlass: z.number().min(0).optional().default(0),
  swGlass: z.number().min(0).optional().default(0),
  wGlass: z.number().min(0).optional().default(0),
  nwGlass: z.number().min(0).optional().default(0),
  skyLight: z.number().min(0).optional().default(0),

  nTransGainWallGlass: z.number().min(0).optional().default(0),
  neTransGainWallGlass: z.number().min(0).optional().default(0),
  eTransGainWallGlass: z.number().min(0).optional().default(0),
  seTransGainWallGlass: z.number().min(0).optional().default(0),
  sTransGainWallGlass: z.number().min(0).optional().default(0),
  swTransGainWallGlass: z.number().min(0).optional().default(0),
  wTransGainWallGlass: z.number().min(0).optional().default(0),
  nwTransGainWallGlass: z.number().min(0).optional().default(0),

  roofSun: z.number().min(0).optional().default(0),
  roofShaded: z.number().min(0).optional().default(0),
  partition: z.number().min(0).optional().default(0),

  occupancy: z.number().int().min(0).optional().default(0),
  lighting: z.number().min(0).optional().default(0),
  eqLoad: z.number().min(0).optional().default(0),
  freshAir: z.number().min(0).optional().default(7.5),
  AirChange: z.number().min(0).optional().default(1),

  // Environmental conditions with defaults
  outside: z.number().optional().default(95),
  room: z.number().optional().default(75),
  outsideWb: z.number().optional().default(75),
  outsideRh: z.number().min(0).max(100).optional().default(55),
  outsideDp: z.number().optional().default(70),
  outsideGr: z.number().optional().default(74),
  roomWb: z.number().optional().default(65),
  roomRh: z.number().min(0).max(100).optional().default(55),
  roomDp: z.number().optional().default(60),
  roomGr: z.number().optional().default(66),

  // Winter conditions
  outsideWinterDb: z.number().optional().default(32),
  outsideWinterWb: z.number().optional().default(30),
  outsideWinterRh: z.number().min(0).max(100).optional().default(70),
  outsideWinterDp: z.number().optional().default(25),
  outsideWinterGr: z.number().optional().default(30),
  roomWinterDb: z.number().optional().default(70),
  roomWinterWb: z.number().optional().default(60),
  roomWinterRh: z.number().min(0).max(100).optional().default(50),
  roomWinterDp: z.number().optional().default(50),
  roomWinterGr: z.number().optional().default(55),

  // Monsoon conditions
  outsideMonsoonDb: z.number().optional().default(85),
  outsideMonsoonWb: z.number().optional().default(80),
  outsideMonsoonRh: z.number().min(0).max(100).optional().default(85),
  outsideMonsoonDp: z.number().optional().default(75),
  outsideMonsoonGr: z.number().optional().default(120),
  roomMonsoonDb: z.number().optional().default(75),
  roomMonsoonWb: z.number().optional().default(65),
  roomMonsoonRh: z.number().min(0).max(100).optional().default(55),
  roomMonsoonDp: z.number().optional().default(60),
  roomMonsoonGr: z.number().optional().default(66),
})

/**
 * POST /api/hvac-calculations/spaces
 * Create a new HVAC space without calculations (similar to original createSpace)
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      )
    }

    const body = await request.json()
    const validatedData = createSpaceSchema.parse(body) as any

    // Verify project exists and user has access to it
    const project = await prisma.project.findFirst({
      where: {
        id: validatedData.projectId,
        companyId: user.companyId!,
      },
      select: {
        id: true,
        name: true,
      },
    })

    if (!project) {
      return NextResponse.json(
        { success: false, error: "Project not found or access denied" },
        { status: 404 }
      )
    }

    // Check if space name already exists in this project
    const existingSpace = await prisma.hvacCalculation.findFirst({
      where: {
        projectId: validatedData.projectId,
        spaceName: validatedData.spaceName,
      },
    })


    console.log(existingSpace, "----existingSpace")
    if (existingSpace) {
      return NextResponse.json(
        { success: false, error: "A space with this name already exists in the selected project" },
        { status: 400 }
      )
    }

    // Calculate cubic feet if not provided
    const sizeCuft = validatedData.sizeCuft || (validatedData.sizeSqrft * validatedData.height)

    // Prepare space input data - use provided data or build from scratch
    let spaceInput: any
    let spaceOutput: any

    // Check if spaceInput and spaceOutput were provided (for copying)
    if (validatedData.spaceInput) {
      spaceInput = validatedData.spaceInput
    } else {
      spaceInput = {
        projectName: validatedData.projectName,
        spaceName: validatedData.spaceName,
        sizeSqrft: validatedData.sizeSqrft,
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
        selected: 54
      }
    }


    // Handle spaceOutput - use provided data or empty object
    if (body.spaceOutput) {
      spaceOutput = body.spaceOutput
    } else {
      spaceOutput = {}
    }

    // Create space with or without calculations depending on provided data
    const savedSpace = await prisma.hvacCalculation.create({
      data: {
        spaceName: validatedData.spaceName,
        projectId: validatedData.projectId,
        companyId: user.companyId!,
        userId: user.id,
        sizeSqrft: validatedData.sizeSqrft,
        sizeCuft,
        rev: validatedData.rev,
        spaceInput: validatedData?.spaceInput ? JSON.stringify(body?.spaceInput || validatedData?.spaceInput || spaceInput) : JSON.stringify(spaceInput), // Convert object to JSON string
        spaceOutput: validatedData?.spaceOutput ? JSON.stringify(body?.spaceOutput || validatedData?.spaceOutput || spaceOutput) : JSON.stringify(spaceOutput), // Use provided or empty object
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

    return NextResponse.json({
      success: true,
      data: {
        id: savedSpace.id,
        spaceName: savedSpace.spaceName,
        projectId: savedSpace.projectId,
        projectName: savedSpace.project?.name || null,
        userId: savedSpace.userId,
        sizeSqrft: savedSpace.sizeSqrft,
        sizeCuft: savedSpace.sizeCuft,
        rev: savedSpace.rev,
        spaceInput: savedSpace.spaceInput ? JSON.parse(savedSpace.spaceInput) : {},
        spaceOutput: savedSpace.spaceOutput ? JSON.parse(savedSpace.spaceOutput) : {},
        createdAt: savedSpace.createdAt,
        updatedAt: savedSpace.updatedAt,
      },
      message: "HVAC space created successfully",
    })
  } catch (error) {
    console.error("Create HVAC space error:", error)

    // Handle Zod validation errors
    if (error instanceof z.ZodError) {
      const firstError = error.errors[0]
      return NextResponse.json(
        {
          success: false,
          error: firstError?.message || "Invalid input data",
          field: firstError?.path?.join('.') || null
        },
        { status: 400 }
      )
    }

    // Handle Prisma errors
    if (error instanceof Error) {
      if (error.message.includes('Unique constraint failed')) {
        return NextResponse.json(
          { success: false, error: "Space name already exists in this project" },
          { status: 400 }
        )
      }

      if (error.message.includes('Foreign key constraint failed')) {
        return NextResponse.json(
          { success: false, error: "Invalid project ID" },
          { status: 400 }
        )
      }
    }

    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
