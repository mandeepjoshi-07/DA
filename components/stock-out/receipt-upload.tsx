"use client"

import { useState, useRef } from "react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import {
  Upload,
  File,
  FileText,
  Image,
  X,
  Loader2,
} from "lucide-react"

interface ReceiptFile {
  id?: string
  file?: File
  originalName: string
  fileName?: string
  fileType: string
  fileSize: number
  filePath?: string
  createdAt?: string
  uploadedBy?: {
    id: string
    firstName: string
    lastName: string
  }
}

interface ReceiptUploadProps {
  stockOutId?: string
  onFilesSelected?: (files: File[]) => void
  onFileRemoved?: (index: number) => void
  onFileUploaded?: (file: ReceiptFile) => void
  onFileDeleted?: (fileId: string) => void
  existingFiles?: ReceiptFile[]
  disabled?: boolean
}

const ALLOWED_FILE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf']
const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB

const getFileIcon = (fileType: string) => {
  if (fileType.startsWith('image/')) {
    return <Image className="h-4 w-4 text-blue-500" />
  } else if (fileType === 'application/pdf') {
    return <FileText className="h-4 w-4 text-red-500" />
  } else {
    return <File className="h-4 w-4 text-gray-500" />
  }
}

const formatFileSize = (bytes: number) => {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

export function ReceiptUpload({
  stockOutId,
  onFilesSelected,
  onFileRemoved,
  onFileUploaded,
  onFileDeleted,
  existingFiles = [],
  disabled = false,
}: ReceiptUploadProps) {
  const { formatDate } = useFormatting()
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [errors, setErrors] = useState<Record<number, string>>({})
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = () => {
    if (disabled) return
    fileInputRef.current?.click()
  }

  const validateFile = (file: File, index: number): boolean => {
    // Validate file type
    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      const error = "Only JPG, PNG or PDF files are allowed."
      setErrors((prev) => ({ ...prev, [index]: error }))
      toast.error(error)
      return false
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      const error = "File size exceeds the allowed limit of 5 MB."
      setErrors((prev) => ({ ...prev, [index]: error }))
      toast.error(error)
      return false
    }

    // Clear error if validation passes
    setErrors((prev) => {
      const newErrors = { ...prev }
      delete newErrors[index]
      return newErrors
    })

    return true
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    if (files.length === 0) return

    const validFiles: File[] = []
    files.forEach((file, index) => {
      if (validateFile(file, selectedFiles.length + index)) {
        validFiles.push(file)
      }
    })

    if (validFiles.length > 0) {
      const newFiles = [...selectedFiles, ...validFiles]
      setSelectedFiles(newFiles)
      onFilesSelected?.(validFiles)
    }

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleRemoveFile = (index: number) => {
    if (disabled) return
    const newFiles = selectedFiles.filter((_, i) => i !== index)
    setSelectedFiles(newFiles)
    onFileRemoved?.(index)
    
    // Clear error for this file
    setErrors((prev) => {
      const newErrors = { ...prev }
      delete newErrors[index]
      return newErrors
    })
  }

  const handleRemoveExistingFile = async (fileId: string) => {
    if (disabled || !stockOutId) return

    if (!confirm("Are you sure you want to delete this receipt?")) {
      return
    }

    try {
      const token = localStorage.getItem("authToken") || localStorage.getItem("workerToken")
      const response = await fetch(`/api/stock-out/${stockOutId}/receipts/${fileId}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = await response.json()

      if (data.success) {
        onFileDeleted?.(fileId)
        toast.success("Receipt deleted successfully")
      } else {
        throw new Error(data.error || "Delete failed")
      }
    } catch (error: any) {
      console.error("Delete error:", error)
      toast.error(error.message || "Failed to delete receipt")
    }
  }

  const uploadFiles = async () => {
    if (!stockOutId || selectedFiles.length === 0) {
      toast.error("Please select files to upload")
      return
    }

    setUploading(true)
    setUploadProgress(0)

    try {
      const formData = new FormData()
      selectedFiles.forEach((file) => {
        formData.append('files', file)
      })

      const token = localStorage.getItem("authToken") || localStorage.getItem("workerToken")
      const response = await fetch(`/api/stock-out/${stockOutId}/receipts`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = await response.json()

      if (data.success) {
        // Call onFileUploaded for each uploaded file
        if (data.data && Array.isArray(data.data)) {
          data.data.forEach((file: ReceiptFile) => {
            onFileUploaded?.(file)
          })
        }
        toast.success(data.message || "Files uploaded successfully")
        setSelectedFiles([])
        setUploadProgress(100)
      } else {
        throw new Error(data.error || "Upload failed")
      }
    } catch (error: any) {
      console.error("Upload error:", error)
      toast.error(error.message || "Could not upload the file. Please try again.")
    } finally {
      setUploading(false)
      setUploadProgress(0)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="text-sm font-medium">
          Upload receipt/proof (optional)
        </label>
        <p className="text-xs text-muted-foreground mt-1">
          Allowed: JPG, PNG, PDF (Max 5MB per file)
        </p>
      </div>

      {/* File Input */}
      <div className="flex items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.pdf"
          onChange={handleFileChange}
          className="hidden"
          disabled={disabled || uploading}
        />
        <Button
          type="button"
          variant="outline"
          onClick={handleFileSelect}
          disabled={disabled || uploading}
          className="flex items-center gap-2"
        >
          <Upload className="h-4 w-4" />
          Select Files
        </Button>
        {selectedFiles.length > 0 && stockOutId && (
          <Button
            type="button"
            onClick={uploadFiles}
            disabled={disabled || uploading}
            className="flex items-center gap-2"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Upload {selectedFiles.length} file(s)
              </>
            )}
          </Button>
        )}
      </div>

      {/* Upload Progress */}
      {uploading && (
        <div className="space-y-2">
          <Progress value={uploadProgress} />
          <p className="text-xs text-muted-foreground">
            Uploading files...
          </p>
        </div>
      )}

      {/* Selected Files (not yet uploaded) */}
      {selectedFiles.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Selected Files:</p>
          <div className="space-y-2">
            {selectedFiles.map((file, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-2 border rounded-md bg-muted/50"
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  {getFileIcon(file.type)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatFileSize(file.size)}
                    </p>
                  </div>
                </div>
                {errors[index] && (
                  <Badge variant="destructive" className="mr-2">
                    {errors[index]}
                  </Badge>
                )}
                {!stockOutId && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveFile(index)}
                    disabled={disabled}
                    className="ml-2"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Existing Files (already uploaded) */}
      {existingFiles && existingFiles.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Uploaded Receipts:</p>
          <div className="space-y-2">
            {existingFiles.map((file) => (
              <div
                key={file.id}
                className="flex items-center justify-between p-2 border rounded-md"
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  {getFileIcon(file.fileType)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {file.originalName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatFileSize(file.fileSize)}
                      {file.createdAt && (
                        <> • {formatDate(file.createdAt)}</>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {file.filePath && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => window.open(file.filePath, '_blank')}
                      disabled={disabled}
                    >
                      <FileText className="h-4 w-4" />
                    </Button>
                  )}
                  {stockOutId && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => file.id && handleRemoveExistingFile(file.id)}
                      disabled={disabled}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

