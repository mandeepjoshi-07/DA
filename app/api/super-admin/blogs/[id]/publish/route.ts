import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdminOrBlogger } from "@/lib/auth"

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireSuperAdminOrBlogger(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const blog = await prisma.blog.findUnique({
      where: { id }
    })

    if (!blog) {
      return NextResponse.json(
        { success: false, error: "Blog not found" },
        { status: 404 }
      )
    }

    // Validate that blog has required fields for publishing
    if (!blog.title || !blog.title.trim()) {
      return NextResponse.json(
        { success: false, error: "Title is required to publish" },
        { status: 400 }
      )
    }

    if (!blog.content || !blog.content.trim() || blog.content.trim() === '<p></p>') {
      return NextResponse.json(
        { success: false, error: "Content is required to publish" },
        { status: 400 }
      )
    }

    // Check if publishedAt is already set, if not, require it
    let publishedAt = blog.publishedAt

    // If blog is already published, keep existing publishedAt
    if (blog.status === "published") {
      publishedAt = blog.publishedAt
    } else {
      // If publishing for the first time, check if publishedAt exists
      if (!blog.publishedAt) {
        // If no publishedAt, return error - user must set it in the form first
        return NextResponse.json(
          { success: false, error: "Publish date is required. Please edit the blog and set a publish date before publishing." },
          { status: 400 }
        )
      }
      publishedAt = blog.publishedAt
    }

    const updatedBlog = await prisma.blog.update({
      where: { id },
      data: {
        status: "published",
        publishedAt
      }
    })

    return NextResponse.json({
      success: true,
      data: updatedBlog,
      message: "Blog published successfully"
    })
  } catch (error) {
    console.error("Error publishing blog:", error)
    return NextResponse.json(
      { success: false, error: "Failed to publish blog" },
      { status: 500 }
    )
  }
}

