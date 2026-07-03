"use client"

import { useState, useEffect } from "react"
import { formatToPrecision, CalculationType } from '@/lib/constants/decimal-precision'
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { ConfirmDialog } from "@/components/common/ConfirmDialog"
import { File, Image, FileText, FileSpreadsheet, Download, Eye, Trash2, AlertCircle } from "lucide-react"
import { toast } from "sonner"


interface DiagramViewerProps {
  projectId: string
  stageId: string
  stageTitle: string
  children: React.ReactNode
}

interface UploadedFile {
  id: string
  fileName: string
  originalName: string
  fileType: string
  fileSize: number
  filePath?: string
  uploadedBy: {
    firstName: string
    lastName: string
  }
  createdAt: string
}

export function DiagramViewer({ projectId, stageId, stageTitle, children }: DiagramViewerProps) {
  const [files, setFiles] = useState<UploadedFile[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [selectedFile, setSelectedFile] = useState<UploadedFile | null>(null)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [pdfLoadError, setPdfLoadError] = useState(false)
  const [imageLoadError, setImageLoadError] = useState(false)

  const getFileIcon = (fileType: string) => {
    if (fileType.startsWith("image/")) return <Image className="h-5 w-5 text-blue-500" />
    if (fileType === "application/pdf") return <FileText className="h-5 w-5 text-red-500" />
    if (fileType.includes("spreadsheet") || fileType.includes("excel") || fileType.includes("csv")) return <FileSpreadsheet className="h-5 w-5 text-green-500" />
    if (fileType.includes("word") || fileType.includes("document")) return <FileText className="h-5 w-5 text-blue-600" />
    if (fileType.includes("powerpoint") || fileType.includes("presentation")) return <FileText className="h-5 w-5 text-orange-500" />
    if (fileType.includes("text")) return <FileText className="h-5 w-5 text-gray-500" />
    if (fileType.includes("zip") || fileType.includes("rar") || fileType.includes("7z")) return <File className="h-5 w-5 text-purple-500" />
    return <File className="h-5 w-5 text-gray-400" />
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat(formatToPrecision(bytes / Math.pow(k, i), CalculationType.GENERAL)) + " " + sizes[i]
  }

  const loadFiles = async () => {
    setIsLoading(true)
    try {
      const response = await fetch(`/api/projects/${projectId}/files?stageId=${stageId}`)
      if (response.ok) {
        const data = await response.json()
        setFiles(data.data || [])
      } else {
        toast.error("Failed to load files")
      }
    } catch (error) {
      console.error("Error loading files:", error)
      toast.error("Failed to load files")
    } finally {
      setIsLoading(false)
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
        await loadFiles()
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

  const handleView = (file: UploadedFile) => {
    setSelectedFile(file)
    setPdfLoadError(false)
    setImageLoadError(false)
  }

  const getFileUrl = (file: UploadedFile, preview: boolean = true) => {
    let url = `/api/projects/${projectId}/files/${file.id}`
    const params = new URLSearchParams()
    
    if (preview) {
      params.append('preview', 'true')
    }
    
    if (stageId) {
      params.append('stageId', stageId)
    }
    
    const queryString = params.toString()
    return queryString ? `${url}?${queryString}` : url
  }

  // Alias for images - use the same getFileUrl function
  const getImageSrc = (file: UploadedFile) => getFileUrl(file, true)

  const isImageFile = (fileType: string) => {
    return fileType.startsWith("image/")
  }

  const isPdfFile = (fileType: string) => {
    return fileType === "application/pdf"
  }

  const isTextFile = (fileType: string) => {
    return fileType.startsWith("text/") ||
      fileType === "application/json" ||
      fileType === "application/xml" ||
      fileType === "text/csv" ||
      fileType === "application/javascript" ||
      fileType === "text/html" ||
      fileType === "text/css"
  }

  const isVideoFile = (fileType: string) => {
    return fileType.startsWith("video/")
  }

  const isAudioFile = (fileType: string) => {
    return fileType.startsWith("audio/")
  }

  const canPreview = (fileType: string) => {
    return isImageFile(fileType) ||
      isPdfFile(fileType) ||
      isTextFile(fileType) ||
      isVideoFile(fileType) ||
      isAudioFile(fileType)
  }

  useEffect(() => {
    if (isOpen) {
      loadFiles()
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
        <DialogContent className="max-w-6xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold">{stageTitle}</DialogTitle>
            <DialogDescription className="text-sm text-gray-600">
              {stageTitle === "Project Diagrams" || stageTitle === "Diagram"
                ? "View and manage all project diagrams uploaded from the Diagram stage."
                : "View and manage uploaded documents and files for this stage."
              }
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {isLoading ? (
              <div className="text-center py-8 text-gray-500">{stageTitle === "Diagram" ? "Loading diagrams..." : "Loading files..."}</div>
            ) : files.length === 0 ? (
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
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-4">
                {files.map((file: any) => (
                  <div key={file.id} className="border border-gray-200 dark:border-border rounded-lg p-4 hover:shadow-lg transition-all duration-200 bg-white dark:bg-card hover:border-gray-300 dark:hover:border-border/80">
                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 p-2 bg-gray-50 dark:bg-muted rounded-lg">
                        {getFileIcon(file.fileType)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-foreground truncate" title={file.originalName}>
                          {file.originalName}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-muted-foreground font-medium">
                          {formatFileSize(file.fileSize)}
                        </p>
                        <p className="text-xs text-gray-400 dark:text-muted-foreground/70">
                          By {file?.uploadedBy?.firstName} {file?.uploadedBy?.lastName}
                        </p>

                      </div>
                    </div>

                    <div className="flex items-center flex-wrap gap-2 mt-3">
                      {canPreview(file.fileType) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleView(file)}
                          className="flex-1 text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-500/10 dark:border-border"
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          View
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDownload(file.id, file.originalName)}
                        className="flex-1 text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300 hover:bg-green-50 dark:hover:bg-green-500/10 dark:border-border"
                      >
                        <Download className="h-4 w-4 mr-1" />
                        Download
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(file.id)}
                        className="text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/10 dark:border-border px-2"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* File Preview Modal */}
      <Dialog open={!!selectedFile} onOpenChange={() => setSelectedFile(null)}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">{selectedFile?.originalName}</DialogTitle>
            <DialogDescription className="text-sm text-gray-600">
              {selectedFile && formatFileSize(selectedFile.fileSize)} •
              Uploaded by {selectedFile?.uploadedBy?.firstName} {selectedFile?.uploadedBy?.lastName} •
            </DialogDescription>
          </DialogHeader>

          {selectedFile && (
            <div className="space-y-4">
              {isImageFile(selectedFile.fileType) ? (
                <div className="flex justify-center bg-gray-50 rounded-lg p-4 min-h-[400px] relative">
                  {imageLoadError ? (
                    <div className="flex flex-col items-center justify-center w-full h-full p-8 text-center">
                      <AlertCircle className="h-16 w-16 text-gray-400 mb-4" />
                      <p className="text-lg font-medium text-gray-700 mb-2">Image Preview Failed to Load</p>
                      <p className="text-sm text-gray-500 mb-4">The image could not be displayed.</p>
                      <div className="flex gap-3">
                        <Button
                          onClick={() => window.open(getImageSrc(selectedFile), '_blank')}
                          className="bg-blue-600 hover:bg-blue-700"
                        >
                          Open in New Tab
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setImageLoadError(false)
                            // Force image reload by updating key
                            setSelectedFile({ ...selectedFile })
                          }}
                        >
                          Try Again
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <img
                      key={`img-${selectedFile.id}-${stageId}`}
                      src={getImageSrc(selectedFile)}
                      alt={selectedFile.originalName}
                      className="max-w-full max-h-[70vh] object-contain rounded shadow-sm"
                      onError={() => {
                        console.error('Image preview failed to load:', {
                          url: getImageSrc(selectedFile),
                          fileType: selectedFile.fileType,
                          fileName: selectedFile.originalName,
                          fileId: selectedFile.id
                        })
                        setImageLoadError(true)
                      }}
                      onLoad={() => {
                        console.log('Image preview loaded successfully')
                        setImageLoadError(false)
                      }}
                    />
                  )}
                </div>
              ) : isPdfFile(selectedFile.fileType) ? (
                <div className="w-full h-[70vh] border rounded-lg overflow-hidden bg-gray-50 relative">
                  {pdfLoadError ? (
                    <div className="flex flex-col items-center justify-center h-full p-8 text-center">
                      <AlertCircle className="h-16 w-16 text-gray-400 mb-4" />
                      <p className="text-lg font-medium text-gray-700 mb-2">PDF Preview Failed to Load</p>
                      <p className="text-sm text-gray-500 mb-4">The PDF file could not be displayed in the preview.</p>
                      <div className="flex gap-3">
                        <Button
                          onClick={() => window.open(getFileUrl(selectedFile, true), '_blank')}
                          className="bg-blue-600 hover:bg-blue-700"
                        >
                          Open in New Tab
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setPdfLoadError(false)
                            // Force iframe reload by updating key
                            setSelectedFile({ ...selectedFile })
                          }}
                        >
                          Try Again
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <iframe
                      key={`pdf-${selectedFile.id}-${stageId}`}
                      src={getFileUrl(selectedFile, true)}
                      className="w-full h-full border-0"
                      title={selectedFile.originalName}
                      onLoad={() => {
                        console.log('PDF preview loaded successfully')
                        setPdfLoadError(false)
                      }}
                      style={{ minHeight: '70vh' }}
                    />
                  )}
                </div>
              ) : isTextFile(selectedFile.fileType) ? (
                <div className="w-full h-[60vh] border rounded-lg overflow-hidden bg-gray-50">
                  <iframe
                    key={`text-${selectedFile.id}-${stageId}`}
                    src={getFileUrl(selectedFile, true)}
                    className="w-full h-full border-0"
                    title={selectedFile.originalName}
                    onLoad={() => {
                      console.log('Text file preview loaded successfully')
                    }}
                  />
                </div>
              ) : isVideoFile(selectedFile.fileType) ? (
                <div className="flex justify-center bg-gray-50 rounded-lg p-4">
                  <video
                    key={`video-${selectedFile.id}-${stageId}`}
                    src={getFileUrl(selectedFile, true)}
                    controls
                    className="max-w-full max-h-[60vh] rounded shadow-sm"
                    onError={() => {
                      console.error('Video preview failed to load')
                      toast.error('Video could not be loaded. Please try downloading the file.')
                    }}
                  >
                    Your browser does not support the video tag.
                  </video>
                </div>
              ) : isAudioFile(selectedFile.fileType) ? (
                <div className="flex justify-center bg-gray-50 rounded-lg p-8">
                  <audio
                    key={`audio-${selectedFile.id}-${stageId}`}
                    src={getFileUrl(selectedFile, true)}
                    controls
                    className="w-full max-w-md"
                    onError={() => {
                      console.error('Audio preview failed to load')
                      toast.error('Audio could not be loaded. Please try downloading the file.')
                    }}
                  >
                    Your browser does not support the audio tag.
                  </audio>
                </div>
              ) : (
                <div className="text-center py-12 text-gray-500 bg-gray-50 rounded-lg">
                  <AlertCircle className="mx-auto h-16 w-16 text-gray-300 mb-4" />
                  <p className="text-lg font-medium">Preview not available</p>
                  <p className="text-sm text-gray-400 mt-2">This file type cannot be previewed in the browser</p>
                  <p className="text-xs text-gray-400 mt-1">Please download the file to view it</p>
                </div>
              )}

              <div className="flex justify-center gap-3 pt-4 border-t">
                <Button
                  onClick={() => handleDownload(selectedFile.id, selectedFile.originalName)}
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700"
                >
                  <Download className="h-4 w-4" />
                  Download File
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setSelectedFile(null)}
                  className="px-6"
                >
                  Close Preview
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
