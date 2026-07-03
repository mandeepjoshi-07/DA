import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"

export async function GET(
  request: NextRequest,
  params: Promise<{ slug: string }>
) {
  try {
    const { slug } = await params

    const blog = await prisma.blog.findFirst({
      where: {
        slug,
        status: "published",
      },
      select: {
        id: true,
        title: true,
        slug: true,
        content: true,
        excerpt: true,
        featuredImageUrl: true,
        contentImages: true,
        contentVideos: true,
        categories: true,
        tags: true,
        publishedAt: true,
        createdAt: true,
        metaTitle: true,
        metaDescription: true,
        metaKeywords: true,
        structuredData: true,
        author: true,
      },
    })

    if (!blog) {
      return NextResponse.json(
        { success: false, error: "Blog not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: blog,
    })
  } catch (error) {
    console.error("Public blog fetch error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch blog" },
      { status: 500 }
    )
  }
}

