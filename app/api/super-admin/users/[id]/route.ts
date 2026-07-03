import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser, requireSuperAdmin } from "@/lib/auth"

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const admin = await getAuthenticatedUser(request)
    if (!admin) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
    const currentUser = admin

    const body = await request.json();
    const { name, email, role, tenant, permissions, status } = body;

    const [firstName, ...lastNameParts] = (name || "").trim().split(" ");
    const lastName = lastNameParts.join(" ");

    const updateData: any = {
      ...(email && { email }),
      ...(firstName && { firstName }),
      ...(lastName && { lastName }),
      ...(role && { role }),
      ...(tenant && { companyId: tenant }),
    };

    if (status !== undefined) {
      updateData.isActive = status === "Active";
    }

    const updatedUser = await prisma.user.update({
      where: { id: params.id },
      data: updateData,
    });

    return NextResponse.json({ success: true, user: updatedUser });
  } catch (error) {
    console.error("Error updating user:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}


export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    await prisma.user.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting user:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
