import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { verifyLocation, isValidCoordinates, type Coordinates } from "@/lib/utils/location-utils"
import { z } from "zod"

const schema = z.object({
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
    const { latitude, longitude, accuracy } = schema.parse(body)

    if (!isValidCoordinates(latitude, longitude)) {
      return NextResponse.json({ success: false, error: "Invalid coordinates" }, { status: 400 })
    }

    const record = await prisma.maintenanceRecord.findFirst({
      where: { id, companyId: worker.companyId!, assignedTo: worker.id },
      include: {
        project: {
          select: { latitude: true, longitude: true, locationAddress: true, locationCity: true, locationRadius: true },
        },
      },
    })
    if (!record) return NextResponse.json({ success: false, error: "Record not found" }, { status: 404 })

    if (record.status === "done") {
      return NextResponse.json({ success: false, error: "This task is already completed" }, { status: 400 })
    }
    if (record.status === "completed") {
      return NextResponse.json({ success: false, error: "Task is marked complete, please proceed to checkout" }, { status: 400 })
    }

    // Block if worker already has an active check-in elsewhere
    const activeAmc = await prisma.amc.findFirst({
      where: {
        companyId: worker.companyId!,
        OR: [
          { q1AssignedTo: worker.id, q1Status: "in_progress", q1CheckInTime: { not: null } },
          { q2AssignedTo: worker.id, q2Status: "in_progress", q2CheckInTime: { not: null } },
          { q3AssignedTo: worker.id, q3Status: "in_progress", q3CheckInTime: { not: null } },
          { q4AssignedTo: worker.id, q4Status: "in_progress", q4CheckInTime: { not: null } },
        ],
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
      where: { technicianId: worker.id, companyId: worker.companyId!, status: "in_progress", checkInTime: { not: null } },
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
      where: { assignedTo: worker.id, companyId: worker.companyId!, status: "in_progress", checkInTime: { not: null }, NOT: { id } },
      select: { title: true },
    })
    if (activeMaintenance) {
      return NextResponse.json({
        success: false,
        error: `You are already checked in to another task (${activeMaintenance.title}). Please complete it first.`,
        errorType: "already_checked_in",
      }, { status: 409 })
    }

    // Server-side location verification against project site
    const siteLat = record.project?.latitude != null ? Number(record.project.latitude) : null
    const siteLng = record.project?.longitude != null ? Number(record.project.longitude) : null
    const siteRadius = record.project?.locationRadius || 100
    const siteAddress = [record.project?.locationAddress, record.project?.locationCity].filter(Boolean).join(", ") || null

    let locationVerification = null
    if (siteLat !== null && siteLng !== null) {
      const workerCoords: Coordinates = { latitude, longitude }
      const siteCoords: Coordinates = { latitude: siteLat, longitude: siteLng }
      locationVerification = verifyLocation(workerCoords, siteCoords, siteRadius)
    }

    const checkInTime = new Date()
    const checkInLocation = {
      lat: latitude,
      lng: longitude,
      accuracy: accuracy ?? null,
      isWithinRadius: locationVerification?.isWithinRadius ?? null,
      distance: locationVerification?.distance ?? null,
      radius: siteRadius,
      message: locationVerification?.message ?? "No site location configured",
    }

    // Re-checkin from checked_out: restore to in_progress
    const newStatus = record.status === "checked_out" ? "in_progress" : record.status

    await prisma.maintenanceRecord.update({
      where: { id },
      data: {
        checkInTime,
        checkInLocation,
        ...(newStatus !== record.status ? { status: newStatus } : {}),
      },
    })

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
    }).catch(() => {})

    return NextResponse.json({
      success: true,
      data: {
        checkInTime: checkInTime.toISOString(),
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
    console.error("Worker maintenance check-in error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
