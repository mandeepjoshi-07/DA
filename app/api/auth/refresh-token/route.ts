import { type NextRequest, NextResponse } from "next/server"
import { verifyRefreshToken, generateToken, generateRefreshToken } from "@/lib/auth"
import { getUserWithCompany } from "@/lib/db"

// Accepts the httpOnly refreshToken cookie, validates it, and returns a new access token.
// Also rotates the refresh token (new cookie replaces old one) to limit window of misuse.
export async function POST(request: NextRequest) {
  try {
    const refreshToken = request.cookies.get("refreshToken")?.value
    if (!refreshToken) {
      return NextResponse.json({ success: false, error: "No refresh token" }, { status: 401 })
    }

    const decoded = verifyRefreshToken(refreshToken)
    if (!decoded) {
      const res = NextResponse.json({ success: false, error: "Invalid or expired refresh token" }, { status: 401 })
      res.cookies.set("refreshToken", "", { httpOnly: true, maxAge: 0, path: "/" })
      return res
    }

    const user = await getUserWithCompany(decoded.userId)
    if (!user || !user.isActive) {
      return NextResponse.json({ success: false, error: "User not found or inactive" }, { status: 401 })
    }

    const newAccessToken = generateToken(user.id, user.role, user.companyId ?? undefined)
    const newRefreshToken = generateRefreshToken(user.id, user.role, user.companyId ?? undefined)

    const res = NextResponse.json({
      success: true,
      data: { token: newAccessToken },
    })

    res.cookies.set("refreshToken", newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 30 * 24 * 60 * 60,
      path: "/",
    })

    return res
  } catch (error) {
    console.error("Refresh token error:", error)
    return NextResponse.json({ success: false, error: "Token refresh failed" }, { status: 500 })
  }
}
