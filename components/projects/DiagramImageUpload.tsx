"use client"

import { useState, useRef } from "react"
import { formatToPrecision, CalculationType } from '@/lib/constants/decimal-precision'
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Upload, X, Image, AlertCircle, CheckCircle } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { useFormatting } from "@/lib/hooks/use-formatting"

interface DiagramImageUploadProps {
  projectId: string
  stageId: string
  onUploadSuccess?: () => void
  children: React.ReactNode
}

interface UploadedImage {
  id: string
  fileName: string
  originalName: string
  fileType: string
  fileSize: number
  uploadedBy: {
    firstName: string
    lastName: string
  }
  createdAt: string
  imageData?: string // Base64 data for preview
}

export function DiagramImageUpload({ projectId, stageId, onUploadSuccess, children }: DiagramImageUploadProps) {
  const { formatCurrency, formatDate } = useFormatting()
  const [isOpen, setIsOpen] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [uploadedImages, setUploadedImages] = useState<UploadedImage[]>([])
  const [isLoadingImages, setIsLoadingImages] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const allowedImageTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/svg+xml"
  ]

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat(formatToPrecision(bytes / Math.pow(k, i), CalculationType.GENERAL)) + " " + sizes[i]
  }

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    const validFiles: File[] = []
    const invalidFiles: string[] = []

    files.forEach(file => {
      if (allowedImageTypes.includes(file.type)) {
        if (file.size <= 5 * 1024 * 1024) { // 5MB limit for images
          validFiles.push(file)
        } else {
          invalidFiles.push(`${file.name} (too large - max 5MB)`)
        }
      } else {
        invalidFiles.push(`${file.name} (only images allowed)`)
      }
    })

    if (invalidFiles.length > 0) {
      toast.error(`Some files were rejected: ${invalidFiles.join(", ")}`)
    }

    setSelectedFiles(prev => [...prev, ...validFiles])
  }

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index))
  }

  const handleUpload = async () => {
    if (selectedFiles.length === 0) {
      toast.error("Please select at least one image to upload")
      return
    }

    setIsUploading(true)
    setUploadProgress(0)

    try {
      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i]

        // Create base64 preview
        const reader = new FileReader()
        const imageData = await new Promise<string>((resolve) => {
          reader.onload = () => resolve(reader.result as string)
          reader.readAsDataURL(file)
        })

        // Convert file to base64 for database storage
        const base64Data = await new Promise<string>((resolve) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result as string)
          reader.readAsDataURL(file)
        })

        const formData = new FormData()
        formData.append("file", file)
        formData.append("stageId", stageId)
        formData.append("saveToDatabase", "true") // Flag to save to database instead of file system

        const response = await fetch(`/api/projects/${projectId}/files`, {
          method: "POST",
          body: formData,
        })

        if (!response.ok) {
          const error = await response.json()
          throw new Error(error.error || "Upload failed")
        }

        const result = await response.json()

        // Add image data for preview
        const uploadedImage: UploadedImage = {
          ...result.data,
          imageData
        }

        setUploadedImages(prev => [uploadedImage, ...prev])

        // Update progress
        setUploadProgress(((i + 1) / selectedFiles.length) * 100)
      }

      toast.success(`${selectedFiles.length} image(s) uploaded successfully`)
      setSelectedFiles([])
      onUploadSuccess?.()
    } catch (error) {
      console.error("Upload error:", error)
      toast.error(error instanceof Error ? error.message : "Upload failed")
    } finally {
      setIsUploading(false)
      setUploadProgress(0)
    }
  }

  const loadUploadedImages = async () => {
    setIsLoadingImages(true)
    try {
      const response = await fetch(`/api/projects/${projectId}/files?stageId=${stageId}`)
      if (response.ok) {
        const data = await response.json()
        setUploadedImages(data.data || [])
      }
    } catch (error) {
      console.error("Error loading images:", error)
      toast.error("Failed to load images")
    } finally {
      setIsLoadingImages(false)
    }
  }

  const handleDownload = async (fileId: string, fileName: string) => {
    try {
      const response = await fetch(`/api/projects/${projectId}/files/${fileId}`)
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = fileName
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        toast.error("Failed to download image")
      }
    } catch (error) {
      console.error("Download error:", error)
      toast.error("Failed to download image")
    }
  }

  const handleDelete = async (fileId: string) => {
    try {
      const response = await fetch(`/api/projects/${projectId}/files/delete`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fileId: fileId,
        }),
      })

      if (response.ok) {
        toast.success("Image deleted successfully")
        setUploadedImages(prev => prev.filter(img => img.id !== fileId))
        onUploadSuccess?.()
      } else {
        toast.error("Failed to delete image")
      }
    } catch (error) {
      console.error("Delete error:", error)
      toast.error("Failed to delete image")
    }
  }

  const handleView = (image: UploadedImage) => {
    if (image.imageData) {
      const newWindow = window.open()
      if (newWindow) {
        newWindow.document.write(`
          <html>
            <head><title>${image.originalName}</title></head>
            <body style="margin:0; padding:20px; text-align:center; background:#f5f5f5;">
              <img src="${image.imageData}" style="max-width:100%; max-height:90vh; object-fit:contain;" alt="${image.originalName}" />
              <p style="margin-top:10px; color:#666;">${image.originalName}</p>
            </body>
          </html>
        `)
      }
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Upload Diagram Images</DialogTitle>
          <DialogDescription>
            Upload project diagrams and technical drawings. Only image files are allowed (JPG, PNG, SVG).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* File Upload */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Select Images</Label>
              <div
                className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-gray-400 transition-colors cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="mx-auto h-12 w-12 text-gray-400" />
                <p className="mt-2 text-sm text-gray-600">
                  Click to upload or drag and drop images here
                </p>
                <p className="text-xs text-gray-500">
                  JPG, PNG, SVG only (max 5MB each)
                </p>
              </div>
              <Input
                ref={fileInputRef}
                type="file"
                multiple
                accept={allowedImageTypes.join(",")}
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>

            {/* Upload Progress */}
            {isUploading && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>Uploading images...</span>
                  <span>{Math.round(uploadProgress)}%</span>
                </div>
                <Progress value={uploadProgress} className="w-full" />
              </div>
            )}

            {/* Selected Files */}
            {selectedFiles.length > 0 && (
              <div className="space-y-2">
                <Label>Selected Images ({selectedFiles.length})</Label>
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {selectedFiles.map((file, index) => (
                    <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                      <div className="flex items-center gap-2">
                        <Image className="h-4 w-4 text-blue-500" />
                        <span className="text-sm font-medium">{file.name}</span>
                        <span className="text-xs text-gray-500">({formatFileSize(file.size)})</span>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeFile(index)}
                        className="h-6 w-6 p-0"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
                <Button
                  onClick={handleUpload}
                  disabled={isUploading}
                  className="w-full"
                >
                  {isUploading ? "Uploading..." : `Upload ${selectedFiles.length} image(s)`}
                </Button>
              </div>
            )}
          </div>

          {/* Uploaded Images */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Uploaded Images</Label>
              <Button
                variant="outline"
                size="sm"
                onClick={loadUploadedImages}
                disabled={isLoadingImages}
              >
                {isLoadingImages ? "Loading..." : "Refresh"}
              </Button>
            </div>

            {isLoadingImages ? (
              <div className="text-center py-4 text-gray-500">Loading images...</div>
            ) : uploadedImages.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Image className="mx-auto h-12 w-12 text-gray-300 mb-4" />
                <p>No images uploaded yet</p>
                <p className="text-sm text-gray-400">Upload diagram images to get started</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {uploadedImages.map((image) => (
                  <div key={image.id} className="border rounded-lg overflow-hidden hover:shadow-md transition-shadow">
                    {/* Image Preview */}
                    <div className="aspect-video bg-gray-100 relative group">
                      {image.imageData ? (
                        <img
                          src={image.imageData}
                          alt={image.originalName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex items-center justify-center h-full">
                          <Image className="h-8 w-8 text-gray-400" />
                        </div>
                      )}

                      {/* Overlay Actions */}
                      <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 transition-all duration-200 flex items-center justify-center opacity-0 group-hover:opacity-100">
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => handleView(image)}
                            className="bg-white text-black hover:bg-gray-100"
                          >
                            View
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => handleDownload(image.id, image.originalName)}
                            className="bg-white text-black hover:bg-gray-100"
                          >
                            Download
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => handleDelete(image.id)}
                            className="bg-red-500 text-white hover:bg-red-600"
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/* Image Info */}
                    <div className="p-3">
                      <p className="text-sm font-medium text-gray-900 truncate" title={image.originalName}>
                        {image.originalName}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatFileSize(image.fileSize)} •
                        By {image?.uploadedBy?.firstName} {image?.uploadedBy?.lastName}
                      </p>
                      <p className="text-xs text-gray-400">
                        {formatDate(new Date(image.createdAt))}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
