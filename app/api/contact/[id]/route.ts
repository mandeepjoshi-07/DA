import { type NextRequest, NextResponse } from "next/server"
import { contactUpdateSchema } from "@/lib/validations/contact.validation"
import { prisma } from "@/lib/db"

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = await params
    const body = await request.json()

    // Validate request body
    const validatedData = contactUpdateSchema.parse(body)
    const { status, notes } = validatedData

    // Update contact status and notes
    const updatedContact = await prisma.contact.update({
      where: { id },
      data: {
        status,
        notes: notes || null,
      },
    })

    return NextResponse.json({
      message: "Contact status updated successfully",
      contact: updatedContact,
    })
  } catch (error: any) {
    console.error("Update contact error:", error)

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

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params

    const contact = await prisma.contact.findUnique({
      where: { id },
    })

    if (!contact) {
      return NextResponse.json({ message: "Contact not found" }, { status: 404 })
    }

    return NextResponse.json({ contact })
  } catch (error: any) {
    console.error("Get contact error:", error)
    return NextResponse.json({ message: "Internal server error" }, { status: 500 })
  } finally {
    await prisma.$disconnect()
  }
}
