import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const spaceCalculationSchema = z.object({
  projectName: z.string().min(1, "Project name is required"),
  spaceName: z.string().min(1, "Space name is required"),
  size: z.number().positive("Size must be positive"),
  rev: z.string().optional(),
  conditions: z.object({
    summer: z.object({
      outside: z.object({
        db: z.number(),
        wb: z.number(),
        rh: z.number(),
        dp: z.number(),
        grLb: z.number(),
      }),
      room: z.object({
        db: z.number(),
        wb: z.number(),
        rh: z.number(),
        dp: z.number(),
        grLb: z.number(),
      }),
    }),
    winter: z.object({
      outside: z.object({
        db: z.number(),
        wb: z.number(),
        rh: z.number(),
        dp: z.number(),
        grLb: z.number(),
      }),
      room: z.object({
        db: z.number(),
        wb: z.number(),
        rh: z.number(),
        dp: z.number(),
        grLb: z.number(),
      }),
    }),
    monsoon: z.object({
      outside: z.object({
        db: z.number(),
        wb: z.number(),
        rh: z.number(),
        dp: z.number(),
        grLb: z.number(),
      }),
      room: z.object({
        db: z.number(),
        wb: z.number(),
        rh: z.number(),
        dp: z.number(),
        grLb: z.number(),
      }),
    }),
  }),
  internalHeat: z.object({
    sensibleHeat: z.number(),
    latentHeat: z.number(),
  }),
  adp: z.object({
    indicated: z.number(),
    selected: z.number(),
  }),
  otherDetails: z.object({
    occupancy: z.number(),
    lighting: z.number(),
    freshAir: z.number(),
    airChangePerHour: z.number(),
  }),
  solarGainGlass: z.record(z.number()).optional(),
  solarTransGainWallsRoof: z.record(z.number()).optional(),
  transGainExceptWallsRoof: z.record(z.number()).optional(),
})

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = spaceCalculationSchema.parse(body)

    // Perform space calculations
    const calculations = performSpaceCalculations(validatedData)

    // Save to database
    const spaceCalculation = await prisma.spaceCalculation.create({
      data: {
        companyId: user.companyId!,
        projectName: validatedData.projectName,
        spaceName: validatedData.spaceName,
        size: validatedData.size,
        rev: validatedData.rev,
        conditions: validatedData.conditions as any,
        internalHeat: validatedData.internalHeat as any,
        adp: validatedData.adp as any,
        otherDetails: validatedData.otherDetails as any,
        solarGainGlass: validatedData.solarGainGlass as any,
        solarTransGainWallsRoof: validatedData.solarTransGainWallsRoof as any,
        transGainExceptWallsRoof: validatedData.transGainExceptWallsRoof as any,
        calculations: calculations as any,
        createdBy: user.id,
      },
    })

    return NextResponse.json({
      success: true,
      data: spaceCalculation,
      message: "Space calculation completed successfully",
    })
  } catch (error) {
    console.error("Space calculation error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors[0].message }, { status: 400 })
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = Number.parseInt(searchParams.get("page") || "1")
    const limit = Number.parseInt(searchParams.get("limit") || "10")

    const skip = (page - 1) * limit

    const [calculations, totalCount] = await Promise.all([
      prisma.spaceCalculation.findMany({
        where: { companyId: user.companyId },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.spaceCalculation.count({ where: { companyId: user.companyId } }),
    ])

    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      success: true,
      data: {
        calculations,
        pagination: {
          page,
          limit,
          totalCount,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      },
    })
  } catch (error) {
    console.error("Get space calculations error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

function performSpaceCalculations(data: any) {
  // Simplified space calculation logic
  const { conditions, internalHeat, otherDetails } = data

  // Calculate cooling load for each season
  const summerLoad = calculateSeasonalLoad(conditions.summer, internalHeat, otherDetails)
  const winterLoad = calculateSeasonalLoad(conditions.winter, internalHeat, otherDetails)
  const monsoonLoad = calculateSeasonalLoad(conditions.monsoon, internalHeat, otherDetails)

  return {
    summer: summerLoad,
    winter: winterLoad,
    monsoon: monsoonLoad,
    totalLoad: Math.max(summerLoad.totalLoad, winterLoad.totalLoad, monsoonLoad.totalLoad),
  }
}

function calculateSeasonalLoad(condition: any, internalHeat: any, otherDetails: any) {
  const sensibleLoad = internalHeat.sensibleHeat + otherDetails.occupancy * 250 + otherDetails.lighting * 3.412
  const latentLoad = internalHeat.latentHeat + otherDetails.occupancy * 200
  const totalLoad = sensibleLoad + latentLoad
  const tonnage = totalLoad / 12000

  return {
    sensibleLoad: Math.round(sensibleLoad),
    latentLoad: Math.round(latentLoad),
    totalLoad: Math.round(totalLoad),
    tonnage: Math.round(tonnage * 100) / 100,
  }
}
