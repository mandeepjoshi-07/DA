import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
// Avoid strict Prisma types here to prevent type errors before codegen
import { clientListQuerySchema, clientActionSchema, clientCreateSchema, clientUpdateSchema } from "@/lib/validations/client.validation"

export async function GET(request: NextRequest) {
  try {
    const authUser = await getAuthenticatedUser(request)
    if (!authUser?.id) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const user = await prisma.user.findUnique({ where: { id: authUser.id }, select: { companyId: true } })
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Company not found" }, { status: 404 })

    const { searchParams } = new URL(request.url)
    const queryParams = Object.fromEntries(searchParams.entries())
    const parsed = clientListQuerySchema.safeParse(queryParams)
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: "Invalid query parameters", details: parsed.error.errors }, { status: 400 })
    }

    const { page, limit, search, isActive, includeDeleted, sortBy, sortOrder } = parsed.data
    const pageNum = Number.parseInt(page)
    const limitNum = Number.parseInt(limit)
    const skip = (pageNum - 1) * limitNum

    const where: any = {
      companyId: user.companyId,
      deletedAt: includeDeleted === "true" ? undefined : null,
    }
    if (typeof isActive === "string") {
      where.isActive = isActive === "true"
    }
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } },
        { companyName: { contains: search } },
        { address: { contains: search } },
        { projects: { some: { name: { contains: search } } } },
      ]
    }

    const orderBy: any = {}
    if (sortBy) {
      if (sortBy === "name") orderBy.name = sortOrder || "asc"
      if (sortBy === "createdAt") orderBy.createdAt = sortOrder || "desc"
      if (sortBy === "updatedAt") orderBy.updatedAt = sortOrder || "desc"
    } else {
      orderBy.updatedAt = "desc"
    }

    const totalCount = await prisma.client.count({ where })
    const clients = await prisma.client.findMany({
      where,
      orderBy,
      skip,
      take: limitNum,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        companyName: true,
        address: true,
        notes: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    const totalPages = Math.ceil(totalCount / limitNum)
    const response = {
      data: clients.map((c: any) => ({
        ...c,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
      })),
      page: pageNum,
      pageSize: limitNum,
      total: totalCount,
      totalPages,
    }

    return NextResponse.json({ success: true, data: response })
  } catch (error) {
    console.error("GET /api/clients error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authUser = await getAuthenticatedUser(request)
    if (!authUser?.id) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const user = await prisma.user.findUnique({ where: { id: authUser.id }, select: { companyId: true, id: true } })
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Company not found" }, { status: 404 })

    const body = await request.json()
    const parsed = clientActionSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: "Invalid request body", details: parsed.error.errors }, { status: 400 })
    }

    const { action, payload } = parsed.data as any

    if (action === "create") {
      const createData = clientCreateSchema.parse(payload)

      if (createData.email) {
        const exists = await prisma.client.findFirst({ 
          where: { 
            email: createData.email, 
            companyId: user.companyId,
            deletedAt: null
          } 
        })
        if (exists) return NextResponse.json({ success: false, error: "Client with this email already exists" }, { status: 409 })
      }

      const created = await prisma.client.create({
        data: {
          ...createData,
          companyId: user.companyId,
          createdByUserId: user.id,
        },
      })
      return NextResponse.json({ success: true, data: created, message: "Client created" }, { status: 201 })
    }

    if (action === "update") {
      const updateData = clientUpdateSchema.parse(payload)

      const existing = await prisma.client.findFirst({ where: { id: updateData.id, companyId: user.companyId } })
      if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

      if (updateData.email) {
        const duplicate = await prisma.client.findFirst({
          where: { 
            email: updateData.email, 
            companyId: user.companyId, 
            deletedAt: null,
            NOT: { id: updateData.id } 
          },
        })
        if (duplicate) return NextResponse.json({ success: false, error: "Client with this email already exists" }, { status: 409 })
      }

      const updated = await prisma.client.update({
        where: { id: updateData.id },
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
      const { id } = payload as { id: string }
      const existing = await prisma.client.findFirst({ where: { id, companyId: user.companyId, deletedAt: null } })
      if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })
      const deleted = await prisma.client.update({ where: { id }, data: { deletedAt: new Date(), isActive: false, updatedByUserId: user.id } })
      return NextResponse.json({ success: true, data: deleted, message: "Client deleted" })
    }

    if (action === "restore") {
      const { id } = payload as { id: string }
      const existing = await prisma.client.findFirst({ where: { id, companyId: user.companyId, deletedAt: { not: null } } })
      if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })
      const restored = await prisma.client.update({ where: { id }, data: { deletedAt: null, isActive: true, updatedByUserId: user.id } })
      return NextResponse.json({ success: true, data: restored, message: "Client restored" })
    }

    return NextResponse.json({ success: false, error: "Unsupported action" }, { status: 400 })
  } catch (error: any) {
    console.error("POST /api/clients error:", error)
    // Handle duplicate key for MySQL
    if (error?.code === "P2002" || error?.code === "ER_DUP_ENTRY") {
      return NextResponse.json({ success: false, error: "Duplicate value" }, { status: 409 })
    }
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}


