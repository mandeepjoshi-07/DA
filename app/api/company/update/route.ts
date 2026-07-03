import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth } from "@/lib/auth"
import { z } from "zod"

const companyUpdateSchema = z.object({
  name: z.string().min(1, "Company name is required"),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zipCode: z.string().optional(),
  website: z.string().refine((val) => {
    // Allow empty string (optional field)
    if (!val || val === "") return true
    
    // Allow full URLs with protocol (https://www.domain.com)
    if (z.string().url().safeParse(val).success) return true
    
    // Allow URLs without protocol (www.domain.com)
    const domainPattern = /^www\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/
    if (domainPattern.test(val)) return true
    
    return false
  }, "Please enter a valid website URL (e.g., https://www.domain.com or www.domain.com)"),
  logoUrl: z.string().optional(),
  timezone: z.string().optional(),
  dateFormat: z.string().optional(),
  currency: z.string().optional(),
  language: z.string().optional(),
  hvacGlassFactor: z.number().optional(),
  hvacWallFactor: z.number().optional(),
  hvacRoofFactor: z.number().optional(),
  hvacPartitionFactor: z.number().optional(),
  hvacGlassPartitionFactor: z.number().optional(),
  hvacAdpSelected: z.number().optional(),
  hvacAdpIndicated: z.number().optional(),
})

export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const user = await requireAuth(request)
    if (!user || user instanceof Response) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has company
    if (!user.companyId) {
      return NextResponse.json({ success: false, error: "User company not found" }, { status: 404 })
    }

    // Parse request body
    const body = await request.json()
    const validatedData = companyUpdateSchema.parse(body)

    // Check if email is being changed and if it's already taken
    if (validatedData.email && validatedData.email !== user.email) {
      const existingCompany = await prisma.company.findFirst({
        where: {
          email: validatedData.email,
          id: { not: user.companyId }
        }
      })

      if (existingCompany) {
        return NextResponse.json(
          { success: false, error: "Email address is already in use" },
          { status: 400 }
        )
      }
    }

    // Prepare update data
    const updateData: any = {
      name: validatedData.name,
      email: validatedData.email,
      phone: validatedData.phone,
      website: validatedData.website,
      logoUrl: validatedData.logoUrl,
    }

    // Handle address fields separately
    if (validatedData.address !== undefined) updateData.address = validatedData.address
    if (validatedData.city !== undefined) updateData.city = validatedData.city
    if (validatedData.state !== undefined) updateData.state = validatedData.state
    if (validatedData.zipCode !== undefined) updateData.zipCode = validatedData.zipCode

    // Add preference fields if provided
    if (validatedData.timezone) updateData.timezone = validatedData.timezone
    if (validatedData.dateFormat) updateData.dateFormat = validatedData.dateFormat
    if (validatedData.currency) updateData.currency = validatedData.currency
    if (validatedData.language) updateData.language = validatedData.language

    // HVAC factor defaults — collected separately so they can be written via
    // raw SQL after the typed update. The generated Prisma client may not
    // include these columns yet (until `npm run db:generate` is re-run), so
    // passing them through `prisma.company.update` would throw with
    // "Unknown argument hvacGlassFactor". Raw SQL bypasses that.
    const hvacUpdates: Array<[string, number]> = []
    if (validatedData.hvacGlassFactor !== undefined) hvacUpdates.push(["hvacGlassFactor", validatedData.hvacGlassFactor])
    if (validatedData.hvacWallFactor !== undefined) hvacUpdates.push(["hvacWallFactor", validatedData.hvacWallFactor])
    if (validatedData.hvacRoofFactor !== undefined) hvacUpdates.push(["hvacRoofFactor", validatedData.hvacRoofFactor])
    if (validatedData.hvacPartitionFactor !== undefined) hvacUpdates.push(["hvacPartitionFactor", validatedData.hvacPartitionFactor])
    if (validatedData.hvacGlassPartitionFactor !== undefined) hvacUpdates.push(["hvacGlassPartitionFactor", validatedData.hvacGlassPartitionFactor])
    if (validatedData.hvacAdpSelected !== undefined) hvacUpdates.push(["hvacAdpSelected", validatedData.hvacAdpSelected])
    if (validatedData.hvacAdpIndicated !== undefined) hvacUpdates.push(["hvacAdpIndicated", validatedData.hvacAdpIndicated])

    // Update company (typed)
    const updatedCompany = await prisma.company.update({
      where: { id: user.companyId },
      data: updateData,
    })

    // Write HVAC factors via raw SQL.
    if (hvacUpdates.length > 0) {
      const setClauses = hvacUpdates.map(([col]) => `\`${col}\` = ?`).join(", ")
      const values = hvacUpdates.map(([, v]) => v)
      await prisma.$executeRawUnsafe(
        `UPDATE \`companies\` SET ${setClauses}, \`updatedAt\` = NOW(3) WHERE \`id\` = ?`,
        ...values,
        user.companyId
      )
    }

    return NextResponse.json({
      success: true,
      message: "Company details updated successfully",
      company: updatedCompany,
    })
  } catch (error) {
    console.error("Company update error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation failed",
          details: error.issues,
        },
        { status: 400 }
      )
    }

    const message = (error as any)?.message || "Internal server error"
    return NextResponse.json(
      {
        success: false,
        error:
          process.env.NODE_ENV === "production"
            ? "Internal server error"
            : message,
      },
      { status: 500 }
    )
  }
}
