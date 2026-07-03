import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/
const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/
const cinRegex = /^[A-Z|L|U]{1}[0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/

const statutoryDetailsSchema = z.object({
  panNumber: z
    .string()
    .regex(panRegex, "Invalid PAN format (e.g., ABCDE1234F)")
    .optional()
    .nullable(),
  cinNumber: z
    .string()
    .regex(cinRegex, "Invalid CIN format")
    .optional()
    .nullable(),
  gstin: z
    .string()
    .regex(gstinRegex, "Invalid GSTIN format (15 characters, e.g., 27ABCDE1234F1Z5)")
    .optional()
    .nullable(),
  gstRegistrationDate: z.string().optional().nullable(),
  gstStatus: z.enum(["active", "suspended", "cancelled"]).optional().nullable(),
  gstJurisdiction: z.string().optional().nullable(),
  gstBusinessType: z.enum(["regular", "composition", "unregistered"]).optional().nullable(),
  gstTaxLiability: z.enum(["cgst_sgst", "igst"]).optional().nullable(),
  additionalGstDetails: z.any().optional().nullable(),
})

// GET - Get company statutory details
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const details = await prisma.companyStatutoryDetails.findUnique({
      where: {
        companyId: user.companyId,
      },
    })

    return NextResponse.json({
      success: true,
      data: details,
    })
  } catch (error: any) {
    console.error("Error fetching statutory details:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch statutory details" },
      { status: 500 }
    )
  }
}

// POST - Create or update company statutory details
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = statutoryDetailsSchema.parse(body)

    // Convert date string to DateTime if provided
    const dataToSave: any = {
      ...validatedData,
      companyId: user.companyId,
    }

    if (validatedData.gstRegistrationDate) {
      dataToSave.gstRegistrationDate = new Date(validatedData.gstRegistrationDate)
    }

    // Convert null strings to null
    Object.keys(dataToSave).forEach((key) => {
      if (dataToSave[key] === "" || dataToSave[key] === "null") {
        dataToSave[key] = null
      }
    })

    // Check if details already exist
    const existing = await prisma.companyStatutoryDetails.findUnique({
      where: {
        companyId: user.companyId,
      },
    })

    let details
    if (existing) {
      // Update existing
      details = await prisma.companyStatutoryDetails.update({
        where: {
          companyId: user.companyId,
        },
        data: dataToSave,
      })
    } else {
      // Create new
      details = await prisma.companyStatutoryDetails.create({
        data: dataToSave,
      })
    }

    return NextResponse.json({
      success: true,
      data: details,
      message: "Statutory details saved successfully",
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation error", errors: error.errors },
        { status: 400 }
      )
    }

    console.error("Error saving statutory details:", error)
    return NextResponse.json(
      { error: error.message || "Failed to save statutory details" },
      { status: 500 }
    )
  }
}

