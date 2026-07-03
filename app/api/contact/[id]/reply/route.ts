import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { emailService } from "@/lib/services/email.service"
import { prisma } from "@/lib/db"

const replySchema = z.object({
  subject: z.string().min(1, "Subject is required").max(200, "Subject must be less than 200 characters"),
  message: z.string().min(1, "Message is required").max(2000, "Message must be less than 2000 characters"),
})

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = await params
    const body = await request.json()

    // Validate request body
    const validatedData = replySchema.parse(body)
    const { subject, message } = validatedData

    // Get contact details
    const contact = await prisma.contact.findUnique({
      where: { id },
    })

    if (!contact) {
      return NextResponse.json({ message: "Contact not found" }, { status: 404 })
    }

    // Send reply email to the contact
    if (emailService) {
      const replyHtml = `
        <h2>${subject}</h2>
        <p>Dear ${contact.name},</p>
        <div style="background: #f5f5f5; padding: 15px; border-radius: 5px; margin: 10px 0;">
          ${message.replace(/\n/g, '<br>')}
        </div>
        <p>Best regards,<br>The Duct Architect Team</p>
        <hr>
        <p style="font-size: 12px; color: #666;">
          This is a reply to your message: "${contact.subject}"<br>
          Original message: ${contact.message}
        </p>
      `

      await emailService.sendEmail({
        to: contact.email,
        subject: subject,
        html: replyHtml,
      })
    }

    // Update contact status to responded
    await prisma.contact.update({
      where: { id },
      data: { status: "responded" },
    })

    return NextResponse.json({
      message: "Reply sent successfully",
      contactId: id,
    })
  } catch (error: any) {
    console.error("Send reply error:", error)

    if (error.name === "ZodError") {
      return NextResponse.json({ message: "Invalid input data", errors: error.errors }, { status: 400 })
    }

    if (error.code === "P2025") {
      return NextResponse.json({ message: "Contact not found" }, { status: 404 })
    }

    return NextResponse.json({ message: "Internal server error" }, { status: 500 })
  } finally {
    await prisma.$disconnect()
  }
}
