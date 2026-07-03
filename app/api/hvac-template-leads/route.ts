import type { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { emailService } from "@/lib/services/email.service"
import { randomBytes } from "crypto"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { firstName, lastName, email, phone, company, country, hvacRole } = body

    if (!firstName || !lastName || !email) {
      return Response.json(
        { success: false, error: "First name, last name, and email are required." },
        { status: 400 }
      )
    }

    const emailLower = email.toLowerCase().trim()

    // Generate a secure unique download token
    const downloadToken = randomBytes(32).toString("hex")

    // Upsert lead — if same email submits again, refresh token
    await (prisma as any).hvacTemplateLead.upsert({
      where: { downloadToken: downloadToken },
      update: {},
      create: {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: emailLower,
        phone: phone?.trim() || null,
        company: company?.trim() || null,
        country: country?.trim() || null,
        hvacRole: hvacRole?.trim() || null,
        downloadToken,
      },
    })

    // Build the download URL
    const baseUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.NEXT_PUBLIC_BASE_URL ||
      "https://ductarchitect.com"
    const downloadUrl = `${baseUrl}/api/hvac-template-leads/download?token=${downloadToken}`

    // Send email with download link
    if (emailService) {
      await emailService.sendHvacTemplateDownloadEmail(emailLower, firstName.trim(), downloadUrl)
    }

    return Response.json({ success: true, message: "Check your email for the download link." })
  } catch (error) {
    console.error("HVAC template lead error:", error)
    return Response.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
