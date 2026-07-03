"use client"

import { useState, useRef, useEffect } from "react"
import { formatToPrecision, CalculationType } from '@/lib/constants/decimal-precision'
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { ConfirmDialog } from "@/components/common/ConfirmDialog"
import { Loader2 } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Upload, X, File, Image, FileText, FileSpreadsheet, AlertCircle, CheckCircle } from "lucide-react"
import { toast } from "sonner"
import { useFormatting } from "@/lib/hooks/use-formatting"

interface DiagramFileUploadProps {
  projectId: string
  stageId: string
  stageTitle?: string
  onUploadSuccess?: () => void
  children: React.ReactNode
}

interface UploadedFile {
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
  fileData?: string // Base64 data for preview
}

export function DiagramFileUpload({ projectId, stageId, stageTitle, onUploadSuccess, children }: DiagramFileUploadProps) {
  const { formatDate } = useFormatting()
  const [isOpen, setIsOpen] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([])
  const [isLoadingFiles, setIsLoadingFiles] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const allowedTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/svg+xml",
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // Excel
    "application/vnd.ms-excel", // Excel
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // Word
    "application/msword", // Word
    "application/acad", // DWG
    "application/x-acad",
    "application/autocad_dwg",
    "image/vnd.dwg",
    "drawing/dwg",
  ]

  const isDwgFile = (file: File) => file.name.toLowerCase().endsWith('.dwg')

  const getFileIcon = (fileType: string) => {
    if (fileType.startsWith("image/")) return <Image className="h-4 w-4" />
    if (fileType === "application/pdf") return <FileText className="h-4 w-4" />
    if (fileType.includes("spreadsheet") || fileType.includes("excel")) return <FileSpreadsheet className="h-4 w-4" />
    if (fileType.includes("word")) return <FileText className="h-4 w-4" />
    return <File className="h-4 w-4" />
  }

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
      if (allowedTypes.includes(file.type) || isDwgFile(file)) {
        if (file.size <= 10 * 1024 * 1024) { // 10MB limit
          validFiles.push(file)
        } else {
          invalidFiles.push(`${file.name} (too large - max 10MB)`)
        }
      } else {
        invalidFiles.push(`${file.name} (invalid type)`)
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
      toast.error("Please select at least one file to upload")
      return
    }

    setIsUploading(true)
    setUploadProgress(0)

    try {
      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i]

        // Create base64 preview for images only
        let fileData: string | undefined
        if (file.type.startsWith("image/")) {
          const reader = new FileReader()
          fileData = await new Promise<string>((resolve) => {
            reader.onload = () => resolve(reader.result as string)
            reader.readAsDataURL(file)
          })
        }

        const formData = new FormData()
        formData.append("file", file)
        formData.append("stageId", stageId)
        formData.append("saveToDatabase", "true")

        const response = await fetch(`/api/projects/${projectId}/files`, {
          method: "POST",
          body: formData,
        })

        if (!response.ok) {
          const error = await response.json()
          throw new Error(error.error || "Upload failed")
        }

        const result = await response.json()

        // Add file data for preview
        const uploadedFile: UploadedFile = {
          ...result.data,
          fileData
        }

        setUploadedFiles(prev => [uploadedFile, ...prev])

        // Update progress
        setUploadProgress(((i + 1) / selectedFiles.length) * 100)
      }

      toast.success(`${selectedFiles.length} file(s) uploaded successfully`)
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

  const loadUploadedFiles = async () => {
    setIsLoadingFiles(true)
    try {
      const response = await fetch(`/api/projects/${projectId}/files?stageId=${stageId}`)
      if (response.ok) {
        const data = await response.json()
        setUploadedFiles(data.data || [])
      }
    } catch (error) {
      console.error("Error loading files:", error)
      toast.error("Failed to load files")
    } finally {
      setIsLoadingFiles(false)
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
        toast.error("Failed to download file")
      }
    } catch (error) {
      console.error("Download error:", error)
      toast.error("Failed to download file")
    }
  }

  const handleDelete = (fileId: string) => {
    setPendingDeleteId(fileId)
    setConfirmDeleteOpen(true)
  }

  const confirmDelete = async () => {
    if (!pendingDeleteId) return
    setDeleting(true)
    try {
      const response = await fetch(`/api/projects/${projectId}/files/delete`, {
        method: "POST",
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fileId: pendingDeleteId
        })
      })

      if (response.ok) {
        toast.success("File deleted successfully")
        setUploadedFiles(prev => prev.filter(file => file.id !== pendingDeleteId))
        onUploadSuccess?.()
      } else {
        toast.error("Failed to delete file")
      }
    } catch (error) {
      console.error("Delete error:", error)
      toast.error("Failed to delete file")
    } finally {
      setDeleting(false)
      setConfirmDeleteOpen(false)
      setPendingDeleteId(null)
    }
  }

  const handleView = (file: any) => {
    if (file.fileType.startsWith("image/")) {
      // Open image in new window using API endpoint
      const newWindow = window.open()
      if (newWindow) {
        newWindow.document.write(`
          <html>
            <head><title>${file.originalName}</title></head>
            <body style="margin:0; padding:20px; text-align:center; background:#f5f5f5;">
              <img src="/api/projects/${projectId}/files/${file.id}?preview=true&stageId=${stageId}" style="max-width:100%; max-height:90vh; object-fit:contain;" alt="${file.originalName}" />
              <p style="margin-top:10px; color:#666;">${file.originalName}</p>
            </body>
          </html>
        `)
      }
    } else {
      // Open other files in new tab
      window.open(`/api/projects/${projectId}/files/${file.id}?preview=true&stageId=${stageId}`, '_blank')
    }
  }

  const isImageFile = (fileType: string) => {
    return fileType.startsWith("image/")
  }

  const isPdfFile = (fileType: string) => {
    return fileType === "application/pdf"
  }

  const canPreview = (fileType: string) => {
    return isImageFile(fileType) || isPdfFile(fileType)
  }

  useEffect(() => {
    if (isOpen) {
      loadUploadedFiles()
    }
  }, [isOpen, stageId])

  return (
    <>
      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => { if (!deleting) { setConfirmDeleteOpen(false); setPendingDeleteId(null) } }}
        onConfirm={confirmDelete}
        title="Delete File"
        description="Are you sure you want to delete this file? This action cannot be undone."
        confirmLabel="Delete"
        variant="destructive"
        loading={deleting}
      />

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          {children}
        </DialogTrigger>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle> {stageTitle === "Diagram" ? "Upload Diagram Files" : "Upload Files"}</DialogTitle>
            <DialogDescription>
              {stageTitle === "Diagram" ?
                "Upload project diagrams, documents, and reference files. Supported formats: Images (JPG, PNG, SVG), PDF, Excel, Word, DWG documents."
                : "Upload files and documents to get started. Supported formats: Images (JPG, PNG, SVG), PDF, Excel, Word, DWG documents."
              }
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            {/* File Upload */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Select Files</Label>
                <div
                  className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-gray-400 transition-colors cursor-pointer"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="mx-auto h-12 w-12 text-gray-400" />
                  <p className="mt-2 text-sm text-gray-600">
                    Click to upload or drag and drop files here
                  </p>
                  <p className="text-xs text-gray-500">
                    Images, PDF, Excel, Word documents (max 10MB each)
                  </p>
                </div>
                <Input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={allowedTypes.join(",") + ",.dwg"}
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </div>

              {/* Upload Progress */}
              {isUploading && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Uploading files...</span>
                    <span>{Math.round(uploadProgress)}%</span>
                  </div>
                  <Progress value={uploadProgress} className="w-full" />
                </div>
              )}

              {/* Selected Files */}
              {selectedFiles.length > 0 && (
                <div className="space-y-2">
                  <Label>Selected Files ({selectedFiles.length})</Label>
                  <div className="space-y-2 max-h-32 overflow-y-auto">
                    {selectedFiles.map((file, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                        <div className="flex items-center gap-2">
                          {getFileIcon(file.type)}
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
                    {isUploading ? "Uploading..." : `Upload ${selectedFiles.length} file(s)`}
                  </Button>
                </div>
              )}
            </div>

            {/* Uploaded Files */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Uploaded Files</Label>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={loadUploadedFiles}
                  disabled={isLoadingFiles}
                >
                  {isLoadingFiles ? "Loading..." : "Refresh"}
                </Button>
              </div>

              {isLoadingFiles ? (
                <div className="text-center py-4 text-gray-500"> {stageTitle === "Diagram" ? "Loading diagrams..." : "Loading files..."}</div>
              ) : uploadedFiles.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <File className="mx-auto h-12 w-12 text-gray-300 mb-4" />
                  <p>{stageTitle === "Diagram" ? "No diagrams uploaded yet" : "No files uploaded yet"}</p>
                  <p className="text-sm text-gray-400">
                    {stageTitle === "Diagram"
                      ? "Upload diagrams and documents to get started"
                      : "Upload files and documents to get started"
                    }
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {uploadedFiles.map((file: any) => (
                    <div key={file.id} className="border rounded-lg overflow-hidden hover:shadow-md transition-shadow">
                      {/* File Preview */}
                      <div className="aspect-video bg-gray-100 relative group">
                        {isImageFile(file.fileType) ? (
                          <>
                            <img
                              src={`/api/projects/${projectId}/files/${file.id}?preview=true&stageId=${stageId}`}
                              alt={file.originalName}
                              className="w-full h-full object-cover"
                            />
                          </>
                        ) : (
                          <div className="flex items-center justify-center h-full">
                            {getFileIcon(file.fileType)}
                          </div>
                        )}

                        {/* Overlay Actions */}
                        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 transition-all duration-200 flex items-center justify-center opacity-0 group-hover:opacity-100">
                          <div className="flex gap-2">
                            {canPreview(file.fileType) && (
                              <Button
                                size="sm"
                                onClick={() => window.open(`/api/projects/${projectId}/files/${file.id}?preview=true&stageId=${stageId}`, '_blank')}
                                className="bg-white text-black hover:bg-gray-100"
                              >
                                View
                              </Button>
                            )}
                            <Button
                              size="sm"
                              onClick={() => handleDownload(file.id, file.originalName)}
                              className="bg-white text-black hover:bg-gray-100"
                            >
                              Download
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => handleDelete(file.id)}
                              className="bg-red-500 text-white hover:bg-red-600"
                            >
                              Delete
                            </Button>
                          </div>
                        </div>
                      </div>

                      {/* File Info */}
                      <div className="p-3">
                        <p className="text-sm font-medium text-gray-900 truncate" title={file.originalName}>
                          {file.originalName}
                        </p>
                        <p className="text-xs text-gray-500">
                          {formatFileSize(file.fileSize)} •
                          By {file?.uploadedBy?.firstName} {file?.uploadedBy?.lastName}
                        </p>
                        <p className="text-xs text-gray-400">
                          {formatDate(file?.uploadedAt || file.createdAt)}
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
    </>
  )
}
