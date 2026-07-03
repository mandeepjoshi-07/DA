import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { verifyLocation, isValidCoordinates, type Coordinates } from "@/lib/utils/location-utils"
import { z } from "zod"

const schema = z.object({
  quarter: z.enum(["q1", "q2", "q3", "q4"]),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const worker = await getAuthenticatedWorker(request)
    if (!worker) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params
    const body = await request.json()
    const { quarter, latitude, longitude, accuracy } = schema.parse(body)

    if (!isValidCoordinates(latitude, longitude)) {
      return NextResponse.json({ success: false, error: "Invalid coordinates" }, { status: 400 })
    }

    const amc = await prisma.amc.findFirst({
      where: { id, companyId: worker.companyId! },
      include: {
        client: { select: { name: true, phone: true } },
        project: { select: { id: true, name: true, latitude: true, longitude: true, locationRadius: true } },
      },
    })

    if (!amc) return NextResponse.json({ success: false, error: "AMC not found" }, { status: 404 })

    const assignedField = `${quarter}AssignedTo`
    const assignedTo: string = (amc as any)[assignedField] ?? ""
    const assignedIds = assignedTo.split(",").map((s: string) => s.trim()).filter(Boolean)
    if (!assignedIds.includes(worker.id)) {
      return NextResponse.json({ success: false, error: "You are not assigned to this quarter" }, { status: 403 })
    }

    const qStatus = (amc as any)[`${quarter}Status`]
    if (qStatus === "done") {
      return NextResponse.json({ success: false, error: "This quarter is already completed" }, { status: 400 })
    }
    if (qStatus === "completed") {
      return NextResponse.json({ success: false, error: "This quarter is already marked as complete. Please proceed to checkout." }, { status: 400 })
    }

    // Block if worker already has an active check-in anywhere (AMC or service call)
    const activeAmc = await prisma.amc.findFirst({
      where: {
        companyId: worker.companyId!,
        OR: [
          { q1AssignedTo: worker.id, q1Status: "in_progress", q1CheckInTime: { not: null } },
          { q2AssignedTo: worker.id, q2Status: "in_progress", q2CheckInTime: { not: null } },
          { q3AssignedTo: worker.id, q3Status: "in_progress", q3CheckInTime: { not: null } },
          { q4AssignedTo: worker.id, q4Status: "in_progress", q4CheckInTime: { not: null } },
        ],
        NOT: { id },  // allow re-checkin on same AMC (idempotent)
      },
      select: { contractNo: true },
    })
    if (activeAmc) {
      return NextResponse.json({
        success: false,
        error: `You are already checked in to another task (AMC ${activeAmc.contractNo}). Please complete it first.`,
        errorType: "already_checked_in",
      }, { status: 409 })
    }
    const activeMachineAssignment = await prisma.machineAssignment.findFirst({
      where: { technicianId: worker.id, companyId: worker.companyId!, status: "in_progress" },
      include: { machineContract: { select: { machineName: true } } },
    })
    if (activeMachineAssignment) {
      return NextResponse.json({
        success: false,
        error: `You are already checked in to another task (${activeMachineAssignment.machineContract?.machineName ?? "Service Call"}). Please complete it first.`,
        errorType: "already_checked_in",
      }, { status: 409 })
    }
    const activeMaintenance = await prisma.maintenanceRecord.findFirst({
      where: { assignedTo: worker.id, companyId: worker.companyId!, status: "in_progress", checkInTime: { not: null } },
      select: { title: true },
    })
    if (activeMaintenance) {
      return NextResponse.json({
        success: false,
        error: `You are already checked in to another task (${activeMaintenance.title}). Please complete it first.`,
        errorType: "already_checked_in",
      }, { status: 409 })
    }

    // AMC site lat/lng is always source of truth; fall back to project
    const amcLat = (amc as any).latitude != null ? Number((amc as any).latitude) : null
    const amcLng = (amc as any).longitude != null ? Number((amc as any).longitude) : null
    const siteLat = amcLat ?? (amc.project?.latitude ? Number(amc.project.latitude) : null)
    const siteLng = amcLng ?? (amc.project?.longitude ? Number(amc.project.longitude) : null)
    const siteAddress = (amc as any).siteAddress ?? null
    const siteRadius = amc.project?.locationRadius ?? 100

    let locationVerification = null
    if (siteLat !== null && siteLng !== null) {
      const workerCoords: Coordinates = { latitude, longitude }
      const siteCoords: Coordinates = { latitude: siteLat, longitude: siteLng }
      locationVerification = verifyLocation(workerCoords, siteCoords, siteRadius)
    }

    const checkInTime = new Date()

    // Update AMC quarter status + store checkInTime
    await prisma.amc.update({
      where: { id },
      data: {
        [`${quarter}Status`]: "in_progress",
        [`${quarter}CheckInTime`]: checkInTime,
      } as any,
    })

    // Also update the linked maintenance record check-in time if exists
    const linkedRecord = await prisma.maintenanceRecord.findFirst({
      where: { amcId: id, amcQuarter: quarter, companyId: worker.companyId!, status: { notIn: ["cancelled", "completed"] } },
    })
    if (linkedRecord) {
      await prisma.maintenanceRecord.update({
        where: { id: linkedRecord.id },
        data: {
          status: "in_progress",
          checkInTime,
          checkInLocation: {
            lat: latitude,
            lng: longitude,
            accuracy: accuracy ?? null,
            isWithinRadius: locationVerification?.isWithinRadius ?? null,
            distance: locationVerification?.distance ?? null,
            radius: siteRadius,
          },
        },
      })
    }

    // Log location
    await prisma.locationLog.create({
      data: {
        userId: worker.id,
        companyId: worker.companyId!,
        latitude,
        longitude,
        accuracy: accuracy ?? null,
        timestamp: checkInTime,
      },
    })

    // Activity log (non-blocking)
    const clientName = amc.client?.name ?? null
    const contractNo: string = (amc as any).contractNo ?? ""
    prisma.activityLog.create({
      data: {
        action: "worker_check_in",
        description: `AMC check-in: ${contractNo} — ${quarter.toUpperCase()}${clientName ? ` — ${clientName}` : ""}`,
        metadata: JSON.stringify({
          amcId: id,
          type: "amc",
          contractNo,
          quarter,
          clientName,
          checkInTime: checkInTime.toISOString(),
          location: { latitude, longitude },
          isWithinRadius: locationVerification?.isWithinRadius ?? null,
          distance: locationVerification?.distance ?? null,
          projectId: amc.project?.id ?? null,
        }),
        projectId: amc.project?.id ?? null,
        userId: worker.id,
        companyId: worker.companyId!,
      },
    } as any).catch(() => {})

    return NextResponse.json({
      success: true,
      data: {
        checkInTime: checkInTime.toISOString(),
        quarter,
        maintenanceRecordId: linkedRecord?.id ?? null,
        location: {
          siteAddress,
          siteLatitude: siteLat,
          siteLongitude: siteLng,
          radius: siteRadius,
          workerLatitude: latitude,
          workerLongitude: longitude,
          distance: locationVerification?.distance ?? null,
          isWithinRadius: locationVerification?.isWithinRadius ?? null,
          message: locationVerification?.message ?? "No site location configured",
        },
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }
    console.error("AMC checkin error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
