import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { emailService } from '@/lib/services/email.service'
import { generateDownloadToken } from '@/lib/utils/pdf-download-token'
import { getCompanyDateFormat, formatDateServer } from '@/lib/utils/server-date-format'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    
    if (!id) {
      return NextResponse.json({ success: false, error: "Purchase order ID is required" }, { status: 400 })
    }

    // Fetch purchase order with all related data
    const purchaseOrder = await prisma.purchaseOrder.findFirst({
      where: {
        id: id,
        companyId: user.companyId as any,
      },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            contactPerson: true,
            email: true,
            phone: true,
            address: true,
          },
        },
        items: {
          include: {
            item: {
              select: {
                id: true,
                name: true,
                unit: true,
                brand: true,
                model: true,
              },
            },
          },
        },
        company: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            address: true,
          },
        },
      },
    })

    if (!purchaseOrder) {
      return NextResponse.json({ success: false, error: "Purchase order not found" }, { status: 404 })
    }

    // Check if supplier has email
    if (!purchaseOrder.supplier.email) {
      return NextResponse.json({ 
        success: false, 
        error: "Supplier email is not available. Please update supplier information." 
      }, { status: 400 })
    }

    // Generate secure token for public PDF download
    const downloadToken = generateDownloadToken(id)
    
    // Generate public PDF URL with token
    const pdfUrl = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/api/purchase-orders/${id}/public-download-pdf?token=${downloadToken}`

    const companyDateFormat = user.companyId ? await getCompanyDateFormat(user.companyId) : 'DD/MM/YYYY'

    // Generate email HTML
    const emailHTML = generatePurchaseOrderEmailHTML(purchaseOrder, pdfUrl, companyDateFormat)

    // Send email
    if (!emailService) {
      return NextResponse.json({ 
        success: false, 
        error: "Email service is not configured" 
      }, { status: 500 })
    }

    const emailSent = await emailService.sendEmail({
      to: purchaseOrder.supplier.email,
      subject: `Purchase Order ${purchaseOrder.orderNumber} - ${purchaseOrder.company?.name || 'Company'}`,
      html: emailHTML,
      isHtml: true
    })

    if (!emailSent) {
      return NextResponse.json({ 
        success: false, 
        error: "Failed to send email. Please check email configuration." 
      }, { status: 500 })
    }

    // Update status to 'sent' if draft, always record emailSentAt
    await prisma.purchaseOrder.update({
      where: { id: id },
      data: {
        emailSentAt: new Date(),
        ...(purchaseOrder.status === 'draft' ? { status: 'sent' } : {}),
      },
    })

    return NextResponse.json({
      success: true,
      message: `Purchase order sent successfully to ${purchaseOrder.supplier.email}`,
    })
    
  } catch (error) {
    console.error('Send email error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to send email' },
      { status: 500 }
    )
  }
}

function generatePurchaseOrderEmailHTML(purchaseOrder: any, pdfUrl: string, dateFormat: string): string {
  const formatDate = (dateString: string | Date) => formatDateServer(dateString instanceof Date ? dateString.toISOString() : dateString, dateFormat)

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Purchase Order ${purchaseOrder.orderNumber}</title>
        <style>
            body {
                font-family: Arial, sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
            }
            .header {
                background-color: #f8f9fa;
                padding: 20px;
                border-radius: 5px;
                margin-bottom: 20px;
            }
            .header h1 {
                margin: 0;
                color: #1a1a1a;
            }
            .content {
                background-color: #ffffff;
                padding: 20px;
                border: 1px solid #e5e5e5;
                border-radius: 5px;
            }
            .info-section {
                margin-bottom: 20px;
            }
            .info-section h2 {
                font-size: 16px;
                color: #1a1a1a;
                margin-bottom: 10px;
                border-bottom: 2px solid #e5e5e5;
                padding-bottom: 5px;
            }
            .info-row {
                margin-bottom: 8px;
            }
            .info-label {
                font-weight: 600;
                color: #666;
            }
            .button {
                display: inline-block;
                padding: 14px 28px;
                background-color: #2563eb;
                color: #ffffff !important;
                text-decoration: none;
                border-radius: 8px;
                margin: 20px 0;
                font-weight: 700;
                font-size: 16px;
                text-align: center;
                transition: background-color 0.3s ease;
                border: none;
                cursor: pointer;
            }
            .button:hover {
                background-color: #1d4ed8;
            }
            .button-container {
                text-align: center;
                margin: 25px 0;
            }
                .button-container a{
                 color: #ffffff !important;
                }
            .footer {
                margin-top: 30px;
                padding-top: 20px;
                border-top: 1px solid #e5e5e5;
                color: #666;
                font-size: 14px;
            }
        </style>
    </head>
    <body>
        <div class="header">
            <h1>Purchase Order ${purchaseOrder.orderNumber}</h1>
        </div>
        
        <div class="content">
            <p>Dear ${purchaseOrder.supplier.contactPerson || purchaseOrder.supplier.name},</p>
            
            <p>We are pleased to send you the following purchase order:</p>
            
            <div class="info-section">
                <h2>Order Details</h2>
                <div class="info-row">
                    <span class="info-label">Order Number:</span> ${purchaseOrder.orderNumber}
                </div>
                <div class="info-row">
                    <span class="info-label">Order Date:</span> ${formatDate(purchaseOrder.orderDate)}
                </div>
                ${purchaseOrder.expectedDeliveryDate ? `
                <div class="info-row">
                    <span class="info-label">Expected Delivery Date:</span> ${formatDate(purchaseOrder.expectedDeliveryDate)}
                </div>
                ` : ''}
                <div class="info-row">
                    <span class="info-label">Total Amount:</span> ${purchaseOrder.currency || 'USD'} ${Number(purchaseOrder.totalAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
            </div>
            
            <div class="info-section">
                <h2>Items</h2>
                <ul>
                    ${purchaseOrder.items?.map((poItem: any) => `
                        <li>${poItem.quantity} x ${poItem.item.name} - ${poItem.item.unit || ''}</li>
                    `).join('') || ''}
                </ul>
            </div>
            
            ${purchaseOrder.notes ? `
            <div class="info-section">
                <h2>Notes</h2>
                <p>${purchaseOrder.notes}</p>
            </div>
            ` : ''}
            
            <p>Please find the detailed purchase order attached as a PDF document.</p>
            
            <div class="button-container">
                <a href="${pdfUrl}" class="button">Download Purchase Order PDF</a>
            </div>
            
            <p>If you have any questions or concerns regarding this purchase order, please do not hesitate to contact us.</p>
            
            <p>Thank you for your continued partnership.</p>
            
            <p>Best regards,<br>
            ${purchaseOrder.company?.name || 'Company'}</p>
        </div>
        
        <div class="footer">
            <p>This is an automated email. Please do not reply to this message.</p>
            <p>${purchaseOrder.company?.name || 'Company'} | ${purchaseOrder.company?.email || ''}</p>
        </div>
    </body>
    </html>
  `
}

