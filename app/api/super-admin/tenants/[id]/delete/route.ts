import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof Response) return authResult

    await prisma.company.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error deleting tenant:", error)

    if (error?.code === "P2003" || error?.code === "P2014" || error?.message?.includes("Foreign key constraint")) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This tenant cannot be deleted because it still contains associated data. Please remove or reassign the related records before deleting the tenant.",
        },
        { status: 409 }
      )
    }

    if (error?.code === "P2025") {
      return NextResponse.json(
        { success: false, message: "Tenant not found." },
        { status: 404 }
      )
    }

    return NextResponse.json(
      { success: false, message: "An unexpected error occurred. Please try again." },
      { status: 500 }
    )
  }
}
