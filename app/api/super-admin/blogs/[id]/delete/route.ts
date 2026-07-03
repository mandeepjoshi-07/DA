import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdminOrBlogger } from "@/lib/auth"

export async function POST(
  request: NextRequest,
  params?: Promise<{ id: string }> | { id: string }
) {
  try {
    const user = await requireSuperAdminOrBlogger(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    let resolvedId: string | undefined
    try {
      if (params && typeof (params as any).then === 'function') {
        const awaited = await (params as Promise<{ id: string }>)
        resolvedId = awaited?.id
      } else if (params && typeof params === 'object') {
        resolvedId = (params as { id: string })?.id
      }
    } catch {}

    if (!resolvedId) {
      const url = new URL(request.url)
      const parts = url.pathname.split('/')
      resolvedId = parts.length >= 2 ? parts[parts.length - 2] : undefined
    }

    if (!resolvedId) {
      return NextResponse.json({ success: false, error: "Invalid blog id" }, { status: 400 })
    }

    const blog = await prisma.blog.findUnique({ where: { id: resolvedId } })
    if (!blog) {
      return NextResponse.json(
        { success: false, error: "Blog not found" },
        { status: 404 }
      )
    }

    await prisma.blog.delete({ where: { id: resolvedId } })

    return NextResponse.json({ success: true, message: "Blog deleted successfully" })
  } catch (error) {
    console.error("Error deleting blog (POST):", error)
    return NextResponse.json({ success: false, error: "Failed to delete blog" }, { status: 500 })
  }
}


