import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"
import { z } from "zod"

const planSchema = z.object({
  name: z.string().min(1, "Plan name is required"),
  displayName: z.string().min(1, "Display name is required"),
  description: z.string().nullable().optional(),
  features: z.array(z.string()),
  limitations: z.array(z.string()).nullable().optional(),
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

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Check if user is super admin
    const user = await requireSuperAdmin(request)
    if (!user || user instanceof Response) {
      return Response.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = params

    // Fetch the plan
    const plan = await prisma.subscriptionPlan.findUnique({
      where: { id }
    })

    if (!plan) {
      return Response.json(
        { success: false, error: "Plan not found" },
        { status: 404 }
      )
    }

    return Response.json({
      success: true,
      plan
    })
  } catch (error) {
    console.error("Error fetching plan:", error)
    return Response.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Check if user is super admin
    const user = await requireSuperAdmin(request)
    if (!user || user instanceof Response) {
      return Response.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = params
    const body = await request.json()
    
    // Validate input
    const validatedData = planSchema.parse(body)

    // Check if plan exists
    const existingPlan = await prisma.subscriptionPlan.findUnique({
      where: { id }
    })

    if (!existingPlan) {
      return Response.json(
        { success: false, error: "Plan not found" },
        { status: 404 }
      )
    }

    // Check if plan name is being changed and conflicts with another plan
    if (validatedData.name !== existingPlan.name) {
      const nameConflict = await prisma.subscriptionPlan.findFirst({
        where: { 
          name: validatedData.name,
          id: { not: id }
        }
      })

      if (nameConflict) {
        return Response.json(
          { success: false, error: "Plan name already exists. Please choose a different name." },
          { status: 409 }
        )
      }
    }

    // Update the plan
    const plan = await prisma.subscriptionPlan.update({
      where: { id },
      data: validatedData
    })

    return Response.json({
      success: true,
      plan
    })
  } catch (error) {
    console.error("Error updating plan:", error)
    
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

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Check if user is super admin
    const user = await requireSuperAdmin(request)
    if (!user || user instanceof Response) {
      return Response.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = params

    // Check if plan exists
    const existingPlan = await prisma.subscriptionPlan.findUnique({
      where: { id }
    })

    if (!existingPlan) {
      return Response.json(
        { success: false, error: "Plan not found" },
        { status: 404 }
      )
    }

    // Check if plan is being used by any companies
    const companiesUsingPlan = await prisma.company.count({
      where: { subscriptionPlan: existingPlan.name }
    })

    if (companiesUsingPlan > 0) {
      return Response.json(
        { 
          success: false, 
          error: `Cannot delete plan. ${companiesUsingPlan} companies are currently using this plan.` 
        },
        { status: 409 }
      )
    }

    // Check if plan is being used in any payments
    const paymentsUsingPlan = await prisma.subscriptionPayment.count({
      where: { subscriptionPlan: existingPlan.name }
    })

    if (paymentsUsingPlan > 0) {
      return Response.json(
        { 
          success: false, 
          error: `Cannot delete plan. There are ${paymentsUsingPlan} payment records associated with this plan.` 
        },
        { status: 409 }
      )
    }

    // Delete the plan
    await prisma.subscriptionPlan.delete({
      where: { id }
    })

    return Response.json({
      success: true,
      message: "Plan deleted successfully"
    })
  } catch (error) {
    console.error("Error deleting plan:", error)
    return Response.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
