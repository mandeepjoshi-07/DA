import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import type { Invoice } from '@/lib/services/invoice.service'

export interface InvoicePDFData extends Invoice {
  company: {
    name: string
    email: string
    phone?: string
    address?: string
    logo?: string
    logoUrl?: string
    currency?: string
  }
  dateFormat?: string
}

export class InvoicePDFGenerator {
  private static formatCurrency(amount: number, currency: string = 'USD'): string {
    // Ensure amount is a valid number
    const numAmount = Number(amount) || 0
    
    // Get currency symbol
    const currencySymbols: { [key: string]: string } = {
      'USD': '$',
      'EUR': '€',
      'GBP': '£',
      'JPY': '¥',
      'INR': '₹',
      'CAD': 'C$',
      'AUD': 'A$'
    }
    
    const symbol = currencySymbols[currency] || '$'
    
    // Format number with 2 decimal places
    const formattedNumber = numAmount.toFixed(2)
    
    // Return clean currency format
    return `${symbol}${formattedNumber}`
  }

  private static async loadImageAsBase64(url: string): Promise<string> {
    try {
      const response = await fetch(url)
      const blob = await response.blob()
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onloadend = () => resolve(reader.result as string)
        reader.onerror = reject
        reader.readAsDataURL(blob)
      })
    } catch (error) {
      console.warn('Failed to load logo image:', error)
      return ''
    }
  }

  private static formatDate(date: string): string {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  static async generateFromHTML(invoice: InvoicePDFData): Promise<Blob> {
    // Create a temporary div with invoice HTML
    const invoiceHTML = this.createInvoiceHTML(invoice)
    const tempDiv = document.createElement('div')
    tempDiv.innerHTML = invoiceHTML
    tempDiv.style.position = 'absolute'
    tempDiv.style.left = '-9999px'
    tempDiv.style.width = '210mm' // A4 width
    tempDiv.style.backgroundColor = 'white'
    tempDiv.style.fontFamily = 'Arial, sans-serif'
    
    document.body.appendChild(tempDiv)

    try {
      // Convert HTML to canvas
      const canvas = await html2canvas(tempDiv, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        width: 794, // A4 width in pixels at 96 DPI
        height: 1123, // A4 height in pixels at 96 DPI
      })

      // Create PDF
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      })

      const imgData = canvas.toDataURL('image/png')
      const imgWidth = 210 // A4 width in mm
      const pageHeight = 295 // A4 height in mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width
      let heightLeft = imgHeight

      let position = 0

      // Add first page
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
      heightLeft -= pageHeight

      // Add additional pages if needed
      while (heightLeft >= 0) {
        position = heightLeft - imgHeight
        pdf.addPage()
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
        heightLeft -= pageHeight
      }

      return pdf.output('blob')
    } finally {
      document.body.removeChild(tempDiv)
    }
  }

  static async generateDirectPDF(invoice: InvoicePDFData): Promise<Blob> {
    console.log('Generating direct PDF for invoice:', invoice)
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    })

    // Set up fonts and colors
    pdf.setFont('helvetica')
    
    // Professional color scheme
    const colors = {
      primary: [44, 62, 80],      // Dark blue
      secondary: [52, 73, 94],     // Medium blue
      accent: [46, 204, 113],      // Green
      danger: [231, 76, 60],       // Red
      warning: [241, 196, 15],     // Yellow
      light: [236, 240, 241],      // Light gray
      dark: [44, 62, 80],          // Dark
      muted: [127, 140, 141]       // Muted gray
    }
    
    // Load and add company logo if available
    const logoUrl = invoice.company.logo || invoice.company.logoUrl
    let logoHeight = 0
    let logoWidth = 0
    if (logoUrl) {
      try {
        const logoBase64 = await this.loadImageAsBase64(logoUrl)
        if (logoBase64) {
          // Add logo to the top left corner with proper sizing
          logoHeight = 30
          logoWidth = 60
          pdf.addImage(logoBase64, 'PNG', 20, 15, logoWidth, logoHeight)
        }
      } catch (error) {
        console.warn('Failed to add logo to PDF:', error)
      }
    }
    
    // Professional header section
    const headerStartY = 20
    const headerEndY = headerStartY + 50
    
    // Header background
    pdf.setFillColor(colors.primary[0], colors.primary[1], colors.primary[2])
    pdf.rect(0, 0, 210, headerEndY, 'F')
    
    // Invoice title with white text
    pdf.setTextColor(255, 255, 255)
    pdf.setFontSize(32)
    pdf.setFont('helvetica', 'bold')
    pdf.text('INVOICE', 20, headerStartY + 25)
    
    // Invoice details box on the right
    const invoiceBoxX = 120
    const invoiceBoxY = headerStartY + 10
    const invoiceBoxWidth = 80
    const invoiceBoxHeight = 30
    
    // Invoice details background
    pdf.setFillColor(255, 255, 255)
    pdf.rect(invoiceBoxX, invoiceBoxY, invoiceBoxWidth, invoiceBoxHeight, 'F')
    
    // Invoice details text
    pdf.setTextColor(colors.primary[0], colors.primary[1], colors.primary[2])
    pdf.setFontSize(10)
    pdf.setFont('helvetica', 'bold')
    pdf.text('Invoice #:', invoiceBoxX + 5, invoiceBoxY + 8)
    pdf.text('Date:', invoiceBoxX + 5, invoiceBoxY + 14)
    pdf.text('Due:', invoiceBoxX + 5, invoiceBoxY + 20)
    pdf.text('Status:', invoiceBoxX + 5, invoiceBoxY + 26)
    
    pdf.setFont('helvetica', 'normal')
    pdf.text(invoice.invoiceNumber, invoiceBoxX + 25, invoiceBoxY + 8)
    pdf.text(this.formatDate(invoice.issueDate), invoiceBoxX + 25, invoiceBoxY + 14)
    pdf.text(this.formatDate(invoice.dueDate), invoiceBoxX + 25, invoiceBoxY + 20)
    
    // Status with color coding
    const statusColor = invoice.status === 'paid' ? colors.accent : 
                       invoice.status === 'overdue' ? colors.danger : 
                       invoice.status === 'sent' ? colors.warning : colors.muted
    pdf.setTextColor(statusColor[0], statusColor[1], statusColor[2])
    pdf.setFont('helvetica', 'bold')
    pdf.text(invoice.status.toUpperCase(), invoiceBoxX + 25, invoiceBoxY + 26)
    
    // Company information section
    const companyStartY = headerEndY + 10
    pdf.setTextColor(colors.primary[0], colors.primary[1], colors.primary[2])
    pdf.setFontSize(16)
    pdf.setFont('helvetica', 'bold')
    pdf.text('From:', 20, companyStartY)
    
    pdf.setFontSize(12)
    pdf.setFont('helvetica', 'bold')
    pdf.text(invoice.company.name, 20, companyStartY + 8)
    
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(10)
    let companyInfoY = companyStartY + 15
    
    if (invoice.company.address) {
      const addressLines = invoice.company.address.split('\n')
      addressLines.forEach((line: string) => {
        pdf.text(line, 20, companyInfoY)
        companyInfoY += 4
      })
    }
    
    if (invoice.company.phone) {
      pdf.text(`Phone: ${invoice.company.phone}`, 20, companyInfoY)
      companyInfoY += 4
    }
    
    pdf.text(`Email: ${invoice.company.email}`, 20, companyInfoY)
    companyInfoY += 4
    


    // Bill to section
    const billToY = companyInfoY + 15
    pdf.setTextColor(colors.primary[0], colors.primary[1], colors.primary[2])
    pdf.setFontSize(16)
    pdf.setFont('helvetica', 'bold')
    pdf.text('Bill To:', 20, billToY)
    
    // Bill to info box
    const billToBoxHeight = 25
    pdf.setFillColor(colors.light[0], colors.light[1], colors.light[2])
    pdf.rect(20, billToY + 5, 85, billToBoxHeight, 'F')
    
    pdf.setFontSize(12)
    pdf.setTextColor(colors.primary[0], colors.primary[1], colors.primary[2])
    if (invoice.project) {
      pdf.setFont('helvetica', 'bold')
      pdf.text(invoice.project.clientName, 25, billToY + 12)
      pdf.setFont('helvetica', 'normal')
      if (invoice.project.clientEmail) {
        pdf.text(invoice.project.clientEmail, 25, billToY + 18)
      }
    }

    // Project info box
    if (invoice.project) {
      pdf.setFillColor(colors.light[0], colors.light[1], colors.light[2])
      pdf.rect(110, billToY + 5, 85, billToBoxHeight, 'F')
      
      pdf.setFontSize(10)
      pdf.setTextColor(colors.muted[0], colors.muted[1], colors.muted[2])
      pdf.setFont('helvetica', 'bold')
      pdf.text('Project:', 115, billToY + 12)
      pdf.setTextColor(colors.primary[0], colors.primary[1], colors.primary[2])
      pdf.setFont('helvetica', 'normal')
      pdf.text(invoice.project.name, 115, billToY + 18)
    }

    // Professional line items table
    let yPosition = billToY + 40
    
    // Table header with professional styling
    pdf.setFillColor(colors.primary[0], colors.primary[1], colors.primary[2])
    pdf.rect(20, yPosition, 170, 12, 'F')
    
    // Header border
    pdf.setDrawColor(colors.primary[0], colors.primary[1], colors.primary[2])
    pdf.rect(20, yPosition, 170, 12, 'S')
    
    pdf.setFontSize(11)
    pdf.setTextColor(255, 255, 255)
    pdf.setFont('helvetica', 'bold')
    pdf.text('Description', 25, yPosition + 8)
    pdf.text('Qty', 100, yPosition + 8)
    pdf.text('Rate', 120, yPosition + 8)
    pdf.text('Amount', 140, yPosition + 8)
    pdf.text('Received', 165, yPosition + 8)
    
    yPosition += 15

    // Table rows with professional styling
    invoice.items.forEach((item, index) => {
      if (yPosition > 250) {
        pdf.addPage()
        yPosition = 30
      }

      // Row background
      const rowColor = index % 2 === 0 ? [255, 255, 255] : [248, 249, 250]
      pdf.setFillColor(rowColor[0], rowColor[1], rowColor[2])
      pdf.rect(20, yPosition - 3, 170, 12, 'F')
      
      // Row border
      pdf.setDrawColor(220, 220, 220)
      pdf.rect(20, yPosition - 3, 170, 12, 'S')

      pdf.setFontSize(10)
      pdf.setTextColor(colors.primary[0], colors.primary[1], colors.primary[2])
      pdf.setFont('helvetica', 'normal')
      pdf.text(item.description, 25, yPosition + 4)
      pdf.setFont('helvetica', 'normal')
      pdf.text(item.quantity.toString(), 100, yPosition + 4)
      pdf.setFont('helvetica', 'normal')
      pdf.text(this.formatCurrency(Number(item.unitPrice), invoice.company.currency), 120, yPosition + 4)
      pdf.setFont('helvetica', 'normal')
      pdf.text(this.formatCurrency(Number(item.total), invoice.company.currency), 140, yPosition + 4)
      
      // Received amount in green
      pdf.setTextColor(colors.accent[0], colors.accent[1], colors.accent[2])
      pdf.setFont('helvetica', 'bold')
      pdf.text(this.formatCurrency(Number((item as any).receivedAmount || 0), invoice.company.currency), 165, yPosition + 4)
      
      yPosition += 12
    })

    // Professional totals section
    yPosition += 20
    
    // Totals background with professional styling
    const totalsBoxWidth = 80
    const totalsBoxHeight = 50
    const totalsBoxX = 110
    
    // Main totals background
    pdf.setFillColor(colors.light[0], colors.light[1], colors.light[2])
    pdf.rect(totalsBoxX, yPosition, totalsBoxWidth, totalsBoxHeight, 'F')
    
    // Totals border
    pdf.setDrawColor(colors.primary[0], colors.primary[1], colors.primary[2])
    pdf.setLineWidth(2)
    pdf.rect(totalsBoxX, yPosition, totalsBoxWidth, totalsBoxHeight, 'S')
    pdf.setLineWidth(0.5)
    
    // Subtotal
    pdf.setFontSize(11)
    pdf.setTextColor(colors.primary[0], colors.primary[1], colors.primary[2])
    pdf.setFont('helvetica', 'normal')
    pdf.text('Subtotal:', totalsBoxX + 5, yPosition + 12)
    pdf.setFont('helvetica', 'normal')
    pdf.text(this.formatCurrency(Number(invoice.subtotal), invoice.company.currency), totalsBoxX + 50, yPosition + 12)
    
    // Divider line
    pdf.setDrawColor(colors.muted[0], colors.muted[1], colors.muted[2])
    pdf.line(totalsBoxX + 5, yPosition + 18, totalsBoxX + totalsBoxWidth - 5, yPosition + 18)
    
    // Total with emphasis
    pdf.setFontSize(14)
    pdf.setFont('helvetica', 'bold')
    pdf.setTextColor(colors.primary[0], colors.primary[1], colors.primary[2])
    pdf.text('TOTAL:', totalsBoxX + 5, yPosition + 28)
    pdf.setFont('helvetica', 'bold')
    pdf.text(this.formatCurrency(Number(invoice.total), invoice.company.currency), totalsBoxX + 50, yPosition + 28)
    
    // Divider line
    pdf.setDrawColor(colors.muted[0], colors.muted[1], colors.muted[2])
    pdf.line(totalsBoxX + 5, yPosition + 34, totalsBoxX + totalsBoxWidth - 5, yPosition + 34)
    
    // Received amount
    pdf.setFontSize(11)
    pdf.setFont('helvetica', 'normal')
    pdf.setTextColor(colors.accent[0], colors.accent[1], colors.accent[2])
    pdf.text('Received:', totalsBoxX + 5, yPosition + 40)
    pdf.setFont('helvetica', 'normal')
    pdf.text(this.formatCurrency(Number(invoice.receivedAmount || 0), invoice.company.currency), totalsBoxX + 50, yPosition + 40)
    
    // Remaining amount calculation
    const totalAmount = Number(invoice.total)
    const receivedAmount = Number(invoice.receivedAmount || 0)
    const remainingAmount = totalAmount - receivedAmount
    
    // Debug logging
    console.log('PDF Calculation Debug:', {
      total: totalAmount,
      received: receivedAmount,
      remaining: remainingAmount,
      formattedTotal: this.formatCurrency(totalAmount, invoice.company.currency),
      formattedReceived: this.formatCurrency(receivedAmount, invoice.company.currency),
      formattedRemaining: this.formatCurrency(remainingAmount, invoice.company.currency)
    })
    
    const remainingColor = remainingAmount > 0 ? colors.danger : colors.accent
    pdf.setTextColor(remainingColor[0], remainingColor[1], remainingColor[2])
    pdf.setFont('helvetica', 'bold')
    pdf.text('Remaining:', totalsBoxX + 5, yPosition + 46)
    pdf.setFont('helvetica', 'bold')
    pdf.text(this.formatCurrency(remainingAmount, invoice.company.currency), totalsBoxX + 50, yPosition + 46)

    // Payment info section
    if (invoice.paymentDate && invoice.paymentMethod) {
      yPosition += 60
      if (yPosition > 250) {
        pdf.addPage()
        yPosition = 30
      }
      
      // Payment info background
      pdf.setFillColor(colors.accent[0], colors.accent[1], colors.accent[2])
      pdf.rect(20, yPosition, 170, 20, 'F')
      
      pdf.setFontSize(12)
      pdf.setTextColor(255, 255, 255)
      pdf.setFont('helvetica', 'bold')
      pdf.text('PAYMENT RECEIVED', 25, yPosition + 8)
      
      pdf.setFontSize(10)
      pdf.setFont('helvetica', 'normal')
      pdf.text(`Date: ${this.formatDate(invoice.paymentDate)}`, 25, yPosition + 15)
      pdf.text(`Method: ${invoice.paymentMethod}`, 100, yPosition + 15)
      if (invoice.paymentReference) {
        pdf.text(`Reference: ${invoice.paymentReference}`, 25, yPosition + 22)
      }
    }

    // Notes section
    if (invoice.notes) {
      yPosition += 30
      if (yPosition > 250) {
        pdf.addPage()
        yPosition = 30
      }
      
      // Notes background
      pdf.setFillColor(colors.light[0], colors.light[1], colors.light[2])
      pdf.rect(20, yPosition, 170, 25, 'F')
      
      // Notes border
      pdf.setDrawColor(colors.primary[0], colors.primary[1], colors.primary[2])
      pdf.rect(20, yPosition, 170, 25, 'S')
      
      pdf.setFontSize(12)
      pdf.setTextColor(colors.primary[0], colors.primary[1], colors.primary[2])
      pdf.setFont('helvetica', 'bold')
      pdf.text('Notes:', 25, yPosition + 8)
      
      pdf.setFontSize(10)
      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(colors.primary[0], colors.primary[1], colors.primary[2])
      
      const splitNotes = pdf.splitTextToSize(invoice.notes, 160)
      pdf.text(splitNotes, 25, yPosition + 15)
    }
    
    // Footer
    yPosition += 40
    if (yPosition > 250) {
      pdf.addPage()
      yPosition = 30
    }
    
    // Footer line
    pdf.setDrawColor(colors.primary[0], colors.primary[1], colors.primary[2])
    pdf.setLineWidth(1)
    pdf.line(20, yPosition, 190, yPosition)
    
    // Footer text
    pdf.setFontSize(8)
    pdf.setTextColor(colors.muted[0], colors.muted[1], colors.muted[2])
    pdf.setFont('helvetica', 'normal')
    pdf.text('Thank you for your business!', 20, yPosition + 8)
    pdf.text(`Generated on ${new Date().toLocaleDateString()}`, 150, yPosition + 8)

    return pdf.output('blob')
  }

  private static createInvoiceHTML(invoice: InvoicePDFData): string {
    return `
      <div style="padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #2c3e50; line-height: 1.6; background: white; min-height: 100vh;">
        <!-- Professional Header -->
        <div style="background: linear-gradient(135deg, #2c3e50 0%, #34495e 100%); color: white; padding: 30px 40px; margin-bottom: 0;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <div style="display: flex; align-items: center; gap: 20px;">
              ${(invoice.company.logo || invoice.company.logoUrl) ? `<img src="${invoice.company.logo || invoice.company.logoUrl}" alt="Company Logo" style="height: 60px; width: auto; object-fit: contain; max-width: 150px; background: white; padding: 8px; border-radius: 8px;" />` : ''}
              <div>
                <h1 style="font-size: 36px; margin: 0; font-weight: 700; text-shadow: 2px 2px 4px rgba(0,0,0,0.3);">INVOICE</h1>
              </div>
            </div>
            <div style="background: rgba(255,255,255,0.1); padding: 20px; border-radius: 12px; backdrop-filter: blur(10px); min-width: 250px;">
              <div style="font-size: 14px;">
                <div style="margin-bottom: 8px; display: flex; justify-content: space-between;"><span>Invoice #:</span><span style="font-weight: 600;">${invoice.invoiceNumber}</span></div>
                <div style="margin-bottom: 8px; display: flex; justify-content: space-between;"><span>Date:</span><span>${this.formatDate(invoice.issueDate)}</span></div>
                <div style="margin-bottom: 8px; display: flex; justify-content: space-between;"><span>Due:</span><span>${this.formatDate(invoice.dueDate)}</span></div>
                <div style="display: flex; justify-content: space-between; align-items: center;"><span>Status:</span><span style="text-transform: uppercase; font-weight: bold; color: ${invoice.status === 'paid' ? '#27ae60' : invoice.status === 'overdue' ? '#e74c3c' : '#f39c12'}; padding: 4px 12px; border-radius: 20px; background: ${invoice.status === 'paid' ? 'rgba(39, 174, 96, 0.2)' : invoice.status === 'overdue' ? 'rgba(231, 76, 60, 0.2)' : 'rgba(243, 156, 18, 0.2)'}; border: 1px solid ${invoice.status === 'paid' ? '#27ae60' : invoice.status === 'overdue' ? '#e74c3c' : '#f39c12'};">${invoice.status}</span></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Company and Client Info -->
        <div style="padding: 40px; background: #f8f9fa;">
          <div style="display: flex; justify-content: space-between; gap: 30px; margin-bottom: 0;">
            <div style="background: white; padding: 25px; border-radius: 12px; flex: 1; box-shadow: 0 4px 6px rgba(0,0,0,0.1); border-left: 4px solid #2c3e50;">
              <h3 style="color: #2c3e50; margin-bottom: 20px; font-size: 20px; font-weight: 600; display: flex; align-items: center; gap: 10px;">
                <span style="background: #2c3e50; color: white; padding: 8px 12px; border-radius: 50%; font-size: 14px;">F</span>
                From:
              </h3>
              <div style="font-size: 14px;">
                <div style="font-size: 20px; font-weight: 700; color: #2c3e50; margin-bottom: 15px;">${invoice.company.name}</div>
                ${invoice.company.address ? `<div style="margin-bottom: 8px; color: #7f8c8d; line-height: 1.5; white-space: pre-line;">${invoice.company.address}</div>` : ''}
                ${invoice.company.phone ? `<div style="margin-bottom: 8px; color: #34495e;"><strong>📞 Phone:</strong> ${invoice.company.phone}</div>` : ''}
                <div style="margin-bottom: 8px; color: #34495e;"><strong>✉️ Email:</strong> ${invoice.company.email}</div>
               
              </div>
            </div>
            <div style="background: white; padding: 25px; border-radius: 12px; flex: 1; box-shadow: 0 4px 6px rgba(0,0,0,0.1); border-left: 4px solid #3498db;">
              <h3 style="color: #2c3e50; margin-bottom: 20px; font-size: 20px; font-weight: 600; display: flex; align-items: center; gap: 10px;">
                <span style="background: #3498db; color: white; padding: 8px 12px; border-radius: 50%; font-size: 14px;">B</span>
                Bill To:
              </h3>
              <div style="font-size: 14px;">
                <div style="font-size: 18px; font-weight: 700; color: #2c3e50; margin-bottom: 15px;">${invoice.clientName || invoice.project?.clientName || 'N/A'}</div>
                ${(invoice.clientEmail || invoice.project?.clientEmail) ? `<div style="margin-bottom: 8px; color: #7f8c8d;">✉️ ${invoice.clientEmail || invoice.project?.clientEmail}</div>` : ''}
                ${(invoice as any).clientPhone ? `<div style="margin-bottom: 8px; color: #34495e;">📞 ${(invoice as any).clientPhone}</div>` : ''}
                ${invoice.project ? `<div style="margin-top: 15px; padding-top: 15px; border-top: 2px solid #ecf0f1; color: #34495e;"><strong>📋 Project:</strong> ${invoice.project.name}</div>` : ''}
              </div>
            </div>
          </div>
        </div>

        <!-- Professional Items Table -->
        <div style="padding: 0 40px 40px 40px;">
          <div style="background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 8px 25px rgba(0,0,0,0.1);">
            <table style="width: 100%; border-collapse: collapse;">
              <thead>
                <tr style="background: linear-gradient(135deg, #2c3e50 0%, #34495e 100%);">
                  <th style="padding: 20px; text-align: left; color: white; font-weight: 600; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px;">Description</th>
                  <th style="padding: 20px; text-align: center; color: white; font-weight: 600; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; width: 80px;">Qty</th>
                  <th style="padding: 20px; text-align: right; color: white; font-weight: 600; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; width: 100px;">Rate</th>
                  <th style="padding: 20px; text-align: right; color: white; font-weight: 600; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; width: 100px;">Amount</th>
                  <th style="padding: 20px; text-align: right; color: white; font-weight: 600; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; width: 100px;">Received</th>
                </tr>
              </thead>
              <tbody>
                ${invoice.items.map((item, index) => `
                  <tr style="background-color: ${index % 2 === 0 ? '#ffffff' : '#f8f9fa'}; transition: background-color 0.3s ease;">
                    <td style="padding: 20px; border-bottom: 1px solid #ecf0f1; font-size: 14px; color: #2c3e50; font-weight: 500;">${item.description}</td>
                    <td style="padding: 20px; text-align: center; border-bottom: 1px solid #ecf0f1; font-size: 14px; color: #34495e; font-weight: 600;">${item.quantity}</td>
                    <td style="padding: 20px; text-align: right; border-bottom: 1px solid #ecf0f1; font-size: 14px; color: #2c3e50; font-weight: 500;">${this.formatCurrency(Number(item.unitPrice), invoice.company.currency)}</td>
                    <td style="padding: 20px; text-align: right; border-bottom: 1px solid #ecf0f1; font-size: 14px; font-weight: 600; color: #2c3e50;">${this.formatCurrency(Number(item.total), invoice.company.currency)}</td>
                    <td style="padding: 20px; text-align: right; border-bottom: 1px solid #ecf0f1; color: #27ae60; font-weight: 600; font-size: 14px;">${this.formatCurrency(Number((item as any).receivedAmount || 0), invoice.company.currency)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Professional Totals Section -->
        <div style="padding: 0 40px 40px 40px; display: flex; justify-content: flex-end;">
          <div style="width: 400px; background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%); padding: 30px; border-radius: 15px; box-shadow: 0 10px 30px rgba(0,0,0,0.1); border: 3px solid #2c3e50;">
            <div style="display: flex; justify-content: space-between; padding: 15px 0; border-bottom: 2px solid #dee2e6; font-size: 16px; color: #2c3e50;">
              <span style="font-weight: 600;">Subtotal:</span>
              <span style="font-weight: 600;">${this.formatCurrency(Number(invoice.subtotal), invoice.company.currency)}</span>
            </div>
           
            <div style="display: flex; justify-content: space-between; padding: 20px 0; font-size: 24px; font-weight: 700; border-bottom: 3px solid #2c3e50; color: #2c3e50; background: rgba(44, 62, 80, 0.05); margin: 0 -15px; padding-left: 15px; padding-right: 15px;">
              <span>TOTAL:</span>
              <span>${this.formatCurrency(Number(invoice.total), invoice.company.currency)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 15px 0; border-bottom: 2px solid #dee2e6; font-size: 16px;">
              <span style="color: #27ae60; font-weight: 600;">✅ Received:</span>
              <span style="color: #27ae60; font-weight: 600;">${this.formatCurrency(Number(invoice.receivedAmount || 0), invoice.company.currency)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 15px 0; font-size: 18px;">
              <span style="color: ${(Number(invoice.total) - Number(invoice.receivedAmount || 0)) > 0 ? '#e74c3c' : '#27ae60'}; font-weight: 700;">${(Number(invoice.total) - Number(invoice.receivedAmount || 0)) > 0 ? '⚠️ Remaining:' : '✅ Paid in Full:'}</span>
              <span style="color: ${(Number(invoice.total) - Number(invoice.receivedAmount || 0)) > 0 ? '#e74c3c' : '#27ae60'}; font-weight: 700;">${this.formatCurrency(Number(invoice.total) - Number(invoice.receivedAmount || 0), invoice.company.currency)}</span>
            </div>
          </div>
        </div>

        ${invoice.paymentDate && invoice.paymentMethod ? `
          <!-- Professional Payment Info -->
          <div style="padding: 0 40px 40px 40px;">
            <div style="background: linear-gradient(135deg, #27ae60 0%, #2ecc71 100%); padding: 25px; border-radius: 15px; box-shadow: 0 8px 25px rgba(39, 174, 96, 0.3);">
              <h4 style="color: white; margin: 0 0 15px 0; font-size: 20px; font-weight: 700; display: flex; align-items: center; gap: 10px;">
                <span style="background: rgba(255,255,255,0.2); padding: 8px 12px; border-radius: 50%; font-size: 16px;">✅</span>
                Payment Received
              </h4>
              <div style="color: white; font-size: 16px;">
                <div style="margin-bottom: 8px; display: flex; justify-content: space-between;"><strong>📅 Date:</strong> <span>${this.formatDate(invoice.paymentDate)}</span></div>
                <div style="margin-bottom: 8px; display: flex; justify-content: space-between;"><strong>💳 Method:</strong> <span>${invoice.paymentMethod}</span></div>
                ${invoice.paymentReference ? `<div style="display: flex; justify-content: space-between;"><strong>🔗 Reference:</strong> <span>${invoice.paymentReference}</span></div>` : ''}
              </div>
            </div>
          </div>
        ` : ''}

        ${invoice.notes ? `
          <!-- Professional Notes Section -->
          <div style="padding: 0 40px 40px 40px;">
            <div style="background: white; padding: 25px; border-radius: 15px; box-shadow: 0 8px 25px rgba(0,0,0,0.1); border-left: 5px solid #3498db;">
              <h4 style="color: #2c3e50; margin: 0 0 15px 0; font-size: 20px; font-weight: 700; display: flex; align-items: center; gap: 10px;">
                <span style="background: #3498db; color: white; padding: 8px 12px; border-radius: 50%; font-size: 16px;">📝</span>
                Notes
              </h4>
              <p style="color: #34495e; white-space: pre-wrap; font-size: 16px; line-height: 1.6; margin: 0;">${invoice.notes}</p>
            </div>
          </div>
        ` : ''}
        
        <!-- Professional Footer -->
        <div style="background: linear-gradient(135deg, #2c3e50 0%, #34495e 100%); color: white; padding: 30px 40px; text-align: center;">
          <div style="font-size: 18px; font-weight: 600; margin-bottom: 10px;">Thank you for your business!</div>
          <div style="font-size: 14px; opacity: 0.8;">Generated on ${new Date().toLocaleDateString()} | Professional Invoice System</div>
        </div>
      </div>
    `
  }

  static async downloadInvoicePDF(invoice: InvoicePDFData, method: 'html' | 'direct' = 'direct'): Promise<void> {
    try {
      const blob = method === 'html' 
        ? await this.generateFromHTML(invoice)
        : await this.generateDirectPDF(invoice)
      
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `invoice-${invoice.invoiceNumber}.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Error generating PDF:', error)
      throw new Error('Failed to generate PDF')
    }
  }
}
