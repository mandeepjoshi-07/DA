"use client"

import { useState, useEffect } from 'react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { RichTextEditor } from './rich-text-editor'
import { MediaUploadModal } from './media-upload-modal'
import { CategoryManager } from './category-manager'
import { TagInput } from './tag-input'
import { SEOFields } from './seo-fields'
import { ImageIcon, Trash, X, Calendar } from 'lucide-react'
import { usePreferences } from "@/lib/contexts/preferences-context"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DatePicker } from "@/components/ui/date-picker"

const strToDate = (s: string | null | undefined) => s ? new Date(s + "T12:00:00") : undefined
const dateToStr = (d: Date | undefined) => d ? d.toISOString().split("T")[0] : ""
import { BlogPublicPreview } from '@/components/blog/BlogPublicPreview'

interface BlogFormProps {
  initialData?: any
  onSubmit: (data: any, status: 'draft' | 'published') => Promise<void>
  isLoading?: boolean
}

export function BlogForm({ initialData, onSubmit, isLoading }: BlogFormProps) {
  const { getDatePlaceholder } = usePreferences()
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [excerpt, setExcerpt] = useState('')
  const [featuredImageUrl, setFeaturedImageUrl] = useState('')
  const [categories, setCategories] = useState<string[]>([])
  const [tags, setTags] = useState<string[]>([])
  const [metaTitle, setMetaTitle] = useState('')
  const [metaDescription, setMetaDescription] = useState('')
  const [metaKeywords, setMetaKeywords] = useState('')
  const [structuredData, setStructuredData] = useState<any>(null)
  // Set default publish date to today for new blogs
  const [publishedAt, setPublishedAt] = useState<string>(() => {
    if (initialData?.publishedAt) {
      return new Date(initialData.publishedAt).toISOString().split('T')[0]
    }
    return new Date().toISOString().split('T')[0]
  })
  const [showImageModal, setShowImageModal] = useState(false)
  const [showVideoModal, setShowVideoModal] = useState(false)
  const [isSubmittingDraft, setIsSubmittingDraft] = useState(false)
  const [isSubmittingPublish, setIsSubmittingPublish] = useState(false)
  const [validationError, setValidationError] = useState<string>('')
  const [showPreview, setShowPreview] = useState(false)

  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title || '')
      setContent(initialData.content || '')
      setExcerpt(initialData.excerpt || '')
      setFeaturedImageUrl(initialData.featuredImageUrl || '')

      // Handle categories - could be array or JSON string
      let categoriesData = initialData.categories || []
      if (typeof categoriesData === 'string') {
        try {
          categoriesData = JSON.parse(categoriesData)
        } catch {
          categoriesData = []
        }
      }
      setCategories(Array.isArray(categoriesData) ? categoriesData : [])

      // Handle tags - could be array or JSON string
      let tagsData = initialData.tags || []
      if (typeof tagsData === 'string') {
        try {
          tagsData = JSON.parse(tagsData)
        } catch {
          tagsData = []
        }
      }
      setTags(Array.isArray(tagsData) ? tagsData : [])

      setMetaTitle(initialData.metaTitle || '')
      setMetaDescription(initialData.metaDescription || '')
      setMetaKeywords(initialData.metaKeywords || '')
      setStructuredData(initialData.structuredData || null)
      
      // Set published date if it exists (format for date input: YYYY-MM-DD)
      if (initialData.publishedAt) {
        const date = new Date(initialData.publishedAt)
        setPublishedAt(date.toISOString().split('T')[0])
      } else {
        setPublishedAt('')
      }
    }
  }, [initialData])

  const generateSlug = (text: string) => {
    let slug = text.toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
    
    // Ensure slug doesn't exceed 191 characters (VARCHAR limit)
    if (slug.length > 191) {
      slug = slug.substring(0, 191).replace(/-+$/, '')
    }
    
    return slug
  }

  const validateForm = (status: 'draft' | 'published'): boolean => {
    setValidationError('')

    // Skip validation for drafts
    if (status === 'draft') {
      // Even for drafts, check length limits if title is provided
      if (title && title.length > 191) {
        setValidationError('Title must be 191 characters or less')
        return false
      }
      return true
    }

    // Validate for published posts
    if (!title.trim()) {
      setValidationError('Title is required')
      return false
    }

    if (title.length > 191) {
      setValidationError('Title must be 191 characters or less')
      return false
    }

    if (!content.trim() || content.trim() === '<p></p>') {
      setValidationError('Content is required')
      return false
    }

    // Validate published date is required when publishing
    if (!publishedAt || !publishedAt.trim()) {
      setValidationError('Publish date is required')
      return false
    }

    // Validate metaTitle length if provided (also VARCHAR(191))
    if (metaTitle && metaTitle.length > 191) {
      setValidationError('Meta Title must be 191 characters or less')
      return false
    }

    return true
  }

  // Check if form is completely empty
  const isFormEmpty = () => {
    const hasContent = content.trim() && content.trim() !== '<p></p>' && content.trim() !== '<p><br></p>'
    return !title.trim() && 
           !hasContent && 
           !excerpt.trim() && 
           !featuredImageUrl.trim() && 
           categories.length === 0 && 
           tags.length === 0 &&
           !metaTitle.trim() &&
           !metaDescription.trim() &&
           !metaKeywords.trim() &&
           !structuredData
  }

  const handleSubmit = async (status: 'draft' | 'published') => {
    // Only validate when publishing
    if (status === 'published' && !validateForm(status)) {
      return
    }

    // For drafts, check if form is completely empty
    if (status === 'draft' && isFormEmpty()) {
      setValidationError('Please fill in at least one field before saving as draft')
      return
    }

    const data = {
      title: title || '', // Allow empty title for drafts
      slug: title ? generateSlug(title) : '',
      content: content || '', // Allow empty content for drafts
      excerpt,
      featuredImageUrl,
      categories,
      tags,
      metaTitle,
      metaDescription,
      metaKeywords,
      structuredData,
      status,
      publishedAt: status === 'published' && publishedAt ? new Date(publishedAt).toISOString() : null
    }

    try {
      if (status === 'draft') {
        setIsSubmittingDraft(true)
      } else {
        setIsSubmittingPublish(true)
      }

      await onSubmit(data, status)
    } finally {
      setIsSubmittingDraft(false)
      setIsSubmittingPublish(false)
    }
  }

  const handleMediaUpload = (url: string, type: 'image' | 'video') => {
    // Here you would integrate with the editor to insert the media
    // For now, we'll just handle featured images
    if (type === 'image') {
      setFeaturedImageUrl(url)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Basic Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title <span className="text-red-500">*</span></Label>
            <Input
              id="title"
              placeholder="Enter blog title (max 191 characters)"
              value={title}
              onChange={(e) => {
                const newTitle = e.target.value
                if (newTitle.length <= 191) {
                  setTitle(newTitle)
                }
              }}
              maxLength={191}
              required
            />
            {title.length > 0 && (
              <p className={`text-xs ${title.length > 191 ? 'text-red-500' : title.length > 170 ? 'text-yellow-600' : 'text-gray-500'}`}>
                {title.length} / 191 characters
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="excerpt">Excerpt</Label>
            <Textarea
              id="excerpt"
              placeholder="Brief description of the blog post"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label>Featured Image</Label>
            <div className="space-y-3">
              {featuredImageUrl ? (
                <div className="relative inline-block group">
                  <div className="relative rounded-lg overflow-hidden border-2 border-gray-200">
                    <img
                      src={featuredImageUrl}
                      alt="Featured"
                      className="w-full h-48 object-cover max-w-md"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                      <div className="opacity-0 group-hover:opacity-100 flex gap-2 transition-opacity">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setShowImageModal(true)}
                          className="bg-white/90 hover:bg-white"
                        >
                          <ImageIcon className="h-4 w-4" />

                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => setFeaturedImageUrl('')}
                          className="bg-red-600/90 hover:bg-red-700"
                        >
                          <Trash className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-gray-400 transition-colors">
                  <ImageIcon className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                  <p className="text-sm text-gray-600 mb-2">No featured image selected</p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowImageModal(true)}
                  >
                    <ImageIcon className="h-4 w-4 mr-2" />
                    Upload Featured Image
                  </Button>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Content <span className="text-red-500">*</span></CardTitle>
        </CardHeader>
        <CardContent>
          <RichTextEditor
            content={content}
            onChange={setContent}
          />
          {validationError && validationError.includes('Content') && (
            <p className="text-sm text-red-500 mt-2">{validationError}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Organization</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <CategoryManager
            categories={categories}
            onChange={setCategories}
          />
          <TagInput
            tags={tags}
            onChange={setTags}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Publishing Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="publishedAt">
              Publish Date ({getDatePlaceholder()}) <span className="text-red-500">*</span>
            </Label>
            <DatePicker
              value={strToDate(publishedAt)}
              onChange={(d) => setPublishedAt(dateToStr(d))}
              className="w-full"
            />
            <p className="text-xs text-muted-foreground">
              Select the date when this blog post should be published
            </p>
            {validationError && validationError.includes('Publish date') && (
              <p className="text-sm text-red-500">{validationError}</p>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>SEO Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <SEOFields
            metaTitle={metaTitle}
            metaDescription={metaDescription}
            metaKeywords={metaKeywords}
            structuredData={structuredData}
            onTitleChange={setMetaTitle}
            onDescriptionChange={setMetaDescription}
            onKeywordsChange={setMetaKeywords}
            onStructuredDataChange={setStructuredData}
          />
        </CardContent>
      </Card>

      {validationError && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-600">{validationError}</p>
        </div>
      )}

      <div className="flex justify-end gap-4">
        <Button
          type="button"
          variant="secondary"
          onClick={() => setShowPreview(true)}
          disabled={!title || !content}
        >
          Preview
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => handleSubmit('draft')}
          disabled={isSubmittingDraft || isSubmittingPublish || isFormEmpty()}
        >
          {isSubmittingDraft ? 'Saving...' : 'Save as Draft'}
        </Button>
        <Button
          type="button"
          onClick={() => handleSubmit('published')}
          disabled={isSubmittingDraft || isSubmittingPublish || !title || !content || !publishedAt}
        >
          {isSubmittingPublish ? 'Publishing...' : 'Publish'}
        </Button>
      </div>

      <MediaUploadModal
        isOpen={showImageModal}
        onClose={() => setShowImageModal(false)}
        onUpload={handleMediaUpload}
        mediaType="image"
      />

      {/* Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-6xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-2">
            <DialogTitle>Preview</DialogTitle>
          </DialogHeader>
          <div className="max-h-[80vh] overflow-y-auto">
            <BlogPublicPreview
              blog={{
                title,
                slug: generateSlug(title),
                content,
                excerpt,
                featuredImageUrl,
                categories,
                tags,
                publishedAt: new Date().toISOString(),
                author: 'Dr. Rajesh Rolen',
              }}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

