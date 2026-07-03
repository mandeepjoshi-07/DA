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
  categories: z.union([z.array(z.string()), z.any()]).optional().transform((val) => {
    if (Array.isArray(val)) return val
    if (typeof val === 'string') {
      try {
        return JSON.parse(val)
      } catch {
        return []
      }
    }
    return []
  }),
  tags: z.union([z.array(z.string()), z.any()]).optional().transform((val) => {
    if (Array.isArray(val)) return val
    if (typeof val === 'string') {
      try {
        return JSON.parse(val)
      } catch {
        return []
      }
    }
    return []
  }),
  metaTitle: z.string().optional(),
  metaDescription: z.string().optional(),
  metaKeywords: z.string().optional(),
  structuredData: z.any().optional(), // JSON-LD structured data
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
      // expected: /api/super-admin/blogs/[id]/update → id is the penultimate segment
      resolvedId = parts.length >= 2 ? parts[parts.length - 2] : undefined
    }

    if (!resolvedId) {
      return NextResponse.json({ success: false, error: "Invalid blog id" }, { status: 400 })
    }
    const body = await request.json()
    
    const existingBlog = await prisma.blog.findUnique({ where: { id: resolvedId } })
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

    // Additional validation when publishing: ensure title and content exist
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
    }

    if (validatedData.slug && validatedData.slug !== existingBlog.slug) {
      // Validate slug length
      if (validatedData.slug.length > 191) {
        return NextResponse.json(
          { success: false, error: "Slug must be 191 characters or less" },
          { status: 400 }
        )
      }
      
      const slugConflict = await prisma.blog.findUnique({ where: { slug: validatedData.slug } })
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

    // Build update data object, only including fields that were provided
    const updateData: any = {}
    if (validatedData.title !== undefined) updateData.title = validatedData.title
    if (validatedData.slug !== undefined) updateData.slug = validatedData.slug
    if (validatedData.content !== undefined) updateData.content = validatedData.content
    if (validatedData.excerpt !== undefined) updateData.excerpt = validatedData.excerpt
    if (validatedData.featuredImageUrl !== undefined) updateData.featuredImageUrl = validatedData.featuredImageUrl
    if (validatedData.contentImages !== undefined) updateData.contentImages = validatedData.contentImages
    if (validatedData.contentVideos !== undefined) updateData.contentVideos = validatedData.contentVideos
    if (validatedData.categories !== undefined) updateData.categories = validatedData.categories
    if (validatedData.tags !== undefined) updateData.tags = validatedData.tags
    if (validatedData.metaTitle !== undefined) updateData.metaTitle = validatedData.metaTitle
    if (validatedData.metaDescription !== undefined) updateData.metaDescription = validatedData.metaDescription
    if (validatedData.metaKeywords !== undefined) updateData.metaKeywords = validatedData.metaKeywords
    if (validatedData.structuredData !== undefined) updateData.structuredData = validatedData.structuredData
    if (validatedData.status !== undefined) updateData.status = validatedData.status
    updateData.author = 'Dr. Rajesh Rolen'
    updateData.publishedAt = publishedAt

    const blog = await prisma.blog.update({
      where: { id: resolvedId },
      data: updateData,
    })

    return NextResponse.json({ success: true, data: blog, message: "Blog updated successfully" })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: error.issues?.[0]?.message || "Invalid input" },
        { status: 400 }
      )
    }
    console.error("Error updating blog (POST):", error)
    return NextResponse.json({ success: false, error: "Failed to update blog" }, { status: 500 })
  }
}


