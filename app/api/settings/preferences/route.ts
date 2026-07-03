import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"
import { UnitSystem } from "@/lib/constants/preferences"

const preferencesSchema = z.object({
  timezone: z.string().optional(),
  dateFormat: z.string().optional(),
  currency: z.string().optional(),
  language: z.string().optional(),
  unitSystem: z.nativeEnum(UnitSystem).optional(),
})

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    if (!user.companyId) {
      return NextResponse.json(
        { success: false, error: "User company not found" },
        { status: 404 }
      )
    }

    // Get company preferences
    const company = await prisma.company.findUnique({
      where: { id: user.companyId },
      select: {
        timezone: true,
        dateFormat: true,
        currency: true,
        language: true,
        unitSystem: true,
      }
    })

    const preferences = {
      timezone: company?.timezone || 'Asia/Kolkata',
      dateFormat: company?.dateFormat || 'DD/MM/YYYY',
      currency: company?.currency || 'INR',
      language: company?.language || 'en',
      unitSystem: (company?.unitSystem as UnitSystem) || UnitSystem.SI,
    }

    return NextResponse.json({
      success: true,
      data: preferences
    })
  } catch (error) {
    console.error("Get preferences error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    if (!user.companyId) {
      return NextResponse.json(
        { success: false, error: "User company not found" },
        { status: 404 }
      )
    }

    const body = await request.json()
    const validatedData = preferencesSchema.parse(body)

    // Update company preferences
    const updatedCompany = await prisma.company.update({
      where: { id: user.companyId },
      data: {
        timezone: validatedData.timezone,
        dateFormat: validatedData.dateFormat,
        currency: validatedData.currency,
        language: validatedData.language,
        unitSystem: validatedData.unitSystem,
      },
      select: {
        timezone: true,
        dateFormat: true,
        currency: true,
        language: true,
        unitSystem: true,
      }
    })

    return NextResponse.json({
      success: true,
      data: updatedCompany,
      message: "Preferences updated successfully"
    })
  } catch (error) {
    console.error("Update preferences error:", error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: error.errors[0].message,
        },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
