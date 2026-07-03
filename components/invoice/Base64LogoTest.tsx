import React, { useState } from 'react'
import { ReactPDFGenerator } from '@/lib/utils/react-pdf-generator'

interface Base64LogoTestProps {
  invoice: any
}

export const Base64LogoTest: React.FC<Base64LogoTestProps> = ({ invoice }) => {
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)

  const handleTestLogo = async () => {
    try {
      setIsGenerating(true)
      setError(null)
      
      // Test if we can access the logo URL
      if (invoice.company?.logoUrl) {
        const response = await fetch(invoice.company.logoUrl)
        if (response.ok) {
          const blob = await response.blob()
          const reader = new FileReader()
          reader.onload = () => {
            setLogoPreview(reader.result as string)
          }
          reader.readAsDataURL(blob)
        } else {
          setError('Logo file not found or inaccessible')
        }
      } else {
        setError('No logo URL found in invoice data')
      }
    } catch (err) {
      console.error('Logo test failed:', err)
      setError(err instanceof Error ? err.message : 'Failed to test logo')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleGeneratePDF = async () => {
    try {
      setIsGenerating(true)
      setError(null)
      
      // Generate PDF using backend with base64 logo
      await ReactPDFGenerator.downloadInvoicePDFBackend(invoice)
      
      console.log('PDF with base64 logo generated successfully')
    } catch (err) {
      console.error('PDF generation failed:', err)
      setError(err instanceof Error ? err.message : 'Failed to generate PDF')
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div className="p-6 border rounded-lg bg-white shadow-sm">
      <h3 className="text-xl font-semibold mb-4 text-gray-800">Base64 Logo Test</h3>
      
      <div className="space-y-4">
        <div className="flex gap-3">
          <button
            onClick={handleTestLogo}
            disabled={isGenerating}
            className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isGenerating ? 'Testing...' : 'Test Logo Access'}
          </button>
          
          <button
            onClick={handleGeneratePDF}
            disabled={isGenerating}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isGenerating ? 'Generating...' : 'Generate PDF with Logo'}
          </button>
        </div>
      </div>
      
      {logoPreview && (
        <div className="mt-4 p-4 bg-gray-50 rounded-lg">
          <h4 className="font-semibold text-gray-800 mb-2">Logo Preview:</h4>
          <img 
            src={logoPreview} 
            alt="Company Logo Preview" 
            className="max-h-20 border rounded"
          />
          <p className="text-sm text-gray-600 mt-2">
            Logo URL: {invoice.company?.logoUrl}
          </p>
        </div>
      )}
      
      {error && (
        <div className="mt-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
          <strong>Error:</strong> {error}
        </div>
      )}
      
      <div className="mt-6 p-4 bg-gray-50 rounded-lg">
        <h4 className="font-semibold text-gray-800 mb-3">Base64 Logo Features:</h4>
        <ul className="space-y-2 text-sm text-gray-600">
          <li className="flex items-center">
            <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
            Reads logo file from public folder using full path
          </li>
          <li className="flex items-center">
            <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
            Converts image to base64 for embedding in PDF
          </li>
          <li className="flex items-center">
            <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
            Supports various image formats (PNG, JPG, WEBP, etc.)
          </li>
          <li className="flex items-center">
            <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
            Graceful fallback to "&" symbol if logo not found
          </li>
          <li className="flex items-center">
            <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
            No external dependencies for logo display in PDF
          </li>
        </ul>
      </div>
    </div>
  )
}
