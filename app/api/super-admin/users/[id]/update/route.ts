import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser, requireSuperAdmin } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = await params;
    const currentUser = await getAuthenticatedUser(request)
    if (!currentUser) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json();
    const { name, email, role, tenant, permissions, status, phone, department } = body;

    // Check if user exists and get current user data
    const existingUser = await prisma.user.findUnique({
      where: { id: id }
    });

    if (!existingUser) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    // Determine company ID based on user role
    let companyId = existingUser.companyId;
    
    if (currentUser.role === 'super_admin' || currentUser.role === 'superAdmin' || currentUser.role === 'superadmin') {
      // Super admin can assign any company or no company
      companyId = tenant || existingUser.companyId;
    } else {
      // Non-super admin users can only update users within their own company
      if (!currentUser.companyId) {
        return NextResponse.json(
          { success: false, error: "You must be associated with a company to update users" },
          { status: 403 }
        );
      }
      // Ensure the user being updated is in the same company
      if (existingUser.companyId !== currentUser.companyId) {
        return NextResponse.json(
          { success: false, error: "You can only update users in your own company" },
          { status: 403 }
        );
      }
      companyId = currentUser.companyId;
    }

    const [firstName, ...lastNameParts] = (name || "").trim().split(" ");
    const lastName = lastNameParts.join(" ");

    // Handle permissions - only save if role is not 'worker'
    let permissionsData: any = undefined
    if (permissions !== undefined) {
      if (role === 'worker' || existingUser.role === 'worker') {
        // Workers cannot have permissions
        permissionsData = null
      } else if (Array.isArray(permissions) && permissions.length > 0) {
        permissionsData = permissions
      } else {
        permissionsData = null
      }
    }

    const updateData: any = {
      ...(email && { email }),
      ...(firstName && { firstName }),
      ...(lastName && { lastName }),
      ...(role && { role }),
      ...(permissionsData !== undefined && { permissions: permissionsData }),
      ...(companyId !== existingUser.companyId && { companyId }),
      ...(phone !== undefined && { phone: phone || null }),
      ...(department !== undefined && { department: department || null }),
    };

    if (status !== undefined) {
      updateData.isActive = status === "Active";
    }

    const updatedUser = await prisma.user.update({
      where: { id: id },
      data: updateData,
    });

    return NextResponse.json({ success: true, user: {...updatedUser,status: "Active",name: `${updatedUser.firstName} ${updatedUser.lastName}`} });
  } catch (error) {
    console.error("Error updating user:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
