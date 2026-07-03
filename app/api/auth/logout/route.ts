import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { verifyToken } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    // Extract token from Authorization header or cookie
    const authHeader = request.headers.get("authorization")
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.substring(7)
      : request.cookies.get("authToken")?.value || request.cookies.get("workerToken")?.value || null

    // Revoke the token if valid
    if (token) {
      const decoded = verifyToken(token)
      if (decoded) {
        // expiresAt comes from the JWT exp claim (seconds) → convert to Date
        const expiresAt = decoded.exp
          ? new Date((decoded as any).exp * 1000)
          : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)

        await prisma.revokedToken.upsert({
          where: { token },
          update: {},
          create: { token, expiresAt },
        })
      }
    }

    const res = NextResponse.json({ success: true, message: "Logged out successfully" })
    res.cookies.set("refreshToken", "", { httpOnly: true, maxAge: 0, path: "/" })
    res.cookies.set("authToken", "", { httpOnly: true, maxAge: 0, path: "/" })
    res.cookies.set("workerToken", "", { httpOnly: true, maxAge: 0, path: "/" })
    return res
  } catch (error) {
    console.error("Logout error:", error)
    const res = NextResponse.json({ success: true, message: "Logged out successfully" })
    res.cookies.set("refreshToken", "", { httpOnly: true, maxAge: 0, path: "/" })
    return res
  }
}
