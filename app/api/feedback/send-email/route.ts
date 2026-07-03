import { NextRequest, NextResponse } from "next/server"
import nodemailer from "nodemailer"

interface EmailData {
  feedbackId: string
  category: string
  message: string
  userEmail?: string
  userName?: string
  companyName?: string
  imageUrls?: string[]
}

export async function POST(request: NextRequest) {
  try {
    const body: EmailData = await request.json()
    
    // Create transporter (configure based on your email service)
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: parseInt(process.env.SMTP_PORT || "587"),
      secure: false, // true for 465, false for other ports
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    })
    
    // Email content
    const categoryEmojis: Record<string, string> = {
      bug: "🐛",
      feature: "💡",
      improvement: "⚡",
      "ui-ux": "🎨",
      performance: "⚡",
      other: "💬"
    }
    
    const emailSubject = `${categoryEmojis[body.category] || "📝"} New Feedback - ${body.category.toUpperCase()} - Duct Architect`
    
    let emailBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>New Feedback Received</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #3b82f6; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
    .content { background: #f8fafc; padding: 20px; border-radius: 0 0 8px 8px; }
    .feedback-item { background: white; padding: 15px; margin: 10px 0; border-radius: 6px; border-left: 4px solid #3b82f6; }
    .meta-info { color: #64748b; font-size: 14px; margin-bottom: 10px; }
    .message { background: #f1f5f9; padding: 15px; border-radius: 6px; margin: 15px 0; }
    .footer { text-align: center; color: #64748b; font-size: 12px; margin-top: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🚀 New Feedback Received</h1>
      <p>Duct Architect Feedback System</p>
    </div>
    
    <div class="content">
      <div class="feedback-item">
        <div class="meta-info">
          <strong>Feedback ID:</strong> ${body.feedbackId}<br>
          <strong>Category:</strong> ${categoryEmojis[body.category]} ${body.category.charAt(0).toUpperCase() + body.category.slice(1)}<br>
          <strong>Submitted by:</strong> ${body.userName || "Anonymous"} ${body.userEmail ? `(${body.userEmail})` : ""}<br>
          ${body.companyName ? `<strong>Company:</strong> ${body.companyName}<br>` : ""}
          <strong>Date:</strong> ${new Date().toLocaleString()}
        </div>
        
        <div class="message">
          <h3>Message:</h3>
          <p>${body.message.replace(/\n/g, '<br>')}</p>
        </div>
        
        ${body.imageUrls && body.imageUrls.length > 0 ? `
          <div>
            <h4>Attached Images:</h4>
            <ul>
              ${body.imageUrls.map(url => `<li><a href="${url}" target="_blank">${url}</a></li>`).join('')}
            </ul>
          </div>
        ` : ''}
      </div>
      
      <div style="margin-top: 20px; padding: 15px; background: #dbeafe; border-radius: 6px;">
        <h4>🔧 Next Steps:</h4>
        <ul>
          <li>Review the feedback in the admin dashboard</li>
          <li>Assign priority and status</li>
          <li>Respond to the user if contact information is available</li>
          <li>Track progress until resolution</li>
        </ul>
      </div>
    </div>
    
    <div class="footer">
      <p>This is an automated message from Duct Architect Feedback System</p>
      <p>Please do not reply to this email</p>
    </div>
  </div>
</body>
</html>
    `
    
    // Send email
    const info = await transporter.sendMail({
      from: `"Duct Architect Feedback" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
      to: process.env.FEEDBACK_EMAIL || "feedback@ductarchitect.com",
      subject: emailSubject,
      html: emailBody,
      // Include plain text version
      text: `
New Feedback Received - Duct Architect

Feedback ID: ${body.feedbackId}
Category: ${body.category}
Submitted by: ${body.userName || "Anonymous"} ${body.userEmail ? `(${body.userEmail})` : ""}
${body.companyName ? `Company: ${body.companyName}` : ""}
Date: ${new Date().toLocaleString()}

Message:
${body.message}

${body.imageUrls && body.imageUrls.length > 0 ? `
Attached Images:
${body.imageUrls.join('\n')}
` : ''}

---
This is an automated message from Duct Architect Feedback System
      `,
    })
    
    console.log("Feedback email sent:", info.messageId)
    
    return NextResponse.json({
      success: true,
      messageId: info.messageId,
    })
    
  } catch (error) {
    console.error("Error sending feedback email:", error)
    return NextResponse.json(
      { success: false, error: "Failed to send email" },
      { status: 500 }
    )
  }
}
