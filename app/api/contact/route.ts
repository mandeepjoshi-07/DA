import { type NextRequest, NextResponse } from "next/server"
import { contactSchema } from "@/lib/validations/contact.validation"
import { prisma } from "@/lib/db"
import { emailService } from "@/lib/services/email.service"
import { verifyRecaptcha } from "@/lib/recaptcha"

// Public API endpoint - no authentication required
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Validate request body
    const validatedData = contactSchema.parse(body)
    const { name, email, phone, subject, message, recaptchaToken } = validatedData

    // Verify reCAPTCHA
    if (recaptchaToken) {
      const isRecaptchaValid = await verifyRecaptcha(recaptchaToken)
      if (!isRecaptchaValid) {
        return NextResponse.json({
          message: "reCAPTCHA verification failed. Please try again.",
          error: "RECAPTCHA_FAILED",
        }, { status: 400 })
      }
    } else {
      return NextResponse.json({
        message: "reCAPTCHA verification is required.",
        error: "RECAPTCHA_MISSING",
      }, { status: 400 })
    }

    // Check for duplicate email within the last 24 hours
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const existingContact = await prisma.contact.findFirst({
      where: {
        email: email.toLowerCase(),
        createdAt: {
          gte: twentyFourHoursAgo,
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    if (existingContact) {
      return NextResponse.json({
        message: "You have already submitted a contact form recently. Please wait 24 hours before submitting again.",
        error: "DUPLICATE_EMAIL",
        lastSubmission: existingContact.createdAt,
      }, { status: 429 }) // Too Many Requests
    }

    // Get client IP and user agent
    const forwarded = request.headers.get("x-forwarded-for")
    const ipAddress = forwarded ? forwarded.split(",")[0] : request.headers.get("x-real-ip") || "unknown"
    const userAgent = request.headers.get("user-agent") || "unknown"

    // Store contact message in database
    const contact = await prisma.contact.create({
      data: {
        name,
        email: email.toLowerCase(), // Store email in lowercase for consistency
        phone: phone || null,
        subject,
        message: message && message.trim() !== '' ? message : null,
        ipAddress,
        userAgent,
        source: "website",
        status: "new",
      },
    })

    // Send confirmation email to customer
    if (emailService) {
      try {
        // Parse name into first and last name
        const nameParts = name.trim().split(' ')
        const firstName = nameParts[0] || ''
        const lastName = nameParts.slice(1).join(' ') || ''

        // Send confirmation email to customer using email service template
        await emailService.sendContactUsConfirmation({
          firstName,
          lastName,
          email,
          phone: phone || undefined,
          subject,
          message: message && message.trim() !== '' ? message : undefined,
          supportCenterUrl: process.env.SUPPORT_CENTER_URL || 'https://ductarchitect.com/support'
        })
        console.log(`Contact confirmation email sent to ${email} for contact ${contact.id}`)
      } catch (emailError) {
        console.error('Failed to send contact confirmation email:', emailError)
        // Don't fail the API call if email fails
      }
    } else {
      console.warn('Email service not available - contact stored in database only')
    }

    return NextResponse.json({
      message: "Thank you for your message. We'll get back to you soon!",
      contactId: contact.id,
    })
  } catch (error: any) {
    console.error("Contact form error:", error)

    if (error.name === "ZodError") {
      return NextResponse.json({ message: "Invalid input data", errors: error.errors }, { status: 400 })
    }

    return NextResponse.json({ message: "Internal server error" }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const status = searchParams.get("status")
    const source = searchParams.get("source")
    const search = searchParams.get("search")

    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {}
    if (status && status !== "all") where.status = status
    if (source && source !== "all") where.source = source
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { subject: { contains: search, mode: "insensitive" } },
        { message: { contains: search, mode: "insensitive" } },
      ]
    }

    // Get contacts with pagination
    const [contacts, totalCount] = await Promise.all([
      prisma.contact.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          subject: true,
          message: true,
          status: true,
          source: true,
          ipAddress: true,
          notes: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.contact.count({ where }),
    ])

    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      contacts,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    })
  } catch (error: any) {
    console.error("Get contacts error:", error)
    return NextResponse.json({ message: "Internal server error" }, { status: 500 })
  }
}
