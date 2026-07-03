"use client"

import { useState, useRef } from "react"
import { formatToPrecision, CalculationType } from '@/lib/constants/decimal-precision'
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import { Upload, X, File, Image, FileText, FileSpreadsheet, AlertCircle } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { useFormatting } from "@/lib/hooks/use-formatting"

interface DiagramUploadModalProps {
  projectId: string
  stages: Array<{ id: string; title: string; name: string }>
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
  stage?: {
    title: string
  }
  createdAt: string
}

export function DiagramUploadModal({ projectId, stages, onUploadSuccess, children }: DiagramUploadModalProps) {
  const { formatCurrency, formatDate } = useFormatting()
  const [isOpen, setIsOpen] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [selectedStage, setSelectedStage] = useState<string>("")
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([])
  const [isLoadingFiles, setIsLoadingFiles] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const allowedTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/svg+xml",
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword"
  ]

  const getFileIcon = (fileType: string) => {
    if (fileType.startsWith("image/")) return <Image className="h-4 w-4" />
    if (fileType === "application/pdf") return <FileText className="h-4 w-4" />
    if (fileType.includes("spreadsheet") || fileType.includes("excel")) return <FileSpreadsheet className="h-4 w-4" />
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
      if (allowedTypes.includes(file.type)) {
        if (file.size <= 10 * 1024 * 1024) { // 10MB limit
          validFiles.push(file)
        } else {
          invalidFiles.push(`${file.name} (too large)`)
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

    if (!selectedStage) {
      toast.error("Please select a stage for the files")
      return
    }

    setIsUploading(true)

    try {
      const uploadPromises = selectedFiles.map(async (file) => {
        const formData = new FormData()
        formData.append("file", file)
        formData.append("stageId", selectedStage)

        const response = await fetch(`/api/projects/${projectId}/files`, {
          method: "POST",
          body: formData,
        })

        if (!response.ok) {
          const error = await response.json()
          throw new Error(error.error || "Upload failed")
        }

        return response.json()
      })

      await Promise.all(uploadPromises)

      toast.success(`${selectedFiles.length} file(s) uploaded successfully`)
      setSelectedFiles([])
      setSelectedStage("")
      await loadUploadedFiles()
      onUploadSuccess?.()
    } catch (error) {
      console.error("Upload error:", error)
      toast.error(error instanceof Error ? error.message : "Upload failed")
    } finally {
      setIsUploading(false)
    }
  }

  const loadUploadedFiles = async () => {
    setIsLoadingFiles(true)
    try {
      const response = await fetch(`/api/projects/${projectId}/files?stageId=${selectedStage}`)
      if (response.ok) {
        const data = await response.json()
        setUploadedFiles(data.data || [])
      }
    } catch (error) {
      console.error("Error loading files:", error)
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

  const handleDelete = async (fileId: string) => {
    try {
      const response = await fetch(`/api/projects/${projectId}/files/delete`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fileId: fileId,
          stageId: selectedStage,
        }),
      })

      if (response.ok) {
        toast.success("File deleted successfully")
        await loadUploadedFiles()
        onUploadSuccess?.()
      } else {
        toast.error("Failed to delete file")
      }
    } catch (error) {
      console.error("Delete error:", error)
      toast.error("Failed to delete file")
    }
  }

  const handleStageChange = (stageId: string) => {
    setSelectedStage(stageId)
    if (stageId) {
      loadUploadedFiles()
    } else {
      setUploadedFiles([])
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Upload Diagrams & Documents</DialogTitle>
          <DialogDescription>
            Upload project diagrams, technical drawings, and reference documents.
            Supported formats: Images (JPG, PNG, SVG), PDF, Excel, Word documents.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Stage Selection */}
          <div className="space-y-2">
            <Label htmlFor="stage">Select Stage</Label>
            <select
              value={selectedStage}
              onChange={(e) => handleStageChange(e.target.value)}
              className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="" disabled>Choose a stage for the files</option>
              {stages.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stage.title}
                </option>
              ))}
            </select>
          </div>

          {/* File Upload */}
          {selectedStage && (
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
                  accept={allowedTypes.join(",")}
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </div>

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
          )}

          {/* Uploaded Files */}
          {selectedStage && (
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
                <div className="text-center py-4 text-gray-500">Loading files...</div>
              ) : uploadedFiles.length === 0 ? (
                <div className="text-center py-4 text-gray-500">No files uploaded yet</div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {uploadedFiles.map((file) => (
                    <div key={file.id} className="flex items-center justify-between p-3 border rounded">
                      <div className="flex items-center gap-3">
                        {getFileIcon(file.fileType)}
                        <div>
                          <p className="text-sm font-medium">{file.originalName}</p>
                          <p className="text-xs text-gray-500">
                            {formatFileSize(file.fileSize)} •
                            Uploaded by {file?.uploadedBy?.firstName} {file?.uploadedBy?.lastName} •
                            {formatDate(new Date(file.createdAt))}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDownload(file.id, file.originalName)}
                        >
                          Download
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDelete(file.id)}
                          className="text-red-600 hover:text-red-700"
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
