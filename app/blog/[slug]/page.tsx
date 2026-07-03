import { PublicHeader } from '@/components/public-header'
import { Button } from '@/components/ui/button'
import { Calendar, ArrowLeft, Clock, User, BookOpen, Tag } from 'lucide-react'
import Link from 'next/link'
import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/db'
import { ShareSection } from '@/components/blog/share-section'
import { Excerpt } from '@/components/blog/Excerpt'
import { Footer } from '@/components/footer'

export const dynamic = 'force-dynamic'

// Demote any <h1> in stored blog HTML to <h2>. Editors sometimes include an
// <h1> inside the post body, producing a duplicate H1 alongside the page
// title — the template's title H1 is the canonical one.
function demoteH1ToH2(html: string): string {
  if (!html) return html
  return html
    .replace(/<h1(\s[^>]*)?>/gi, '<h2$1>')
    .replace(/<\/h1>/gi, '</h2>')
}

// Inject datePublished / dateModified into any Article-like node in stored
// JSON-LD. Most posts in the DB are missing these fields; we read from
// Blog.publishedAt / Blog.updatedAt at render time so values stay in sync
// with edits without a DB rewrite.
function augmentArticleDates(
  data: any,
  publishedAt: string | null,
  updatedAt: string | null
): any {
  if (!data || typeof data !== 'object') return data
  const isArticle = (obj: any) => {
    const t = obj?.['@type']
    return typeof t === 'string' && /Article|BlogPosting|NewsArticle/i.test(t)
  }
  const augment = (obj: any) => ({
    ...obj,
    ...(publishedAt && !obj.datePublished ? { datePublished: publishedAt } : {}),
    ...(updatedAt ? { dateModified: updatedAt } : {})
  })
  if (isArticle(data)) return augment(data)
  if (Array.isArray(data?.['@graph'])) {
    return { ...data, '@graph': data['@graph'].map((i: any) => isArticle(i) ? augment(i) : i) }
  }
  if (Array.isArray(data)) {
    return data.map((i: any) => isArticle(i) ? augment(i) : i)
  }
  return data
}

type BlogData = {
  id: string
  title: string
  slug: string
  content: string
  excerpt: string | null
  featuredImageUrl: string | null
  categories: string[] | null
  tags: string[] | null
  publishedAt: string | null
  updatedAt: string | null
  metaTitle: string | null
  metaDescription: string | null
  metaKeywords: string | null
  structuredData: any | null
  author: string | null
}

async function fetchBlog(slug: string): Promise<BlogData | null> {
  try {
    const blog = await prisma.blog.findFirst({
      where: {
        slug,
        status: 'published'
      },
      select: {
        id: true,
        title: true,
        slug: true,
        content: true,
        excerpt: true,
        featuredImageUrl: true,
        categories: true,
        tags: true,
        publishedAt: true,
        updatedAt: true,
        metaTitle: true,
        metaDescription: true,
        metaKeywords: true,
        structuredData: true,
        author: true
      } as any
    }) as any;

    if (!blog) {
      return null
    }

    // Convert dates to strings for the frontend
    const blogData = blog as any
    return {
      ...blogData,
      publishedAt: blog.publishedAt ? blog.publishedAt.toISOString() : null,
      updatedAt: blog.updatedAt ? blog.updatedAt.toISOString() : null,
      categories: blog.categories as string[] | null,
      tags: blog.tags as string[] | null,
      structuredData: blogData.structuredData || null
    } as BlogData
  } catch (error) {
    console.error('Error fetching blog:', error)
    return null
  }
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  try {
    const { slug } = await params
    const blog = await fetchBlog(slug)

    if (!blog) {
      return {
        title: 'Blog Not Found | Duct Architect',
        description: 'The requested blog post could not be found.'
      }
    }

    const title = blog.metaTitle || blog.title
    const description =
      blog.metaDescription ||
      blog.excerpt ||
      'Read this article from Duct Architect blog.'
    const rawBaseUrl =
      process.env.NEXT_PUBLIC_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || process.env.VERCEL_URL || ''
    const siteUrl = rawBaseUrl
      ? (rawBaseUrl.startsWith('http') ? rawBaseUrl : `https://${rawBaseUrl}`)
      : 'https://ductarchitect.com'
    const url = new URL(`/blog/${slug}`, siteUrl).toString()

    return {
      title: `${title} | Duct Architect`,
      description,
      keywords: blog.metaKeywords
        ? blog.metaKeywords.split(',').map(k => k.trim())
        : undefined,
      openGraph: {
        title,
        description,
        url,
        type: 'article',
        publishedTime: blog.publishedAt || undefined,
        authors: blog.author ? [blog.author] : undefined,
        images: blog.featuredImageUrl
          ? [blog.featuredImageUrl]
          : [{ url: 'https://ductarchitect.com/assets/og-default.jpg', width: 1200, height: 630 }]
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: blog.featuredImageUrl
          ? [blog.featuredImageUrl]
          : ['https://ductarchitect.com/assets/og-default.jpg']
      },
      alternates: {
        canonical: url
      }
    }
  } catch (error) {
    console.error('Error generating metadata:', error)
    // Return safe fallback metadata
    return {
      title: 'Blog | Duct Architect',
      description: 'Read articles from Duct Architect blog.'
    }
  }
}

export default async function BlogDetailPage({
  params
}: {
  params: Promise<{ slug: string }>
}) {
  let blog: BlogData | null = null

  try {
    const { slug } = await params
    blog = await fetchBlog(slug)
  } catch (error) {
    console.error('Error in BlogDetailPage component:', error)
  }

  if (!blog) {
    notFound()
  }

  // Parse categories and tags (they might be JSON strings)
  const categories = Array.isArray(blog.categories)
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

  const tags = Array.isArray(blog.tags)
    ? blog.tags
    : typeof blog.tags === 'string'
      ? (() => {
        try {
          return JSON.parse(blog.tags)
        } catch {
          return []
        }
      })()
      : []

  return (
    <>
      {/* JSON-LD Structured Data */}
      {blog.structuredData && (
        <StructuredData data={augmentArticleDates(blog.structuredData, blog.publishedAt, blog.updatedAt)} />
      )}

      <div className='min-h-screen bg-gradient-to-b from-gray-50 to-white dark:from-background dark:to-background'>
        <PublicHeader />

        {/* Hero Section with Featured Image (redesigned) */}
        {
          <section className='relative overflow-hidden'>
            <div className='absolute inset-0'>
              {/* LCP image — AVIF/WebP with width/height set so the browser
                  reserves layout before the asset arrives. <picture> bypasses
                  the disabled Next image optimizer (item #32). */}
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
                  alt='Blog Featured'
                  width={1600}
                  height={702}
                  fetchPriority='high'
                  decoding='async'
                  className='w-full h-[58vh] md:h-[68vh] object-cover'
                />
              </picture>
              <div className='absolute inset-0 bg-gradient-to-b from-black/20 via-black/60 to-black/85'></div>
            </div>
            <div className='relative'>
              <div className='container mx-auto px-4 max-w-5xl pt-24 md:pt-36 pb-16'>
                <div className='flex items-center gap-3 text-white/90 mb-5'>
                  <Link href='/'>Home</Link>
                  <span>/</span>
                  <Link href='/blog'>Blog</Link>
                  <span>/</span>
                  <span className='text-white line-clamp-1'>{blog.title}</span>
                </div>
                {categories.length > 0 && (
                  <div className='flex flex-wrap gap-2 mb-4'>
                    {categories.map((cat: any, idx: any) => (
                      <span
                        key={idx}
                        className='bg-white/15 backdrop-blur text-white px-3 py-1.5 rounded-full text-xs font-semibold border border-white/25'
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                )}
                <h1 className='text-4xl md:text-6xl font-extrabold text-white mb-5 leading-tight drop-shadow-xl'>
                  {blog.title}
                </h1>

                <div className='flex flex-wrap items-center gap-3 text-white/90'>
                  {blog.publishedAt && (
                    <div className='flex items-center gap-2 bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-md'>
                      <Calendar className='h-4 w-4' />
                      <span className='font-medium'>
                        {new Date(blog.publishedAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </span>
                    </div>
                  )}
                  {blog.author && (
                    <div className='flex items-center gap-2 bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-md'>
                      <User className='h-4 w-4' />
                      <span className='font-medium'>{blog.author}</span>
                    </div>
                  )}
                  <div className='flex items-center gap-2 bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-md'>
                    <Clock className='h-4 w-4' />
                    <span className='font-medium'>5 min read</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        }

        {/* Article Content */}
        <article className={`${'py-16 -mt-20 relative z-10'}`}>
          <div className='container mx-auto px-4'>
            <div className='max-w-5xl mx-auto'>
              {/* Content Card */}
              <div
                h-fullv
                className='bg-white dark:bg-card rounded-2xl shadow-md p-8 md:p-12 mb-8'
              >
                {blog.featuredImageUrl && (
                  <div className='w-full aspect-[16/9] overflow-hidden rounded-md mb-3'>
                    <img
                      src={blog.featuredImageUrl}
                      alt={blog.title}
                      className='w-full h-full object-cover'
                    />
                  </div>
                )}
                {blog.excerpt && (
                  <p className='text-lg md:text-md text-black/90 dark:text-foreground mb-6 text-justify leading-relaxed'>
                    {blog.excerpt}
                  </p>
                )}
                <div
                  className='ck-content text-lg md:text-md text-black/90 dark:text-foreground mb-6 text-justify leading-relaxed'
                  dangerouslySetInnerHTML={{ __html: demoteH1ToH2(blog.content) }}
                />
              </div>

              {/* Author Box */}
              {(blog.author || blog.publishedAt) && (
                <div className='bg-gray-50 dark:bg-muted/30 border border-gray-200 dark:border-border rounded-2xl p-6 md:p-8 mb-10 flex items-start gap-4'>
                  <div className='h-12 w-12 rounded-full bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center text-blue-700 dark:text-blue-400 font-bold'>
                    {(blog.author || 'A').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className='text-gray-900 dark:text-foreground font-semibold'>
                      {blog.author || 'Dr. Rajesh Rolen'}
                    </p>
                    {blog.publishedAt && (
                      <p className='text-gray-600 dark:text-muted-foreground text-sm'>
                        Published on{' '}
                        {new Date(blog.publishedAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </p>
                    )}
                    {blog.updatedAt && blog.publishedAt &&
                      new Date(blog.updatedAt).getTime() - new Date(blog.publishedAt).getTime() > 86_400_000 && (
                      <p className='text-gray-500 dark:text-muted-foreground text-sm italic'>
                        Last updated{' '}
                        {new Date(blog.updatedAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Tags and Share Section */}
              <div className='bg-white dark:bg-card rounded-2xl shadow-lg p-8 border border-gray-100 dark:border-border'>
                {tags.length > 0 && (
                  <div className='mb-6 pb-6 border-b border-gray-200 dark:border-border'>
                    <div className='flex items-center gap-2 mb-4'>
                      <Tag className='h-5 w-5 text-blue-600' />
                      <h3 className='text-lg font-bold text-gray-900 dark:text-foreground'>Tags</h3>
                    </div>
                    <div className='flex flex-wrap gap-2'>
                      {tags.map((tag: any, idx: any) => (
                        <Link
                          key={idx}
                          href={`/blog?category=${encodeURIComponent(tag)}`}
                          className='bg-gray-100 dark:bg-muted hover:bg-blue-100 dark:hover:bg-blue-500/20 text-gray-700 dark:text-muted-foreground hover:text-blue-700 dark:hover:text-blue-400 px-4 py-2 rounded-full text-sm font-medium transition-colors'
                        >
                          {tag}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
                <div className='flex items-center justify-between'>
                  <Link href='/blog'>
                    <Button variant='outline' size='lg'>
                      <ArrowLeft className='h-4 w-4 mr-2' />
                      Back to All Articles
                    </Button>
                  </Link>
                  <ShareSection
                    url={`${process.env.NEXT_PUBLIC_APP_URL ||
                      process.env.VERCEL_URL ||
                      'http://localhost:3000'
                      }/blog/${blog.slug}`}
                    title={blog.title}
                    description={blog.excerpt || undefined}
                  />
                </div>
              </div>
            </div>
          </div>
        </article>

        {/* Related Posts or CTA Section */}
        <section className='py-16 bg-gradient-to-br from-gray-50 to-blue-50 dark:from-muted/20 dark:to-background'>
          <div className='container mx-auto px-4'>
            <div className='max-w-4xl mx-auto text-center'>
              <BookOpen className='h-12 w-12 text-blue-600 mx-auto mb-4' />
              <h2 className='text-3xl font-bold text-gray-900 dark:text-foreground mb-4'>
                Enjoyed this article?
              </h2>
              <p className='text-lg text-gray-600 dark:text-muted-foreground mb-8'>
                Explore more insights and industry knowledge in our blog
                collection.
              </p>
              <Link href='/blog'>
                <Button
                  size='lg'
                  className='bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white'
                >
                  Browse All Articles
                  <BookOpen className='h-5 w-5 ml-2' />
                </Button>
              </Link>
            </div>
          </div>
        </section>
        <Footer />
      </div>
    </>
  )
}

// JSON-LD Structured Data Component
function StructuredData({ data }: { data: any }) {
  if (!data) return null

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data)
      }}
    />
  )
}

// Export structured data separately to be used in layout or head
export async function generateStructuredData(slug: string) {
  const blog = await fetchBlog(slug)
  return blog?.structuredData || null
}
