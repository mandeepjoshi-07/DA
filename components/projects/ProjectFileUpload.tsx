"use client"

import { useState, useRef } from "react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { toast } from "sonner"
import { 
  Upload, 
  File, 
  FileText, 
  Image, 
  FileSpreadsheet, 
  Archive,
  Trash2,
  Download,
  Eye,
  Loader2
} from "lucide-react"

interface ProjectFile {
  id: string
  originalName: string
  fileName: string
  fileType: string
  fileSize: number
  filePath: string
  uploadedBy: {
    id: string
    firstName: string
    lastName: string
  }
  uploadedAt: string
  projectId: string
  stageId: string | null
}

interface ProjectFileUploadProps {
  projectId: string
  stageId?: string
  onFileUploaded?: (file: ProjectFile) => void
  onFileDeleted?: (fileId: string) => void
  existingFiles?: ProjectFile[]
}

const getFileIcon = (fileType: string) => {
  if (fileType.startsWith('image/')) {
    return <Image className="h-4 w-4 text-blue-500" />
  } else if (fileType === 'application/pdf') {
    return <FileText className="h-4 w-4 text-red-500" />
  } else if (fileType.includes('spreadsheet') || fileType.includes('excel')) {
    return <FileSpreadsheet className="h-4 w-4 text-green-500" />
  } else if (fileType.includes('zip') || fileType.includes('rar')) {
    return <Archive className="h-4 w-4 text-orange-500" />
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

export default function ProjectFileUpload({
  projectId,
  stageId,
  onFileUploaded,
  onFileDeleted,
  existingFiles = []
}: ProjectFileUploadProps) {
  const { formatDate } = useFormatting()
  const [files, setFiles] = useState<ProjectFile[]>(existingFiles)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [loading, setLoading] = useState(false)
  const [renamingFile, setRenamingFile] = useState<string | null>(null)
  const [newFileName, setNewFileName] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null)
  const [deleting, setDeleting] = useState(false)

  const handleFileSelect = () => {
    fileInputRef.current?.click()
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0]
    if (!selectedFile) return

    // Validate file size (10MB max)
    if (selectedFile.size > 10 * 1024 * 1024) {
      toast.error("File size must be less than 10MB")
      return
    }

    setUploading(true)
    setUploadProgress(0)

    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      if (stageId) {
        formData.append('stageId', stageId)
      }

      const token = localStorage.getItem("authToken") || localStorage.getItem("workerToken")
      const response = await fetch(`/api/projects/${projectId}/files`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = await response.json()

      if (data.success) {
        const newFile = data.data
        setFiles(prev => [newFile, ...prev])
        onFileUploaded?.(newFile)
        toast.success("File uploaded successfully")
        setUploadProgress(100)
      } else {
        throw new Error(data.error || "Upload failed")
      }
    } catch (error: any) {
      console.error("Upload error:", error)
      toast.error(error.message || "Failed to upload file")
    } finally {
      setUploading(false)
      setUploadProgress(0)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleFileDelete = (fileId: string, fileName: string) => {
    setPendingDelete({ id: fileId, name: fileName })
    setConfirmDeleteOpen(true)
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    setLoading(true)
    try {
      const token = localStorage.getItem("authToken") || localStorage.getItem("workerToken")
      const response = await fetch(`/api/projects/${projectId}/files/delete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fileName: pendingDelete.name,
          stageId: stageId || null
        })
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = await response.json()

      if (data.success) {
        setFiles(prev => prev.filter(file => file.id !== pendingDelete.id))
        onFileDeleted?.(pendingDelete.id)
        toast.success("File deleted successfully")
      } else {
        throw new Error(data.error || "Delete failed")
      }
    } catch (error: any) {
      console.error("Delete error:", error)
      toast.error(error.message || "Failed to delete file")
    } finally {
      setLoading(false)
      setDeleting(false)
      setConfirmDeleteOpen(false)
      setPendingDelete(null)
    }
  }

  const handleFileRename = async (fileId: string, oldFileName: string, newFileName: string) => {
    if (!newFileName.trim()) {
      toast.error("Please enter a valid file name")
      return
    }

    setLoading(true)
    try {
      const token = localStorage.getItem("authToken") || localStorage.getItem("workerToken")
      const response = await fetch(`/api/projects/${projectId}/files/rename?oldFileName=${oldFileName}&newFileName=${newFileName}&stageId=${stageId || ''}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        }
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || `HTTP error! status: ${response.status}`)
      }

      const result = await response.json()
      if (result.success) {
        toast.success("File renamed successfully!")
        setFiles(prev => prev.map(f => 
          f.id === fileId 
            ? { ...f, fileName: newFileName, originalName: newFileName, filePath: result.data.newFilePath }
            : f
        ))
      } else {
        throw new Error(result.error || 'Failed to rename file')
      }
    } catch (error: any) {
      console.error("Rename error:", error)
      toast.error(error.message || "Failed to rename file")
    } finally {
      setLoading(false)
    }
  }

  const handleFileDownload = (file: ProjectFile) => {
    // Create a temporary link to download the file
    const link = document.createElement('a')
    link.href = getFileUrl(file)
    link.download = file.originalName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const getFileUrl = (file: ProjectFile) => {
    // Use the API endpoint to serve files with preview parameter for inline viewing
    const baseUrl = `/api/projects/${projectId}/files/${file.id}?preview=true`
    return stageId ? `${baseUrl}&stageId=${stageId}` : baseUrl
  }

  const isImageFile = (fileType: string) => {
    return fileType.startsWith('image/') || 
           fileType === 'image/jpeg' || 
           fileType === 'image/jpg' || 
           fileType === 'image/png' || 
           fileType === 'image/gif' || 
           fileType === 'image/webp'
  }

  const isPdfFile = (fileType: string) => {
    return fileType === 'application/pdf'
  }

  const canPreview = (fileType: string) => {
    return isImageFile(fileType) || isPdfFile(fileType)
  }

  return (
    <div className="space-y-4">
      {/* Delete Confirmation */}
      <AlertDialog open={confirmDeleteOpen} onOpenChange={(open) => { if (!open) { setDeleting(false); } setConfirmDeleteOpen(open) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete file?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The file will be permanently removed from the project.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setConfirmDeleteOpen(false)} disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} disabled={deleting}>
              {deleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Deleting...
                </>
              ) : (
                'Delete'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Upload Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Upload Files
          </CardTitle>
          <CardDescription>
            Upload project files (Max 10MB per file)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Button 
              onClick={handleFileSelect}
              disabled={uploading}
              className="w-full"
            >
              {uploading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  Select File
                </>
              )}
            </Button>

            {uploading && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Uploading...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <Progress value={uploadProgress} className="w-full" />
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileUpload}
              className="hidden"
              accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip,.rar"
            />
          </div>
        </CardContent>
      </Card>

      {/* Files List */}
      {files.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <File className="h-5 w-5" />
              Project Files ({files.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {files.map((file) => (
                <div key={file.id} className="flex items-start gap-3 p-3 border rounded-lg">
                  {/* File Icon or Image Preview */}
                  <div className="flex-shrink-0">
                    {isImageFile(file.fileType) ? (
                      <div className="relative">
                        <img
                          src={getFileUrl(file)}
                          alt={file.originalName}
                          className="w-12 h-12 object-cover rounded border"
                          onError={(e) => {
                            console.log('Image failed to load:', getFileUrl(file))
                            // Fallback to icon if image fails to load
                            e.currentTarget.style.display = 'none'
                            e.currentTarget.nextElementSibling?.classList.remove('hidden')
                          }}
                          onLoad={() => {
                            console.log('Image loaded successfully:', getFileUrl(file))
                          }}
                        />
                        <div className="hidden w-12 h-12 flex items-center justify-center bg-gray-100 rounded border">
                          {getFileIcon(file.fileType)}
                        </div>
                      </div>
                    ) : (
                      <div className="w-12 h-12 flex items-center justify-center bg-gray-100 rounded border">
                        {getFileIcon(file.fileType)}
                      </div>
                    )}
                  </div>

                  {/* File Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{file.originalName}</p>
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <span>{formatFileSize(file.fileSize)}</span>
                      <span>•</span>
                      <span>{formatDate(file.uploadedAt)}</span>
                      <span>•</span>
                      <span>{file.uploadedBy.firstName} {file.uploadedBy.lastName}</span>
                    </div>
                  </div>
                  
                  {/* Action Buttons */}
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      {file.fileType.split('/')[1]?.toUpperCase() || 'FILE'}
                    </Badge>
                    
                    {canPreview(file.fileType) && (
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="ghost" size="sm">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-4xl">
                          <DialogHeader>
                            <DialogTitle>{file.originalName}</DialogTitle>
                          </DialogHeader>
                          <div className="flex justify-center">
                            {isImageFile(file.fileType) ? (
                              <img
                                src={getFileUrl(file)}
                                alt={file.originalName}
                                className="max-w-full max-h-[70vh] object-contain rounded"
                                onError={(e) => {
                                  console.error('Image preview failed to load:', {
                                    url: getFileUrl(file),
                                    fileType: file.fileType,
                                    fileName: file.originalName,
                                    fileId: file.id
                                  })
                                  e.currentTarget.style.display = 'none'
                                  e.currentTarget.parentElement!.innerHTML = `
                                    <div class="flex items-center justify-center h-64 text-gray-500">
                                      <div class="text-center">
                                        <File className="h-12 w-12 mx-auto mb-2" />
                                        <p>Image could not be loaded</p>
                                        <p class="text-sm">File Type: ${file.fileType}</p>
                                        <p class="text-sm">URL: ${getFileUrl(file)}</p>
                                        <button onclick="window.open('${getFileUrl(file)}', '_blank')" class="mt-2 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">
                                          Open in New Tab
                                        </button>
                                      </div>
                                    </div>
                                  `
                                }}
                                onLoad={() => {
                                  console.log('Image preview loaded successfully:', {
                                    url: getFileUrl(file),
                                    fileType: file.fileType,
                                    fileName: file.originalName
                                  })
                                }}
                              />
                            ) : isPdfFile(file.fileType) ? (
                              <iframe
                                src={getFileUrl(file)}
                                className="w-full h-[70vh] border rounded"
                                title={file.originalName}
                                onError={(e) => {
                                  console.error('PDF preview failed to load:', {
                                    url: getFileUrl(file),
                                    fileType: file.fileType,
                                    fileName: file.originalName,
                                    fileId: file.id
                                  })
                                  e.currentTarget.style.display = 'none'
                                  e.currentTarget.parentElement!.innerHTML = `
                                    <div class="flex items-center justify-center h-64 text-gray-500">
                                      <div class="text-center">
                                        <File className="h-12 w-12 mx-auto mb-2" />
                                        <p>PDF could not be loaded</p>
                                        <p class="text-sm">File Type: ${file.fileType}</p>
                                        <p class="text-sm">URL: ${getFileUrl(file)}</p>
                                        <button onclick="window.open('${getFileUrl(file)}', '_blank')" class="mt-2 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">
                                          Open in New Tab
                                        </button>
                                      </div>
                                    </div>
                                  `
                                }}
                                onLoad={() => {
                                  console.log('PDF preview loaded successfully:', {
                                    url: getFileUrl(file),
                                    fileType: file.fileType,
                                    fileName: file.originalName
                                  })
                                }}
                              />
                            ) : null}
                          </div>
                        </DialogContent>
                      </Dialog>
                    )}

                    {/* Rename Button */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setRenamingFile(file.id)
                        setNewFileName(file.originalName)
                      }}
                      disabled={loading}
                    >
                      <FileText className="h-4 w-4" />
                    </Button>
                    
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleFileDownload(file)}
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                    
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleFileDelete(file.id, file.fileName)}
                      disabled={loading}
                    >
                      {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Rename Dialog */}
      {renamingFile && (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle>Rename File</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                className="flex-1 px-3 py-2 border rounded-md"
                placeholder="Enter new file name"
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    const file = files.find(f => f.id === renamingFile)
                    if (file) {
                      handleFileRename(file.id, file.fileName, newFileName)
                      setRenamingFile(null)
                      setNewFileName("")
                    }
                  }
                }}
              />
              <Button
                onClick={() => {
                  const file = files.find(f => f.id === renamingFile)
                  if (file) {
                    handleFileRename(file.id, file.fileName, newFileName)
                    setRenamingFile(null)
                    setNewFileName("")
                  }
                }}
                disabled={loading || !newFileName.trim()}
                size="sm"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setRenamingFile(null)
                  setNewFileName("")
                }}
                disabled={loading}
                size="sm"
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
