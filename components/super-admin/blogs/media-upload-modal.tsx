"use client"

import { useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, X, Image as ImageIcon, Video, Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

interface MediaUploadModalProps {
  isOpen: boolean
  onClose: () => void
  onUpload: (url: string, type: 'image' | 'video') => void
  mediaType: 'image' | 'video'
}

export function MediaUploadModal({ isOpen, onClose, onUpload, mediaType }: MediaUploadModalProps) {
  const [uploading, setUploading] = useState(false)

  const onDrop = async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return

    const file = acceptedFiles[0]
    setUploading(true)

    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('type', mediaType)

      const response = await fetch('/api/super-admin/blogs/upload-media', {
        method: 'POST',
        body: formData,
      })

      const data = await response.json()

      if (!data.success) {
        toast.error(data.error || 'Upload failed')
        return
      }

      toast.success('File uploaded successfully')
      onUpload(data.data.url, mediaType)
      onClose()
    } catch (error) {
      console.error('Upload error:', error)
      toast.error('Failed to upload file')
    } finally {
      setUploading(false)
    }
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: mediaType === 'image' 
      ? { 'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.gif'] }
      : { 'video/*': ['.mp4', '.webm'] },
    multiple: false,
    disabled: uploading
  })

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Upload {mediaType === 'image' ? 'Image' : 'Video'}</DialogTitle>
        </DialogHeader>

        <div className="mt-4">
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
              isDragActive ? 'border-primary bg-primary/5' : 'border-gray-300'
            } ${uploading ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <input {...getInputProps()} />
            
            {uploading ? (
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Uploading...</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                {mediaType === 'image' ? (
                  <ImageIcon className="h-12 w-12 text-gray-400" />
                ) : (
                  <Video className="h-12 w-12 text-gray-400" />
                )}
                <p className="text-sm font-medium">
                  {isDragActive 
                    ? 'Drop the file here' 
                    : `Click or drag ${mediaType === 'image' ? 'an image' : 'a video'} here`}
                </p>
                <p className="text-xs text-muted-foreground">
                  {mediaType === 'image' ? 'JPG, PNG, WEBP, GIF (max 5MB)' : 'MP4, WEBM (max 50MB)'}
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" onClick={onClose} disabled={uploading}>
              Cancel
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

