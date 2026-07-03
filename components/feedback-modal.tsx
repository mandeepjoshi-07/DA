"use client"

import { useState, useRef } from "react"
import { formatToPrecision, CalculationType } from '@/lib/constants/decimal-precision'
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

import { MessageSquare, Send, CheckCircle, Upload, X, Image as ImageIcon, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { feedbackSchema } from "@/lib/validations/feedback.validation"

interface FeedbackModalProps {
  children: React.ReactNode
}

export function FeedbackModal({ children }: FeedbackModalProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [feedback, setFeedback] = useState("")
  const [category, setCategory] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [attachedImages, setAttachedImages] = useState<File[]>([])
  const [imagePreviews, setImagePreviews] = useState<string[]>([])
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({})
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Helper function to get field error
  const getFieldError = (field: string) => {
    return validationErrors[field]
  }

  // Helper function to clear field error
  const clearFieldError = (field: string) => {
    if (validationErrors[field]) {
      const newErrors = { ...validationErrors }
      delete newErrors[field]
      setValidationErrors(newErrors)
    }
  }

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    const validFiles = files.filter(file => {
      if (!file.type.startsWith('image/')) {
        toast.error("Please select only image files")
        return false
      }
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        toast.error("Please select images smaller than 5MB")
        return false
      }
      return true
    })

    if (attachedImages.length + validFiles.length > 3) {
      toast.error("You can attach maximum 3 images")
      return
    }

    setAttachedImages(prev => [...prev, ...validFiles])

    // Create preview URLs for valid files
    validFiles.forEach(file => {
      const reader = new FileReader()
      reader.onload = (e) => {
        if (e.target?.result) {
          setImagePreviews(prev => [...prev, e.target!.result as string])
        }
      }
      reader.readAsDataURL(file)
    })
  }

  const removeImage = (index: number) => {
    setAttachedImages(prev => prev.filter((_, i) => i !== index))
    setImagePreviews(prev => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = async () => {
    try {
      setIsSubmitting(true)

      // Validate with Zod schema
      const validatedData = feedbackSchema.parse({
        category: category || undefined,
        message: feedback,
        imageUrls: attachedImages.length > 0 ? [] : undefined, // Will be populated after upload
      })

      // Clear validation errors if validation passes
      setValidationErrors({})

      // Upload images if any
      let imageUrls: string[] = []
      if (attachedImages.length > 0) {
        const formData = new FormData()
        attachedImages.forEach((file, index) => {
          formData.append(`images`, file)
        })

        const uploadResponse = await fetch('/api/feedback/upload-images', {
          method: 'POST',
          body: formData,
        })

        const uploadResult = await uploadResponse.json()

        if (!uploadResponse.ok) {
          console.error('Image upload failed:', uploadResult)
          throw new Error(uploadResult.error || 'Failed to upload images')
        }

        if (!uploadResult.success || !uploadResult.imageUrls) {
          throw new Error('Image upload completed but no URLs returned')
        }

        imageUrls = uploadResult.imageUrls
        console.log('Images uploaded successfully:', imageUrls)
      }

      // Save feedback to database
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          category: validatedData.category,
          message: validatedData.message,
          imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        // Handle validation errors specifically
        if (result.details && Array.isArray(result.details)) {
          const errorMessages = result.details.map((detail: any) => detail.message).join(', ')
          throw new Error(`Validation error: ${errorMessages}`)
        }
        throw new Error(result.error || 'Failed to submit feedback')
      }

      if (result.success) {
        setIsSubmitted(true)
        toast.success("Your feedback has been submitted successfully!")

        // Reset form after 2 seconds
        setTimeout(() => {
          setIsSubmitted(false)
          setFeedback("")
          setCategory("")
          setAttachedImages([])
          setImagePreviews([])
          setIsOpen(false)
        }, 2000)
      } else {
        throw new Error(result.error || 'Failed to submit feedback')
      }

    } catch (error: any) {

      if (error.name === 'ZodError') {
        const fieldErrors: Record<string, string> = {}
        error.errors.forEach((err: any) => {
          const field = err.path.join('.')
          fieldErrors[field] = err.message
        })
        setValidationErrors(fieldErrors)

      } else {
        toast.error(error instanceof Error ? error.message : "Failed to submit feedback. Please try again.")
      }

    } finally {
      setIsSubmitting(false)
    }
  }

  const handleOpenChange = (open: boolean) => {
    if (!open && !isSubmitted) {
      // Clean up image previews to prevent memory leaks
      imagePreviews.forEach(url => {
        if (url.startsWith('blob:')) {
          URL.revokeObjectURL(url)
        }
      })
      setImagePreviews([])
      setAttachedImages([])
      setValidationErrors({})
      setIsOpen(false)
    } else if (open) {
      setIsOpen(true)
    }
  }

  if (isSubmitted) {
    return (
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 bg-green-100 rounded-full">
              <CheckCircle className="w-6 h-6 text-green-600" />
            </div>
            <DialogTitle className="text-center">Feedback Sent!</DialogTitle>
            <DialogDescription className="text-center">
              Thank you for your feedback. We'll review it and get back to you soon.
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md flex flex-col max-h-[90vh]">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            Send Feedback
          </DialogTitle>
          <DialogDescription>
            Help us improve Duct Architect by sharing your thoughts and suggestions.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="category">
                Category <span className="text-red-500">*</span>
              </Label>

              <Select
                value={category}
                onValueChange={(val) => {
                  setCategory(val)
                  clearFieldError('category')
                }}
              >
                <SelectTrigger id="category">
                  <SelectValue placeholder="Select feedback category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bug">🐛 Bug Report</SelectItem>
                  <SelectItem value="feature">💡 Feature Request</SelectItem>
                  <SelectItem value="improvement">⚡ Improvement</SelectItem>
                  <SelectItem value="ui-ux">🎨 UI/UX Feedback</SelectItem>
                  <SelectItem value="performance">⚡ Performance</SelectItem>
                  <SelectItem value="other">💬 Other</SelectItem>
                </SelectContent>
              </Select>

              {getFieldError('category') && (
                <p className="text-sm text-red-600 mt-1">
                  {getFieldError('category')}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="feedback">
              Your Feedback <span className="text-red-500">*</span>
            </Label>
            <Textarea
              id="feedback"
              placeholder="Please describe your feedback in detail..."
              value={feedback}
              onChange={(e) => {
                setFeedback(e.target.value)
                clearFieldError('message')
              }}
              rows={4}
              className={`resize-none ${getFieldError('message') ? 'border-red-500' : ''}`}
            />
            {getFieldError('message') && (
              <p className="text-sm text-red-600 mt-1">{getFieldError('message')}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Attach Images (Optional)</Label>
            <div className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageUpload}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={attachedImages.length >= 3}
                className="w-full"
              >
                <Upload className="w-4 h-4 mr-2" />
                {attachedImages.length >= 3 ? 'Maximum 3 images' : 'Upload Images (Max 3)'}
              </Button>
              {attachedImages.length > 0 && (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Attached images ({attachedImages.length}/3):
                  </p>
                  <div className="grid grid-cols-1 gap-3">
                    {attachedImages.map((file, index) => (
                      <div key={index} className="border rounded-lg p-3 space-y-2">
                        {imagePreviews[index] && (
                          <div className="relative">
                            <img
                              src={imagePreviews[index]}
                              alt={`Preview ${index + 1}`}
                              className="w-full h-32 object-cover rounded-md border"
                            />
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              onClick={() => removeImage(index)}
                              className="absolute top-2 right-2 h-6 w-6 p-0"
                            >
                              <X className="w-3 h-3" />
                            </Button>
                          </div>
                        )}
                        <div className="flex items-center gap-2 text-sm">
                          <ImageIcon className="w-4 h-4 text-muted-foreground" />
                          <span className="truncate flex-1">{file.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {formatToPrecision(file.size / 1024 / 1024, CalculationType.GENERAL)} MB
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="flex-shrink-0 pt-2 border-t">
          <Button
            variant="outline"
            onClick={() => setIsOpen(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <Send className="w-4 h-4 mr-2" />
                Send Feedback
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog >
  )
}
