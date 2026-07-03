import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth } from "@/lib/auth"
import { z } from "zod"
import { writeFile, mkdir } from "fs/promises"
import { join } from "path"
import { UnitSystem } from "@/lib/constants/preferences"

const onboardingSchema = z.object({
  companyName: z.string().min(1, "Company name is required"),
  address: z.string().min(1, "Address is required"),
  city: z.string().min(1, "City is required"),
  state: z.string().min(1, "State is required"),
  zipCode: z.string().min(1, "ZIP code is required"),
  phone: z.string().optional(),
  website: z.string().optional(),
  // Required preferences (no auto-detect)
  language: z.string().min(1, "Language is required"),
  currency: z.string().min(1, "Currency is required"),
  timezone: z.string().min(1, "Timezone is required"),
  dateFormat: z.string().min(1, "Date format is required"),
  unitSystem: z.nativeEnum(UnitSystem).default(UnitSystem.IMPERIAL),
})

export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const user:any = await requireAuth(request)
    if (!user || user instanceof Response) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has company
    if (!user.companyId) {
      return NextResponse.json({ success: false, error: "User company not found" }, { status: 404 })
    }

    // Check if already onboarded
    // if (user.company?.onboardingCompleted) {
    //   return NextResponse.json({ success: false, error: "Company already onboarded" }, { status: 400 })
    // }

    // Parse form data
    const formData = await request.formData()
    
  // Extract text fields
  const textData = {
      companyName: formData.get("companyName") as string,
      address: formData.get("address") as string,
      city: formData.get("city") as string,
      state: formData.get("state") as string,
      zipCode: formData.get("zipCode") as string,
      phone: formData.get("phone") as string || undefined,
      website: formData.get("website") as string || undefined,
      businessType: formData.get("businessType") as string || undefined,
      description: formData.get("description") as string || undefined,
    language: formData.get("language") as string,
    currency: formData.get("currency") as string,
    timezone: formData.get("timezone") as string,
    dateFormat: formData.get("dateFormat") as string,
    unitSystem: (formData.get("unitSystem") as string) as UnitSystem,
    }



    // Validate text data
    const validatedData = onboardingSchema.parse(textData)

    // Logo is already uploaded via separate API, get existing logo URL
    const existingCompany = await prisma.company.findUnique({
      where: { id: user.companyId },
      select: { logoUrl: true }
    })
    
    const logoUrl = existingCompany?.logoUrl || null

    // No auto-detection; use provided preferences

  // Update company with onboarding details
    const updatedCompany = await prisma.company.update({
      where: { id: user.companyId },
      data: {
        email: user.email,
        name: validatedData.companyName,
        address: validatedData.address,
        city: validatedData.city,
        state: validatedData.state,
        zipCode: validatedData.zipCode,
        phone: validatedData.phone,
        website: validatedData.website,
        logoUrl: logoUrl as any,
      onboardingCompleted: true,
      currency: validatedData.currency,
      language: validatedData.language,
      timezone: validatedData.timezone,
      dateFormat: validatedData.dateFormat,
      unitSystem: validatedData.unitSystem,
      } as any,
    })
    await prisma.user.update({
      where: { id: user.id },
      data: {
        isActive: true,
      },
    })

    return NextResponse.json({
      success: true,
      message: "Company details saved successfully",
      company: updatedCompany,
    })
  } catch (error) {
    console.error("Onboarding error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation failed",
          details: error.errors,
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
