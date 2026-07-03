import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// Raw-SQL backed because hrms_offices may not exist on older databases yet.
// Schema (apply via SQL one-time). Latitude/longitude are NULL-able so an
// office can be created without GPS — useful for remote/admin branches; just
// note that attendance location validation is skipped for those offices.
//   CREATE TABLE hrms_offices (
//     id          VARCHAR(191) PRIMARY KEY,
//     name        VARCHAR(191) NOT NULL,
//     address     TEXT NULL,
//     latitude    DECIMAL(10,8) NULL,
//     longitude   DECIMAL(11,8) NULL,
//     radius      INT NOT NULL DEFAULT 100,
//     companyId   VARCHAR(191) NOT NULL,
//     isActive    TINYINT(1) NOT NULL DEFAULT 1,
//     createdAt   DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
//     updatedAt   DATETIME(3) NOT NULL,
//     UNIQUE KEY hrms_offices_name_companyId (name, companyId),
//     INDEX hrms_offices_companyId (companyId),
//     CONSTRAINT hrms_offices_companyId_fkey FOREIGN KEY (companyId)
//       REFERENCES companies (id) ON DELETE CASCADE
//   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

function generateId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

// MySQL "table doesn't exist" — surfaces both as code 1146 and the
// PrismaClientKnownRequestError P2010 wrapping it. Detect by message text.
function isMissingTable(error: any): boolean {
  const msg = String(error?.message ?? error?.meta?.message ?? "")
  return /1146|doesn't exist|does not exist/i.test(msg) && /hrms_offices/i.test(msg)
}

const SETUP_HINT =
  "The hrms_offices table is missing. Run the SQL setup once: see " +
  "app/api/hrms/offices/route.ts comment block for the CREATE TABLE script."

function normalizeOffice(o: any) {
  return {
    ...o,
    latitude: o.latitude == null ? null : Number(o.latitude),
    longitude: o.longitude == null ? null : Number(o.longitude),
    radius: o.radius == null ? null : Number(o.radius),
    isActive: !!o.isActive,
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    try {
      const offices: any[] = await prisma.$queryRaw`
        SELECT id, name, address, latitude, longitude, radius,
               companyId, isActive, createdAt, updatedAt
        FROM hrms_offices
        WHERE companyId = ${user.companyId} AND isActive = 1
        ORDER BY name ASC
      `
      return NextResponse.json({ success: true, data: offices.map(normalizeOffice) })
    } catch (innerError: any) {
      // Graceful fallback when the table hasn't been created yet — return
      // an empty list with a setup hint so the page can render its empty
      // state instead of a generic 500.
      if (isMissingTable(innerError)) {
        return NextResponse.json({
          success: true,
          data: [],
          setupRequired: true,
          message: SETUP_HINT,
        })
      }
      throw innerError
    }
  } catch (error: any) {
    console.error("HRMS offices GET error:", error)
    const message = error?.message || "Failed to fetch offices"
    return NextResponse.json(
      {
        success: false,
        error: process.env.NODE_ENV === "production" ? "Failed to fetch offices" : message,
      },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
    if (!["admin", "super_admin", "hr_admin"].includes(user.role)) {
      return NextResponse.json({ success: false, error: "Insufficient permissions" }, { status: 403 })
    }

    const body = await request.json()
    const name = String(body.name || "").trim()
    const address = body.address ? String(body.address).trim() : null
    // lat/lng are optional — skip GPS validation if either is missing.
    const hasLat = body.latitude !== null && body.latitude !== undefined && body.latitude !== ""
    const hasLng = body.longitude !== null && body.longitude !== undefined && body.longitude !== ""
    const latitude: number | null = hasLat ? Number(body.latitude) : null
    const longitude: number | null = hasLng ? Number(body.longitude) : null
    const radius = body.radius != null ? Number(body.radius) : 100

    if (!name) {
      return NextResponse.json({ success: false, error: "Office name is required" }, { status: 400 })
    }
    if (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) {
      return NextResponse.json({ success: false, error: "Latitude must be between -90 and 90" }, { status: 400 })
    }
    if (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
      return NextResponse.json({ success: false, error: "Longitude must be between -180 and 180" }, { status: 400 })
    }
    if ((latitude === null) !== (longitude === null)) {
      return NextResponse.json(
        { success: false, error: "Provide both latitude and longitude, or leave both empty" },
        { status: 400 }
      )
    }
    if (!Number.isFinite(radius) || radius < 10 || radius > 100000) {
      return NextResponse.json({ success: false, error: "Radius must be between 10 and 100000 meters" }, { status: 400 })
    }

    const existing: any[] = await prisma.$queryRaw`
      SELECT id FROM hrms_offices
      WHERE name = ${name} AND companyId = ${user.companyId} AND isActive = 1
      LIMIT 1
    `
    if (existing.length > 0) {
      return NextResponse.json({ success: false, error: "An office with this name already exists" }, { status: 409 })
    }

    const id = generateId()
    const now = new Date()
    await prisma.$executeRaw`
      INSERT INTO hrms_offices
        (id, name, address, latitude, longitude, radius, companyId, isActive, createdAt, updatedAt)
      VALUES
        (${id}, ${name}, ${address}, ${latitude}, ${longitude}, ${radius},
         ${user.companyId}, 1, ${now}, ${now})
    `

    const created: any[] = await prisma.$queryRaw`
      SELECT id, name, address, latitude, longitude, radius,
             companyId, isActive, createdAt, updatedAt
      FROM hrms_offices WHERE id = ${id}
    `

    return NextResponse.json(
      { success: true, data: normalizeOffice(created[0]), message: "Office created successfully" },
      { status: 201 }
    )
  } catch (error: any) {
    console.error("HRMS offices POST error:", error)
    if (isMissingTable(error)) {
      return NextResponse.json(
        { success: false, error: SETUP_HINT, setupRequired: true },
        { status: 503 }
      )
    }
    const message = error?.message || "Failed to create office"
    return NextResponse.json(
      {
        success: false,
        error: process.env.NODE_ENV === "production" ? "Failed to create office" : message,
      },
      { status: 500 }
    )
  }
}
