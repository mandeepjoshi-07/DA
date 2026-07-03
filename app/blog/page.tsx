import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Calendar, ArrowRight, Clock, BookOpen, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { PublicHeader } from '@/components/public-header'
import { prisma } from '@/lib/db'
import { NewsletterForm } from '@/components/blog/newsletter-form'
import { Footer } from '@/components/footer'
import { BlogPopupWrapper } from '@/components/blog/blog-popup-wrapper'
export const dynamic = 'force-dynamic'

type BlogListItem = {
  id: string
  title: string
  slug: string
  excerpt: string | null
  featuredImageUrl: string | null
  categories: string[] | null
  publishedAt: string | null
  createdAt: string
}

async function fetchBlogs (
  searchParams: Promise<{ page?: string; q?: string; category?: string }>
) {
  try {
    const resolved = await searchParams
    const page = Math.max(1, Number(resolved.page || '1'))
    const limit = 9
    const q = (resolved.q || '').trim()
    const category = (resolved.category || '').trim()

    const where: any = {
      status: 'published'
    }

    if (q) {
      // MySQL is case-insensitive by default with utf8mb4_unicode_ci collation
      // Remove mode: "insensitive" as it's not supported in MySQL Prisma queries
      where.OR = [
        { title: { contains: q } },
        { excerpt: { contains: q } },
        { content: { contains: q } }
      ]
    }

    const [total, blogs] = await Promise.all([
      prisma.blog.count({ where }),
      prisma.blog.findMany({
        where,
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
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
          createdAt: true
        }
      })
    ])

    // Post-process category filtering for JSON field if needed
    let filteredBlogs = blogs
    if (category) {
      filteredBlogs = blogs.filter(blog => {
        if (!blog.categories) return false
        const cats = Array.isArray(blog.categories)
          ? blog.categories
          : typeof blog.categories === 'string'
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

    // Convert dates to strings for the frontend
    const blogsWithStringDates: BlogListItem[] = filteredBlogs.map(blog => ({
      ...blog,
      publishedAt: blog.publishedAt ? blog.publishedAt.toISOString() : null,
      createdAt: blog.createdAt.toISOString(),
      categories: blog.categories as string[] | null
    }))

    return {
      blogs: blogsWithStringDates,
      pagination: {
        page,
        totalPages: Math.max(
          1,
          Math.ceil((category ? filteredBlogs.length : total) / limit)
        )
      }
    }
  } catch (error) {
    console.error('Error fetching blogs:', error)
    // Return empty result on error instead of throwing
    return {
      blogs: [],
      pagination: {
        page: 1,
        totalPages: 1
      }
    }
  }
}

export default async function BlogPage ({
  searchParams
}: {
  searchParams: Promise<{ page?: string; q?: string; category?: string }>
}) {
  let blogs: BlogListItem[] = []
  let pagination = { page: 1, totalPages: 1 }

  try {
    const result = await fetchBlogs(searchParams)
    blogs = result.blogs
    pagination = result.pagination
  } catch (error) {
    console.error('Error in BlogPage component:', error)
    // Continue with empty blogs array
  }

  const featuredPost = blogs[0]

  return (
    <div className='min-h-screen bg-gradient-to-b from-gray-50 to-white'>
      {/* Header */}
      <PublicHeader />
      <section className='relative overflow-hidden py-16 md:py-24 lg:py-32'>
        {/* Background Image */}
        <div className='absolute inset-0'>
          {/* LCP image — AVIF/WebP. <picture> bypasses the disabled Next
              image optimizer (item #32). */}
          <picture>
            <source
              type='image/avif'
              srcSet='/blog-800.avif 800w, /blog-1600.avif 1600w'
              sizes='100vw'
            />
            <source
              type='image/webp'
              srcSet='/blog-800.webp 800w, /blog-1600.webp 1600w'
              sizes='100vw'
            />
            <img
              src='/blog-1600.webp'
              alt='Hero Background'
              width={1600}
              height={702}
              fetchPriority='high'
              decoding='async'
              className='w-full h-full object-cover'
              style={{ objectPosition: 'center 85%' }}
            />
          </picture>
          {/* Gradient Overlay */}
          <div className='absolute inset-0 bg-gradient-to-br from-black/60 via-black/60 to-black/65'></div>
        </div>

        {/* Hero Content */}
        <div className='relative container mx-auto px-4 text-center text-white'>
          <div className='inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full mb-6'>
            <Sparkles className='h-4 w-4 text-white' />
            <span className='text-white/90 text-sm font-medium'>
              Latest Articles & Insights
            </span>
          </div>
          <h1 className='text-5xl mb-6'>
            Duct Architect{' '}
            <span className='bg-gradient-to-r from-[#0066FF] to-[#003366] bg-clip-text '>
              Blog
            </span>
          </h1>
          <p className='mx-auto max-w-2xl text-lg md:text-xl text-gray-200 mb-8'>
            Insights, tips, and industry knowledge to help HVAC contractors
            succeed in today's competitive market.
          </p>
        </div>
      </section>

      {/* Featured Post */}
      {/* {featuredPost && (
        <section className='py-16 -mt-8 relative z-20'>
          <div className='container mx-auto px-4'>
            <div className='max-w-5xl mx-auto'>
              <Link href={`/blog/${featuredPost.slug}`} className='group'>
                <Card className='overflow-hidden border-0 shadow-2xl hover:shadow-3xl transition-all duration-300 group-hover:scale-[1.01]'>
                  <div className='relative'>
                    {featuredPost.featuredImageUrl ? (
                      <div className='relative h-80 md:h-96 overflow-hidden'>
                        <img
                          src={featuredPost.featuredImageUrl}
                          alt={featuredPost.title}
                          className='w-full h-full object-cover group-hover:scale-110 transition-transform duration-500'
                        />
                        <div className='absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent'></div>
                      </div>
                    ) : (
                      <div className='h-80 md:h-96 bg-gradient-to-br from-blue-500 via-indigo-600 to-purple-700 relative overflow-hidden'>
                        <div className='absolute inset-0 opacity-20'>
                          <div
                            className='absolute inset-0'
                            style={{
                              backgroundImage: `url("data:image/svg+xml,%3Csvg width='100' height='100' viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M11 18c3.866 0 7-3.134 7-7s-3.134-7-7-7-7 3.134-7 7 3.134 7 7 7zm48 12c3.866 0 7-3.134 7-7s-3.134-7-7-7-7 3.134-7 7 3.134 7 7 7zm-43-7c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zm63 31c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zM34 90c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zm56-76c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zM12 86c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm28-65c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm23-11c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm-6 60c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm29 22c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zM32 63c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm57-13c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm-59-9c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zM60 91c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zM70 41c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zM66 71c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5z' fill='%23ffffff' fill-opacity='0.4' fill-rule='evenodd'/%3E%3C/svg%3E")`
                            }}
                          ></div>
                        </div>
                      </div>
                    )}
                    <div className='absolute top-6 left-6'>
                      <span className='bg-gradient-to-r from-yellow-400 to-orange-500 text-white px-4 py-1.5 rounded-full text-sm font-semibold shadow-lg flex items-center gap-2'>
                        <Sparkles className='h-3 w-3' />
                        Featured Article
                      </span>
                    </div>
                  </div>
                  <CardHeader className='p-8'>
                    <div className='flex flex-wrap items-center gap-4 text-sm text-gray-500 mb-4'>
                      <div className='flex items-center gap-2'>
                        <Calendar className='h-4 w-4' />
                        {featuredPost.publishedAt
                          ? new Date(
                              featuredPost.publishedAt
                            ).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric'
                            })
                          : ''}
                      </div>
                      {Array.isArray(featuredPost.categories) &&
                        featuredPost.categories[0] && (
                          <span className='bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-xs font-semibold'>
                            {featuredPost.categories[0]}
                          </span>
                        )}
                    </div>
                    <CardTitle className='text-3xl md:text-4xl font-bold text-gray-900 mb-4 group-hover:text-blue-600 transition-colors'>
                      {featuredPost.title}
                    </CardTitle>
                    <CardDescription className='text-lg text-gray-600 line-clamp-2'>
                      {featuredPost.excerpt ||
                        'Discover the latest insights and industry knowledge...'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className='px-8 pb-8'>
                    <Button
                      size='lg'
                      className='group/btn bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white border-0 shadow-lg hover:shadow-xl transition-all'
                    >
                      Read Full Article
                      <ArrowRight className='h-4 w-4 ml-2 group-hover/btn:translate-x-1 transition-transform' />
                    </Button>
                  </CardContent>
                </Card>
              </Link>
            </div>
          </div>
        </section>
      )} */}

      {/* Blog Posts Grid */}
      <section className='py-16 bg-white'>
        <div className='container mx-auto px-4'>
          <div className='text-center mb-12'>
            <h2 className='text-4xl md:text-5xl font-extrabold text-gray-900 mb-2'>
              Latest <span className='text-blue-600'>Articles</span>
            </h2>
            <p className='text-xl text-gray-600 max-w-2xl mx-auto'>
              Stay updated with the latest insights, industry trends, and expert
              tips
            </p>
          </div>

          {blogs.length === 0 ? (
            <div className='text-center py-20'>
              <BookOpen className='h-16 w-16 text-gray-300 mx-auto mb-4' />
              <h3 className='text-2xl font-semibold text-gray-700 mb-2'>
                No articles yet
              </h3>
              <p className='text-gray-500'>Check back soon for new content!</p>
            </div>
          ) : (
            <>
              <div className='grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-7xl mx-auto'>
                {blogs.map(post => (
                  <Link key={post.id} href={`/blog/${post.slug}`}>
                    <Card className='group h-full flex flex-col border border-gray-200 hover:border-blue-300 hover:shadow-2xl transition-all duration-300 overflow-hidden'>
                      <div className='relative overflow-hidden'>
                        {post.featuredImageUrl ? (
                          <div className='relative h-56 overflow-hidden bg-gray-100'>
                            <img
                              src={post.featuredImageUrl}
                              alt={post.title}
                              className='w-full h-full object-cover group-hover:scale-110 transition-transform duration-500'
                            />
                            <div className='absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300'></div>
                          </div>
                        ) : (
                          <div className='h-56 bg-gradient-to-br from-blue-400 via-indigo-500 to-purple-600 relative'>
                            <div className='absolute inset-0 flex items-center justify-center'>
                              <BookOpen className='h-16 w-16 text-white/30' />
                            </div>
                          </div>
                        )}
                        {Array.isArray(post.categories) && post.categories[0] && (
                          <div className='absolute top-4 left-4'>
                            <span className='bg-white/95 backdrop-blur-sm text-blue-700 px-3 py-1 rounded-full text-xs font-semibold shadow-md'>
                              {post.categories[0]}
                            </span>
                          </div>
                        )}
                      </div>
                      <CardHeader className='flex-1 flex flex-col'>
                        <CardTitle className='text-xl font-bold text-gray-900 mb-3 line-clamp-2 group-hover:text-blue-600 transition-colors'>
                          {post.title}
                        </CardTitle>
                        <CardDescription className='text-gray-600 line-clamp-3 mb-4 flex-1'>
                          {post.excerpt || 'Read more about this topic...'}
                        </CardDescription>
                        <div className='flex items-center justify-between text-sm text-gray-500 pt-4 border-t border-gray-100'>
                          <div className='flex items-center gap-2'>
                            <Calendar className='h-4 w-4' />
                            {post.publishedAt
                              ? new Date(post.publishedAt).toLocaleDateString(
                                  'en-US',
                                  {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric'
                                  }
                                )
                              : ''}
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className='pt-0'>
                        <div className='flex items-center text-blue-600 font-semibold group-hover:gap-2 transition-all'>
                          <span>Read Article</span>
                          <ArrowRight className='h-4 w-4 ml-1 group-hover:translate-x-1 transition-transform' />
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>

              {pagination?.totalPages > 1 && (
                <div className='flex items-center justify-center gap-4 mt-16'>
                  <Link
                    href={`/blog?page=${Math.max(
                      1,
                      (pagination.page || 1) - 1
                    )}`}
                  >
                    <Button
                      variant='outline'
                      size='lg'
                      disabled={(pagination.page || 1) <= 1}
                      className='disabled:opacity-50 disabled:cursor-not-allowed'
                    >
                      Previous
                    </Button>
                  </Link>
                  <div className='flex items-center gap-2 px-4 py-2 bg-gray-100 rounded-lg'>
                    <span className='text-sm font-medium text-gray-700'>
                      Page <span className='font-bold'>{pagination.page}</span>{' '}
                      of {pagination.totalPages}
                    </span>
                  </div>
                  <Link
                    href={`/blog?page=${Math.min(
                      pagination.totalPages,
                      (pagination.page || 1) + 1
                    )}`}
                  >
                    <Button
                      variant='outline'
                      size='lg'
                      disabled={(pagination.page || 1) >= pagination.totalPages}
                      className='disabled:opacity-50 disabled:cursor-not-allowed'
                    >
                      Next
                    </Button>
                  </Link>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Newsletter Signup */}
      {/* <section className="py-20 bg-gradient-to-br from-gray-50 to-blue-50">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto">
            <NewsletterForm />
          </div>
        </div>
      </section> */}

      {/* CTA Section */}
      <section className='py-20 bg-gradient-to-br from-gray-900 via-blue-800 to-indigo-900 text-white relative overflow-hidden'>
        <div className='absolute inset-0 opacity-10'>
          <div
            className='absolute inset-0'
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg width='100' height='100' viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M11 18c3.866 0 7-3.134 7-7s-3.134-7-7-7-7 3.134-7 7 3.134 7 7 7zm48 12c3.866 0 7-3.134 7-7s-3.134-7-7-7-7 3.134-7 7 3.134 7 7 7zm-43-7c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zm63 31c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zM34 90c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zm56-76c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zM12 86c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm28-65c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm23-11c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm-6 60c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm29 22c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zM32 63c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm57-13c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm-59-9c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zM60 91c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zM70 41c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zM66 71c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5z' fill='%23ffffff' fill-opacity='0.4' fill-rule='evenodd'/%3E%3C/svg%3E")`
            }}
          ></div>
        </div>
        <div className='container mx-auto px-4 text-center relative z-10'>
          <h2 className='text-4xl md:text-5xl font-extrabold mb-6'>
            Ready to Transform Your HVAC Business?
          </h2>
          <p className='text-xl md:text-2xl mb-10 text-blue-100 max-w-2xl mx-auto'>
            Join thousands of contractors who trust Duct Architect for their
            operations.
          </p>
          <div className='flex flex-col sm:flex-row justify-center gap-4'>
            <Link href='/auth/login'>
              <Button
                size='lg'
                className='bg-white text-blue-600 hover:bg-gray-100 font-semibold px-8 py-6 text-lg shadow-xl hover:shadow-2xl transition-all'
              >
                Let's Get You In
              </Button>
            </Link>
            <Link href='/contact'>
              <Button
                size='lg'
                variant='outline'
                className='px-8 py-6 text-lg border-2 border-white text-white bg-transparent hover:bg-white hover:text-blue-600 font-semibold transition-all'
              >
                Contact Sales
              </Button>
            </Link>
          </div>
        </div>
      </section>
      <Footer />
      
      {/* Popup Component */}
      <BlogPopupWrapper />
    </div>
  )
}

export async function generateMetadata () {
  try {
    const title = 'Blog | Duct Architect'
    const description = 'Articles, guides and tips from Duct Architect.'
    const baseUrl =
      process.env.NEXT_PUBLIC_APP_URL || process.env.VERCEL_URL || ''
    const url = baseUrl
      ? `https://${baseUrl.replace(/^https?:\/\//, '')}/blog`
      : '/blog'

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        url,
        type: 'website',
        images: [{ url: 'https://ductarchitect.com/assets/og-default.jpg', width: 1200, height: 630 }]
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: ['https://ductarchitect.com/assets/og-default.jpg']
      },
      alternates: {
        canonical: 'https://ductarchitect.com/blog'
      }
    }
  } catch (error) {
    console.error('Error generating metadata:', error)
    // Return safe fallback metadata
    return {
      title: 'Blog | Duct Architect',
      description: 'Articles, guides and tips from Duct Architect.'
    }
  }
}
