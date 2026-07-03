import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

function normalizeOffice(o: any) {
  return {
    ...o,
    latitude: o.latitude == null ? null : Number(o.latitude),
    longitude: o.longitude == null ? null : Number(o.longitude),
    radius: o.radius == null ? null : Number(o.radius),
    isActive: !!o.isActive,
  }
}

async function requireAdmin(request: NextRequest) {
  const user = await getAuthenticatedUser(request)
  if (!user || !user.companyId) {
    return { error: NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 }) }
  }
  if (!["admin", "super_admin", "hr_admin"].includes(user.role)) {
    return { error: NextResponse.json({ success: false, error: "Insufficient permissions" }, { status: 403 }) }
  }
  return { user }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, error } = await requireAdmin(request)
    if (error) return error

    const { id } = await params
    const body = await request.json()
    const action = body.action || "update"

    const rows: any[] = await prisma.$queryRaw`
      SELECT id, companyId FROM hrms_offices WHERE id = ${id} LIMIT 1
    `
    if (rows.length === 0 || rows[0].companyId !== user!.companyId) {
      return NextResponse.json({ success: false, error: "Office not found" }, { status: 404 })
    }

    if (action === "delete") {
      // Soft delete; clear officeId on any users still pointing here.
      const now = new Date()
      await prisma.$executeRaw`
        UPDATE hrms_offices SET isActive = 0, updatedAt = ${now} WHERE id = ${id}
      `
      try {
        await prisma.$executeRaw`
          UPDATE users SET officeId = NULL WHERE officeId = ${id} AND companyId = ${user!.companyId}
        `
      } catch (e) {
        // users.officeId may not exist on older databases — ignore.
      }
      return NextResponse.json({ success: true, message: "Office deleted" })
    }

    // Update — distinguish "field not present" (leave alone) from
    // "field present but null/empty" (clear).
    const hasName      = "name"      in body
    const hasAddress   = "address"   in body
    const hasLatitude  = "latitude"  in body
    const hasLongitude = "longitude" in body
    const hasRadius    = "radius"    in body

    const name      = hasName      ? String(body.name ?? "").trim() : null
    const address   = hasAddress   ? (body.address ? String(body.address).trim() : null) : undefined
    const latitude: number | null =
      hasLatitude
        ? (body.latitude === null || body.latitude === "" ? null : Number(body.latitude))
        : (null as any) // fall-through ignored below via hasLatitude flag
    const longitude: number | null =
      hasLongitude
        ? (body.longitude === null || body.longitude === "" ? null : Number(body.longitude))
        : (null as any)
    const radius    = hasRadius    ? Number(body.radius) : null

    if (hasName && name === "") {
      return NextResponse.json({ success: false, error: "Office name is required" }, { status: 400 })
    }
    if (hasLatitude && latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) {
      return NextResponse.json({ success: false, error: "Latitude must be between -90 and 90" }, { status: 400 })
    }
    if (hasLongitude && longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
      return NextResponse.json({ success: false, error: "Longitude must be between -180 and 180" }, { status: 400 })
    }
    // If both are being changed in this request, both must be present-or-absent together.
    if (hasLatitude && hasLongitude && (latitude === null) !== (longitude === null)) {
      return NextResponse.json(
        { success: false, error: "Provide both latitude and longitude, or leave both empty" },
        { status: 400 }
      )
    }
    if (hasRadius && (!Number.isFinite(radius as number) || (radius as number) < 10 || (radius as number) > 100000)) {
      return NextResponse.json({ success: false, error: "Radius must be between 10 and 100000 meters" }, { status: 400 })
    }

    if (name) {
      const dup: any[] = await prisma.$queryRaw`
        SELECT id FROM hrms_offices
        WHERE name = ${name} AND companyId = ${user!.companyId}
          AND isActive = 1 AND id != ${id}
        LIMIT 1
      `
      if (dup.length > 0) {
        return NextResponse.json({ success: false, error: "An office with this name already exists" }, { status: 409 })
      }
    }

    // Build update SET dynamically while keeping it parameterized.
    const now = new Date()
    if (hasName && name) {
      await prisma.$executeRaw`UPDATE hrms_offices SET name = ${name}, updatedAt = ${now} WHERE id = ${id}`
    }
    if (hasAddress) {
      await prisma.$executeRaw`UPDATE hrms_offices SET address = ${address ?? null}, updatedAt = ${now} WHERE id = ${id}`
    }
    if (hasLatitude) {
      await prisma.$executeRaw`UPDATE hrms_offices SET latitude = ${latitude}, updatedAt = ${now} WHERE id = ${id}`
    }
    if (hasLongitude) {
      await prisma.$executeRaw`UPDATE hrms_offices SET longitude = ${longitude}, updatedAt = ${now} WHERE id = ${id}`
    }
    if (hasRadius) {
      await prisma.$executeRaw`UPDATE hrms_offices SET radius = ${radius}, updatedAt = ${now} WHERE id = ${id}`
    }

    const updated: any[] = await prisma.$queryRaw`
      SELECT id, name, address, latitude, longitude, radius,
             companyId, isActive, createdAt, updatedAt
      FROM hrms_offices WHERE id = ${id}
    `

    return NextResponse.json({ success: true, data: normalizeOffice(updated[0]) })
  } catch (error: any) {
    console.error("HRMS office update error:", error)
    const message = error?.message || "Failed to update office"
    return NextResponse.json(
      {
        success: false,
        error: process.env.NODE_ENV === "production" ? "Failed to update office" : message,
      },
      { status: 500 }
    )
  }
}
