import { MetadataRoute } from 'next'
import { prisma } from '@/lib/db'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, '') ||
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') ||
    'https://ductarchitect.com'

  // Static routes based on the provided XML
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.00,
    },
    {
      url: `${baseUrl}/features`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.80,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.80,
    },
    {
      url: `${baseUrl}/plan`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.80,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.80,
    },
    {
      url: `${baseUrl}/faq`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.80,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.80,
    },
    {
      url: `${baseUrl}/free-hvac-duct-size-calculator`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.80,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.80,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.80,
    },
    {
      url: `${baseUrl}/cancellation-policy`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.80,
    },
    {
      url: `${baseUrl}/refund-policy`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.80,
    },
  ]

  // Dynamically fetch published blog posts (Priority 0.64)
  let blogRoutes: MetadataRoute.Sitemap = []

  try {
    const blogs = await prisma.blog.findMany({
      where: {
        status: 'published',
      },
      select: {
        slug: true,
        updatedAt: true,
        publishedAt: true,
        featuredImageUrl: true,
      },
      orderBy: {
        publishedAt: 'desc',
      },
    })

    blogRoutes = blogs.map((blog) => {
      const route: MetadataRoute.Sitemap[number] = {
        url: `${baseUrl}/blog/${blog.slug}`,
        lastModified: blog.updatedAt || blog.publishedAt || new Date(),
        changeFrequency: 'weekly',
        priority: 0.64,
      }
      if (blog.featuredImageUrl) {
        // Image sitemap requires absolute URLs.
        const img = blog.featuredImageUrl.startsWith('http')
          ? blog.featuredImageUrl
          : `${baseUrl}${blog.featuredImageUrl.startsWith('/') ? '' : '/'}${blog.featuredImageUrl}`
        route.images = [img]
      }
      return route
    })
  } catch (error) {
    console.error('Error fetching blogs for sitemap:', error)
  }

  return [...staticRoutes, ...blogRoutes]
}
