import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"
import { z } from "zod"

const planSchema = z.object({
  name: z.string().min(1, "Plan name is required"),
  displayName: z.string().min(1, "Display name is required"),
  description: z.string().optional(),
  features: z.array(z.string()),
  limitations: z.array(z.string()).optional(),
  monthlyPrice: z.number().min(0, "Monthly price must be non-negative"),
  yearlyPrice: z.number().min(0, "Yearly price must be non-negative"),
  yearlyDiscount: z.number().min(0).max(100, "Yearly discount must be between 0 and 100"),
  currency: z.string().default("INR"),
  isActive: z.boolean().default(true),
  isPopular: z.boolean().default(false),
  sortOrder: z.number().default(0),
  maxUsers: z.number().nullable().optional(),
  maxProjects: z.number().nullable().optional(),
  storageLimit: z.string().nullable().optional(),
  supportLevel: z.enum(["email", "priority", "dedicated"]).default("email"),
  customFeatures: z.any().nullable().optional()
})

export async function GET(request: NextRequest) {
  try {
    // Check if user is super admin
    const user = await requireSuperAdmin(request)
    if (!user || user instanceof Response) {
      return Response.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Fetch all plans
    const plans = await prisma.subscriptionPlan.findMany({
      orderBy: [
        { sortOrder: "asc" },
        { createdAt: "asc" }
      ]
    })

    return Response.json({
      success: true,
      plans
    })
  } catch (error) {
    console.error("Error fetching plans:", error)
    return Response.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    // Check if user is super admin
    const user = await requireSuperAdmin(request)
    if (!user || user instanceof Response) {
      return Response.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    
    // Validate input
    const validatedData = planSchema.parse(body)

    // Check if plan name already exists
    const existingPlan = await prisma.subscriptionPlan.findUnique({
      where: { name: validatedData.name }
    })

    if (existingPlan) {
      return Response.json(
        { success: false, error: "Plan name already exists. Please choose a different name." },
        { status: 409 }
      )
    }

    // Create the plan
    const plan = await prisma.subscriptionPlan.create({
      data: validatedData
    })

    return Response.json({
      success: true,
      plan
    })
  } catch (error) {
    console.error("Error creating plan:", error)
    
    if (error instanceof z.ZodError) {
      return Response.json(
        { success: false, error: error.errors[0].message },
        { status: 400 }
      )
    }

    return Response.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
