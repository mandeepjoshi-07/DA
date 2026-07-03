"use client"

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { BlogForm } from '@/components/super-admin/blogs/blog-form'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

export default function CreateBlogPage() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (data: any, status: 'draft' | 'published') => {
    setIsLoading(true)

    try {
      const response = await fetch('/api/super-admin/blogs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      })

      const result = await response.json()

      if (result.success) {
        toast.success(result.message || 'Blog created successfully')
        router.push('/super-admin/blogs')
      } else {
        toast.error(result.error || 'Failed to create blog')
      }
    } catch (error) {
      console.error('Error creating blog:', error)
      toast.error('Failed to create blog')
    } finally {
      setIsLoading(false)
    }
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
          <h1 className="text-3xl font-bold">Create New Blog</h1>
          <p className="text-muted-foreground">
            Write and publish your blog post
          </p>
        </div>
      </div>

      <BlogForm onSubmit={handleSubmit} isLoading={isLoading} />
    </div>
  )
}

