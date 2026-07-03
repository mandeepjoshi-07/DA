"use client"

import Link from 'next/link'
import { Calendar, Clock, User, Tag, BookOpen } from 'lucide-react'

interface BlogPublicPreviewProps {
  blog: {
    title: string
    slug: string
    content: string
    excerpt?: string | null
    featuredImageUrl?: string | null
    categories?: string[] | null
    tags?: string[] | null
    publishedAt?: string | null
    author?: string | null
  }
}

export function BlogPublicPreview({ blog }: BlogPublicPreviewProps) {
  const categories = Array.isArray(blog.categories) ? blog.categories : []
  const tags = Array.isArray(blog.tags) ? blog.tags : []

  return (
    <div className="min-h-[60vh] bg-gradient-to-b from-gray-50 to-white">
      {/* Hero Section (matches public UI) */}
      {blog.featuredImageUrl && (
        <section className="relative overflow-hidden">
          <div className="absolute inset-0">
            <img
              src={blog.featuredImageUrl}
              alt={blog.title}
              className="w-full h-[42vh] md:h-[52vh] object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/60 to-black/85" />
          </div>
          <div className="relative">
            <div className="px-4 max-w-5xl mx-auto pt-16 md:pt-24 pb-10">
              <div className="flex items-center gap-3 text-white/90 mb-5">
                <span>Home</span>
                <span>/</span>
                <span>Blog</span>
                <span>/</span>
                <span className="text-white line-clamp-1">{blog.title}</span>
              </div>
              {categories.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {categories.map((cat, idx) => (
                    <span
                      key={idx}
                      className="bg-white/15 backdrop-blur text-white px-3 py-1.5 rounded-full text-xs font-semibold border border-white/25"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
              )}
              <h1 className="text-3xl md:text-5xl font-extrabold text-white mb-4 leading-tight drop-shadow-xl">
                {blog.title}
              </h1>
              {blog.excerpt && (
                <p className="text-base md:text-lg text-white/90 mb-4 max-w-3xl leading-relaxed">
                  {blog.excerpt}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3 text-white/90">
                {blog.publishedAt && (
                  <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-md">
                    <Calendar className="h-4 w-4" />
                    <span className="font-medium">{new Date(blog.publishedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                  </div>
                )}
                {blog.author && (
                  <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-md">
                    <User className="h-4 w-4" />
                    <span className="font-medium">{blog.author}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-md">
                  <Clock className="h-4 w-4" />
                  <span className="font-medium">5 min read</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Article */}
      <article className={`${blog.featuredImageUrl ? 'py-10 -mt-10 relative z-10' : 'py-10'}`}>
        <div className="px-4 max-w-4xl mx-auto">
          {!blog.featuredImageUrl && (
            <div className="mb-8">
              <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4">
                {blog.title}
              </h1>
              {blog.publishedAt && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Calendar className="h-4 w-4" />
                  <span>{new Date(blog.publishedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                </div>
              )}
            </div>
          )}

          <div className="bg-white rounded-2xl shadow-xl p-6 md:p-10 mb-8">
            <div className="ck-content" dangerouslySetInnerHTML={{ __html: blog.content }} />
          </div>

          {tags.length > 0 && (
            <div className="bg-white rounded-2xl shadow-lg p-6 border border-gray-100 mb-4">
              <div className="flex items-center gap-2 mb-4">
                <Tag className="h-5 w-5 text-blue-600" />
                <h3 className="text-lg font-bold text-gray-900">Tags</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag, idx) => (
                  <span key={idx} className="bg-gray-100 text-gray-700 px-4 py-2 rounded-full text-sm font-medium">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          <section className="py-8 bg-gradient-to-br from-gray-50 to-blue-50 rounded-2xl">
            <div className="text-center px-4">
              <BookOpen className="h-10 w-10 text-blue-600 mx-auto mb-3" />
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Enjoyed this article?</h2>
              <p className="text-base text-gray-600">This is a preview. The live page will match this layout exactly.</p>
            </div>
          </section>
        </div>
      </article>
    </div>
  )
}


