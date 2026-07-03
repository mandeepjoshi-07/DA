import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const createStatutoryMasterSchema = z.object({
  masterType: z.enum(["gst_registration", "gst_classification"]),
  name: z.string().min(1, "Name is required"),
  code: z.string().optional(),
  description: z.string().optional(),
  config: z.any().optional(),
})

const updateStatutoryMasterSchema = createStatutoryMasterSchema.partial().extend({
  isActive: z.boolean().optional(),
})

// GET - List all statutory masters
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const masterType = searchParams.get("masterType")
    const isActive = searchParams.get("isActive")

    const where: any = {
      companyId: user.companyId,
    }

    if (masterType) {
      where.masterType = masterType
    }

    if (isActive !== null) {
      where.isActive = isActive === "true"
    }

    const masters = await prisma.statutoryMaster.findMany({
      where,
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({
      success: true,
      data: masters,
    })
  } catch (error: any) {
    console.error("Error fetching statutory masters:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch statutory masters" },
      { status: 500 }
    )
  }
}

// POST - Create new statutory master
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = createStatutoryMasterSchema.parse(body)

    const master = await prisma.statutoryMaster.create({
      data: {
        ...validatedData,
        companyId: user.companyId,
      },
    })

    return NextResponse.json({
      success: true,
      data: master,
      message: "Statutory master created successfully",
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation error", errors: error.errors },
        { status: 400 }
      )
    }

    console.error("Error creating statutory master:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create statutory master" },
      { status: 500 }
    )
  }
}

