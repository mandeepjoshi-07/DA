import React, { useState } from 'react'
import { ReactPDFGenerator } from '@/lib/utils/react-pdf-generator'

interface BackendPDFTestProps {
  invoice: any
}

export const BackendPDFTest: React.FC<BackendPDFTestProps> = ({ invoice }) => {
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleGenerateBackendPDF = async () => {
    try {
      setIsGenerating(true)
      setError(null)
      
      // Generate PDF using backend Puppeteer
      await ReactPDFGenerator.downloadInvoicePDFBackend(invoice)
      
      console.log('Backend PDF generated and downloaded successfully')
    } catch (err) {
      console.error('Backend PDF generation failed:', err)
      setError(err instanceof Error ? err.message : 'Failed to generate PDF')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleGetBackendPDFUrl = async () => {
    try {
      setIsGenerating(true)
      setError(null)
      
      // Get PDF URL from backend
      const pdfUrl = await ReactPDFGenerator.getInvoicePDFUrlBackend(invoice)
      
      // Open in new tab
      window.open(pdfUrl, '_blank')
      
      console.log('Backend PDF URL generated successfully')
    } catch (err) {
      console.error('Backend PDF URL generation failed:', err)
      setError(err instanceof Error ? err.message : 'Failed to generate PDF URL')
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div className="p-4 border rounded-lg bg-gray-50">
      <h3 className="text-lg font-semibold mb-4">Backend PDF Generation Test</h3>
      
      <div className="space-y-3">
        <button
          onClick={handleGenerateBackendPDF}
          disabled={isGenerating}
          className="w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isGenerating ? 'Generating...' : 'Download Backend PDF'}
        </button>
        
        <button
          onClick={handleGetBackendPDFUrl}
          disabled={isGenerating}
          className="w-full px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isGenerating ? 'Generating...' : 'View Backend PDF'}
        </button>
      </div>
      
      {error && (
        <div className="mt-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
          Error: {error}
        </div>
      )}
      
      <div className="mt-4 text-sm text-gray-600">
        <p><strong>Features:</strong></p>
        <ul className="list-disc list-inside space-y-1">
          <li>Generates PDF on backend using Puppeteer</li>
          <li>Uses Tailwind CSS with inline styles</li>
          <li>Includes company logo from public/uploads/company-logos/</li>
          <li>Professional invoice layout</li>
          <li>Responsive design</li>
        </ul>
      </div>
    </div>
  )
}
