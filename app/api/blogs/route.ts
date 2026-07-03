import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const page = Math.max(1, Number(searchParams.get("page") || 1))
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 10)))
    const q = (searchParams.get("search") || searchParams.get("q") || "").trim()
    const category = (searchParams.get("category") || "").trim()

    const where: any = {
      status: "published",
    }
    if (q) {
      // MySQL is case-insensitive by default with utf8mb4_unicode_ci collation
      // Remove mode: "insensitive" as it's not supported in MySQL Prisma queries
      where.OR = [
        { title: { contains: q } },
        { excerpt: { contains: q } },
        { content: { contains: q } },
      ]
    }
    const [total, blogs] = await Promise.all([
      prisma.blog.count({ where }),
      prisma.blog.findMany({
        where,
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          title: true,
          slug: true,
          excerpt: true,
          featuredImageUrl: true,
          categories: true,
          publishedAt: true,
          createdAt: true,
          metaTitle: true,
          metaDescription: true,
        },
      }),
    ])

    // Post-process category filtering for JSON field if needed
    let filteredBlogs = blogs
    if (category) {
      filteredBlogs = blogs.filter((blog) => {
        if (!blog.categories) return false
        const cats = Array.isArray(blog.categories)
          ? blog.categories
          : typeof blog.categories === "string"
          ? (() => {
              try {
                return JSON.parse(blog.categories)
              } catch {
                return []
              }
            })()
          : []
        return cats.some((cat: string) =>
          String(cat).toLowerCase().includes(category.toLowerCase())
        )
      })
    }

    return NextResponse.json({
      success: true,
      data: {
        blogs: filteredBlogs,
        pagination: {
          page,
          limit,
          total: category ? filteredBlogs.length : total,
          totalPages: Math.max(1, Math.ceil((category ? filteredBlogs.length : total) / limit)),
        },
      },
    })
  } catch (error) {
    console.error("Public blogs fetch error:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch blogs" }, { status: 500 })
  }
}


