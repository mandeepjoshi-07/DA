import { pdf } from '@react-pdf/renderer'
import { ReactPDFInvoice } from '@/components/invoice/ReactPDFInvoice'
import axios from 'axios'

export class ReactPDFGenerator {
  static async generateInvoicePDF(invoice) {
    try {
      console.log('Generating React PDF for invoice:', invoice)
      
      // Generate the PDF blob
      const blob = await pdf(<ReactPDFInvoice invoice={invoice} />).toBlob()
      
      console.log('React PDF generated successfully')
      return blob
    } catch (error) {
      console.error('React PDF generation error:', error)
      throw new Error('Failed to generate PDF with React PDF')
    }
  }

  static async downloadInvoicePDF(invoice) {
    try {
      const blob = await this.generateInvoicePDF(invoice)
      
      // Create download link
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `invoice-${invoice.invoiceNumber}.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      
      console.log('React PDF downloaded successfully')
    } catch (error) {
      console.error('React PDF download error:', error)
      throw error
    }
  }

  static async getInvoicePDFUrl(invoice) {
    try {
      const blob = await this.generateInvoicePDF(invoice)
      return URL.createObjectURL(blob)
    } catch (error) {
      console.error('React PDF URL generation error:', error)
      throw error
    }
  }

  static async generateInvoicePDFBackend(invoice) {
    try {
      console.log('Generating PDF on backend with Puppeteer for invoice:', invoice)
      
      // Prepare the invoice data with company logo path
      const invoiceData = {
        ...invoice,
        company: {
          ...invoice.company,
          logoUrl: invoice.company?.logoUrl ? invoice.company.logoUrl : null
        }
      }
      
      // Call the backend API to generate PDF with Puppeteer
      const response = await axios.post('/api/invoice/generate-pdf-backend', {
        invoice: invoiceData
      }, {
        responseType: 'blob',
        headers: {
          'Content-Type': 'application/json'
        }
      })
      
      console.log('Backend PDF generated successfully')
      return response.data
    } catch (error) {
      console.error('Backend PDF generation error:', error)
      throw new Error('Failed to generate PDF on backend with Puppeteer')
    }
  }

  static async downloadInvoicePDFBackend(invoice) {
    try {
      const blob = await this.generateInvoicePDFBackend(invoice)
      
      // Create download link
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `invoice-${invoice.invoiceNumber}.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      
      console.log('Backend PDF downloaded successfully')
    } catch (error) {
      console.error('Backend PDF download error:', error)
      throw error
    }
  }

  static async getInvoicePDFUrlBackend(invoice) {
    try {
      const blob = await this.generateInvoicePDFBackend(invoice)
      return URL.createObjectURL(blob)
    } catch (error) {
      console.error('Backend PDF URL generation error:', error)
      throw error
    }
  }
}
