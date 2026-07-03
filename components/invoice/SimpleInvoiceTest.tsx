import React, { useState } from 'react'
import { ReactPDFGenerator } from '@/lib/utils/react-pdf-generator'

interface SimpleInvoiceTestProps {
  invoice: any
}

export const SimpleInvoiceTest: React.FC<SimpleInvoiceTestProps> = ({ invoice }) => {
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleGenerateSimplePDF = async () => {
    try {
      setIsGenerating(true)
      setError(null)
      
      // Generate PDF using backend with simple design
      await ReactPDFGenerator.downloadInvoicePDFBackend(invoice)
      
      console.log('Simple PDF generated and downloaded successfully')
    } catch (err) {
      console.error('Simple PDF generation failed:', err)
      setError(err instanceof Error ? err.message : 'Failed to generate PDF')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleViewSimplePDF = async () => {
    try {
      setIsGenerating(true)
      setError(null)
      
      // Get PDF URL from backend
      const pdfUrl = await ReactPDFGenerator.getInvoicePDFUrlBackend(invoice)
      
      // Open in new tab
      window.open(pdfUrl, '_blank')
      
      console.log('Simple PDF URL generated successfully')
    } catch (err) {
      console.error('Simple PDF URL generation failed:', err)
      setError(err instanceof Error ? err.message : 'Failed to generate PDF URL')
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div className="p-6 border rounded-lg bg-white shadow-sm">
      <h3 className="text-xl font-semibold mb-4 text-gray-800">Simple Invoice PDF Generator</h3>
      
      <div className="space-y-4">
        <div className="flex gap-3">
          <button
            onClick={handleGenerateSimplePDF}
            disabled={isGenerating}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isGenerating ? 'Generating...' : 'Download Simple PDF'}
          </button>
          
          <button
            onClick={handleViewSimplePDF}
            disabled={isGenerating}
            className="flex-1 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isGenerating ? 'Generating...' : 'View Simple PDF'}
          </button>
        </div>
      </div>
      
      {error && (
        <div className="mt-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
          <strong>Error:</strong> {error}
        </div>
      )}
      
      <div className="mt-6 p-4 bg-gray-50 rounded-lg">
        <h4 className="font-semibold text-gray-800 mb-3">Features:</h4>
        <ul className="space-y-2 text-sm text-gray-600">
          <li className="flex items-center">
            <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
            Clean, minimalist design like the reference image
          </li>
          <li className="flex items-center">
            <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
            Company logo support from public/uploads/company-logos/
          </li>
          <li className="flex items-center">
            <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
            User-specific currency formatting
          </li>
          <li className="flex items-center">
            <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
            Professional typography with Inter font
          </li>
          <li className="flex items-center">
            <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
            Responsive layout optimized for PDF
          </li>
          <li className="flex items-center">
            <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
            Backend generation with Puppeteer
          </li>
        </ul>
      </div>
    </div>
  )
}
