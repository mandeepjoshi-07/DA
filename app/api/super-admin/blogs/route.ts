import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdminOrBlogger } from "@/lib/auth"
import { z } from "zod"

// Base schema for blog creation
const blogCreateSchemaBase = z.object({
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
  structuredData: z.any().optional(), // JSON-LD structured data
  status: z.enum(["draft", "published"]).default("draft"),
})

// Dynamic schema that validates based on status
const getBlogCreateSchema = (status: string) => {
  if (status === "published") {
    return blogCreateSchemaBase.extend({
      title: z.string().min(1, "Title is required").max(191, "Title must be 191 characters or less"),
      content: z.string().min(1, "Content is required"),
      metaTitle: z.string().max(191, "Meta Title must be 191 characters or less").optional(),
    })
  } else {
    // For drafts, make title and content optional but still validate length if provided
    return blogCreateSchemaBase.extend({
      title: z.string().max(191, "Title must be 191 characters or less").optional(),
      content: z.string().optional(),
      metaTitle: z.string().max(191, "Meta Title must be 191 characters or less").optional(),
    })
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = await requireSuperAdminOrBlogger(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const status = searchParams.get("status")
    const category = searchParams.get("category")
    const author = searchParams.get("author")
    const search = searchParams.get("search")

    const skip = (page - 1) * limit

    const whereClause: any = {}

    if (status && status !== "all") {
      whereClause.status = status
    }

    if (category) {
      whereClause.categories = {
        array_contains: [category]
      }
    }

    if (author) {
      whereClause.authorId = author
    }

    if (search) {
      // MySQL is case-insensitive by default with utf8mb4_unicode_ci collation
      // Remove mode: "insensitive" as it's not supported in MySQL Prisma queries
      whereClause.OR = [
        { title: { contains: search } },
        { content: { contains: search } },
        { excerpt: { contains: search } }
      ]
    }

    const [blogs, total] = await Promise.all([
      prisma.blog.findMany({
        where: whereClause,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.blog.count({ where: whereClause })
    ])

    return NextResponse.json({
      success: true,
      data: {
        blogs,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit)
        }
      }
    })
  } catch (error) {
    console.error("Error fetching blogs:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch blogs" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireSuperAdminOrBlogger(request) as any;
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const status = body.status || "draft"

    // Validate publishedAt is required when publishing
    if (status === "published" && !body.publishedAt) {
      return NextResponse.json(
        { success: false, error: "Publish date is required" },
        { status: 400 }
      )
    }

    const blogCreateSchema = getBlogCreateSchema(status)
    const validatedData = blogCreateSchema.parse(body)

    // Generate slug from title if not provided (only if title exists)
    let slug = validatedData.slug
    if (!slug && validatedData.title) {
      slug = validatedData.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      // Ensure slug doesn't exceed 191 characters (VARCHAR limit)
      if (slug.length > 191) {
        slug = slug.substring(0, 191).replace(/-+$/, '')
      }
    } else if (!slug) {
      slug = `draft-${Date.now()}`
      // Ensure draft slug doesn't exceed 191 characters
      if (slug.length > 191) {
        slug = slug.substring(0, 191)
      }
    }

    // Validate slug length if provided
    if (slug && slug.length > 191) {
      return NextResponse.json(
        { success: false, error: "Slug must be 191 characters or less" },
        { status: 400 }
      )
    }

    // Check if slug already exists
    const existingBlog = await prisma.blog.findUnique({
      where: { slug }
    })

    if (existingBlog) {
      return NextResponse.json(
        { success: false, error: "A blog with this slug already exists" },
        { status: 400 }
      )
    }

    const blog = await prisma.blog.create({
      data: {
        title: validatedData.title ?? "",
        slug,
        content: validatedData.content ?? "",
        excerpt: validatedData.excerpt || "",
        featuredImageUrl: validatedData.featuredImageUrl,
        contentImages: validatedData.contentImages || [],
        contentVideos: validatedData.contentVideos || [],
        author: 'Dr. Rajesh Rolen',     //         author: user.firstName + " " + user.lastName,
        authorId: user.id,
        categories: validatedData.categories || [],
        tags: validatedData.tags || [],
        metaTitle: validatedData.metaTitle,
        metaDescription: validatedData.metaDescription,
        metaKeywords: validatedData.metaKeywords,
        structuredData: validatedData.structuredData || null,
        status: validatedData.status,
        publishedAt: validatedData.status === "published"
          ? (body.publishedAt ? new Date(body.publishedAt) : new Date())
          : null
      } as any
    })

    return NextResponse.json({
      success: true,
      data: blog,
      message: `Blog ${validatedData.status === "published" ? "published" : "saved as draft"} successfully`
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: error.issues?.[0]?.message || "Invalid input" },
        { status: 400 }
      )
    }

    console.error("Error creating blog:", error)
    return NextResponse.json(
      { success: false, error: "Failed to create blog" },
      { status: 500 }
    )
  } 
}

    