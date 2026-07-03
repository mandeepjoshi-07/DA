import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdminOrBlogger } from "@/lib/auth"
import { z } from "zod"

// Base schema for blog update
const blogUpdateSchemaBase = z.object({
  slug: z.string().max(191, "Slug must be 191 characters or less").optional(),
  excerpt: z.string().optional(),
  featuredImageUrl: z.string().optional(),
  contentImages: z.any().optional(),
  contentVideos: z.any().optional(),
  categories: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  metaTitle: z.string().optional(),
  metaDescription: z.string().optional(),
  metaKeywords: z.string().optional(),
  status: z.enum(["draft", "published"]).optional(),
})

// Dynamic schema that validates based on status
const getBlogUpdateSchema = (status?: string) => {
  if (status === "published") {
    return blogUpdateSchemaBase.extend({
      title: z.string().min(1, "Title is required").max(191, "Title must be 191 characters or less").optional(),
      content: z.string().min(1, "Content is required").optional(),
      metaTitle: z.string().max(191, "Meta Title must be 191 characters or less").optional(),
    })
  } else {
    // For drafts or when status is not changing, make title and content optional but still validate length if provided
    return blogUpdateSchemaBase.extend({
      title: z.string().max(191, "Title must be 191 characters or less").optional(),
      content: z.string().optional(),
      metaTitle: z.string().max(191, "Meta Title must be 191 characters or less").optional(),
    })
  }
}

export async function GET(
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

    return NextResponse.json({
      success: true,
      data: blog
    })
  } catch (error) {
    console.error("Error fetching blog:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch blog" },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireSuperAdminOrBlogger(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    
    // Check if blog exists first
    const existingBlog = await prisma.blog.findUnique({
      where: { id }
    })

    if (!existingBlog) {
      return NextResponse.json(
        { success: false, error: "Blog not found" },
        { status: 404 }
      )
    }

    // Determine which validation schema to use based on status
    const status = body.status || existingBlog.status
    const blogUpdateSchema = getBlogUpdateSchema(status)
    const validatedData = blogUpdateSchema.parse(body)

    // Additional validation when publishing: ensure title, content, and publishedAt exist
    if (status === "published" && existingBlog.status !== "published") {
      const finalTitle = validatedData.title !== undefined ? validatedData.title : existingBlog.title
      const finalContent = validatedData.content !== undefined ? validatedData.content : existingBlog.content
      
      if (!finalTitle || !finalTitle.trim()) {
        return NextResponse.json(
          { success: false, error: "Title is required to publish" },
          { status: 400 }
        )
      }
      
      if (!finalContent || !finalContent.trim() || finalContent.trim() === '<p></p>') {
        return NextResponse.json(
          { success: false, error: "Content is required to publish" },
          { status: 400 }
        )
      }
      
      // Validate publishedAt is provided
      if (!body.publishedAt && !existingBlog.publishedAt) {
        return NextResponse.json(
          { success: false, error: "Publish date is required" },
          { status: 400 }
        )
      }
    }

    // Check for slug conflicts if slug is being updated
    if (validatedData.slug && validatedData.slug !== existingBlog.slug) {
      // Validate slug length
      if (validatedData.slug.length > 191) {
        return NextResponse.json(
          { success: false, error: "Slug must be 191 characters or less" },
          { status: 400 }
        )
      }
      
      const slugConflict = await prisma.blog.findUnique({
        where: { slug: validatedData.slug }
      })
      
      if (slugConflict) {
        return NextResponse.json(
          { success: false, error: "A blog with this slug already exists" },
          { status: 400 }
        )
      }
    }

    // If changing status to published and it wasn't published before, set publishedAt
    let publishedAt = existingBlog.publishedAt
    if (validatedData.status === "published" && existingBlog.status !== "published") {
      if (body.publishedAt) {
        publishedAt = new Date(body.publishedAt)
      } else if (!existingBlog.publishedAt) {
        // If no publishedAt provided and blog doesn't have one, return error
        return NextResponse.json(
          { success: false, error: "Publish date is required" },
          { status: 400 }
        )
      }
    }

    const blog = await prisma.blog.update({
      where: { id },
      data: {
        ...validatedData,
        author: 'Dr. Rajesh Rolen',
        publishedAt
      }
    })

    return NextResponse.json({
      success: true,
      data: blog,
      message: "Blog updated successfully"
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: error.issues?.[0]?.message || "Invalid input" },
        { status: 400 }
      )
    }

    console.error("Error updating blog:", error)
    return NextResponse.json(
      { success: false, error: "Failed to update blog" },
      { status: 500 }
    )
  }
}

export async function DELETE(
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

    await prisma.blog.delete({
      where: { id }
    })

    return NextResponse.json({
      success: true,
      message: "Blog deleted successfully"
    })
  } catch (error) {
    console.error("Error deleting blog:", error)
    return NextResponse.json(
      { success: false, error: "Failed to delete blog" },
      { status: 500 }
    )
  }
}


// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
