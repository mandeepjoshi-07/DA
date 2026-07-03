import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { clientActionSchema, clientUpdateSchema } from "@/lib/validations/client.validation"

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authUser = await getAuthenticatedUser(request)
    if (!authUser?.id) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    const user = await prisma.user.findUnique({ where: { id: authUser.id }, select: { companyId: true } })
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Company not found" }, { status: 404 })

    const { id } = await params
    const client = await prisma.client.findFirst({
      where: { id, companyId: user.companyId },
    })
    if (!client) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    return NextResponse.json({ success: true, data: client })
  } catch (error) {
    console.error("GET /api/clients/[id] error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authUser = await getAuthenticatedUser(request)
    if (!authUser?.id) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    const user = await prisma.user.findUnique({ where: { id: authUser.id }, select: { companyId: true, id: true } })
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Company not found" }, { status: 404 })

    const body = await request.json()
    const parsed = clientActionSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ success: false, error: "Invalid request body", details: parsed.error.errors }, { status: 400 })

    const { action, payload } = parsed.data as any
    const {id} = await params

    if (action === "update") {
      const updateData = clientUpdateSchema.parse({ ...payload, id })
      const existing = await prisma.client.findFirst({ where: { id, companyId: user.companyId } })
      if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })
      if (updateData.email) {
        const duplicate = await prisma.client.findFirst({ 
          where: { 
            email: updateData.email, 
            companyId: user.companyId,
            deletedAt: null,
            NOT: { id } 
          } 
        })
        if (duplicate) return NextResponse.json({ success: false, error: "Client with this email already exists" }, { status: 409 })
      }
      const updated = await prisma.client.update({
        where: { id },
        data: {
          name: updateData.name ?? undefined,
          email: updateData.email ?? undefined,
          phone: updateData.phone ?? undefined,
          companyName: updateData.companyName ?? undefined,
          address: updateData.address ?? undefined,
          notes: updateData.notes ?? undefined,
          isActive: updateData.isActive ?? undefined,
          updatedByUserId: user.id,
        },
      })
      return NextResponse.json({ success: true, data: updated, message: "Client updated" })
    }

    if (action === "softDelete") {
      const existing = await prisma.client.findFirst({ where: { id, companyId: user.companyId, deletedAt: null } })
      if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })
      const deleted = await prisma.client.update({ where: { id }, data: { deletedAt: new Date(), isActive: false, updatedByUserId: user.id } })
      return NextResponse.json({ success: true, data: deleted, message: "Client deleted" })
    }

    if (action === "restore") {
      const existing = await prisma.client.findFirst({ where: { id, companyId: user.companyId, deletedAt: { not: null } } })
      if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })
      const restored = await prisma.client.update({ where: { id }, data: { deletedAt: null, isActive: true, updatedByUserId: user.id } })
      return NextResponse.json({ success: true, data: restored, message: "Client restored" })
    }

    return NextResponse.json({ success: false, error: "Unsupported action" }, { status: 400 })
  } catch (error) {
    console.error("POST /api/clients/[id] error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}


