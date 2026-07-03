import { NextRequest } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    
    if (!user) {
      return Response.json({ 
        success: false, 
        authenticated: false,
        message: "User not authenticated" 
      })
    }

    return Response.json({
      success: true,
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        companyId: user.companyId,
      },
    })
  } catch (error) {
    console.error("Auth check error:", error)
    return Response.json({ 
      success: false, 
      authenticated: false,
      message: "Error checking authentication" 
    })
  }
}
