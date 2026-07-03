import type { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { readFile } from "fs/promises"
import path from "path"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const token = searchParams.get("token")

    if (!token) {
      return new Response("Missing download token.", { status: 400 })
    }

    // Validate token
    const lead = await (prisma as any).hvacTemplateLead.findUnique({
      where: { downloadToken: token },
    })

    if (!lead) {
      return new Response("Invalid or expired download link.", { status: 404 })
    }

    // Mark as downloaded (first time only)
    if (!lead.downloadedAt) {
      await (prisma as any).hvacTemplateLead.update({
        where: { id: lead.id },
        data: { downloadedAt: new Date() },
      })
    }

    // Serve the Excel file from /uploads/hvac/
    const filePath = path.join(process.cwd(), "uploads", "hvac", "HVAC Master Calculator Template.xlsx")

    let fileBuffer: Buffer
    try {
      fileBuffer = await readFile(filePath)
    } catch {
      // File not uploaded yet — return a friendly message
      return new Response(
        "Template file is not available yet. Please contact support@ductarchitect.com",
        { status: 503 }
      )
    }

    return new Response(new Uint8Array(fileBuffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="HVAC Master Calculator Template.xlsx"',
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("HVAC template download error:", error)
    return new Response("Internal server error", { status: 500 })
  }
}
