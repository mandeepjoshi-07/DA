"use client"

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { BlogForm } from '@/components/super-admin/blogs/blog-form'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

export default function EditBlogPage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string
  const [blog, setBlog] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchBlog = async () => {
      try {
        const response = await fetch(`/api/super-admin/blogs/${id}`)
        const data = await response.json()

        if (data.success) {
          setBlog(data.data)
        } else {
          toast.error(data.error || 'Failed to fetch blog')
          router.push('/super-admin/blogs')
        }
      } catch (error) {
        console.error('Error fetching blog:', error)
        toast.error('Failed to fetch blog')
        router.push('/super-admin/blogs')
      } finally {
        setLoading(false)
      }
    }

    fetchBlog()
  }, [id, router])

  const handleSubmit = async (data: any, status: 'draft' | 'published') => {
    setIsLoading(true)

    try {
      const response = await fetch(`/api/super-admin/blogs/${id}/update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      })

      const result = await response.json()

      if (result.success) {
        toast.success(result.message || 'Blog updated successfully')
        router.push('/super-admin/blogs')
      } else {
        toast.error(result.error || 'Failed to update blog')
      }
    } catch (error) {
      console.error('Error updating blog:', error)
      toast.error('Failed to update blog')
    } finally {
      setIsLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.back()}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold">Edit Blog</h1>
        </div>
      </div>

      {blog && (
        <BlogForm
          initialData={blog}
          onSubmit={handleSubmit}
          isLoading={isLoading}
        />
      )}
    </div>
  )
}

