import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser, requireSuperAdmin } from "@/lib/auth"
import { Prisma } from "@prisma/client"

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = await params;
    const currentUser = await getAuthenticatedUser(request)
    if (!currentUser) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if user exists and get current user data
    const existingUser = await prisma.user.findUnique({
      where: { id: id }
    });

    if (!existingUser) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    // Check permissions for non-super admin users
    if (currentUser.role !== 'super_admin' && currentUser.role !== 'superAdmin' && currentUser.role !== 'superadmin') {
      if (!currentUser.companyId) {
        return NextResponse.json(
          { success: false, error: "You must be associated with a company to delete users" },
          { status: 403 }
        );
      }
      // Ensure the user being deleted is in the same company
      if (existingUser.companyId !== currentUser.companyId) {
        return NextResponse.json(
          { success: false, error: "You can only delete users in your own company" },
          { status: 403 }
        );
      }
    }

    await prisma.user.delete({
      where: { id: id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting user:", error)
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2003") {
        return NextResponse.json(
          {
            success: false,
            error: "Cannot delete user because there are related records (e.g., projects, tickets, invoices). Please reassign or remove dependent data first.",
            code: "FK_CONSTRAINT",
          },
          { status: 409 },
        )
      }
      if (error.code === "P2025") {
        return NextResponse.json(
          { success: false, error: "User not found or already deleted" },
          { status: 404 },
        )
      }
    }
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
