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

    const assignment = await prisma.machineAssignment.findFirst({
      where: { id, companyId: worker.companyId!, technicianId: worker.id },
      include: {
        machineContract: {
          select: { id: true, machineNo: true, machineName: true, clientName: true, location: true, latitude: true, longitude: true, source: true },
        },
      },
    })

    if (!assignment) return NextResponse.json({ success: false, error: "Assignment not found" }, { status: 404 })
    if (assignment.status === "done") return NextResponse.json({ success: false, error: "Assignment already completed" }, { status: 400 })
    if (assignment.status === "completed") return NextResponse.json({ success: false, error: "Task is marked complete, please proceed to checkout" }, { status: 400 })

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
      where: { technicianId: worker.id, companyId: worker.companyId!, status: "in_progress", checkInTime: { not: null }, NOT: { id } },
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

    const siteLat = assignment.machineContract?.latitude != null ? Number(assignment.machineContract.latitude) : null
    const siteLng = assignment.machineContract?.longitude != null ? Number(assignment.machineContract.longitude) : null
    const siteAddress = assignment.machineContract?.location ?? null
    const siteRadius = 100 // default radius for service calls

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
    }

    await prisma.machineAssignment.update({
      where: { id },
      data: {
        status: "in_progress",
        checkInTime,
        visitDate: assignment.visitDate ?? checkInTime,
        checkInLocation,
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
    })

    // Activity log (non-blocking)
    const source = assignment.machineContract?.source ?? "Service"
    const machineName = assignment.machineContract?.machineName ?? "Machine"
    const clientName = assignment.machineContract?.clientName ?? ""
    const machineNo = assignment.machineContract?.machineNo ?? ""
    prisma.activityLog.create({
      data: {
        action: "worker_check_in",
        description: `${source} check-in: ${machineName} — ${clientName}`,
        metadata: JSON.stringify({
          assignmentId: id,
          type: source,
          machineName,
          machineNo,
          clientName,
          checkInTime: checkInTime.toISOString(),
          location: { latitude, longitude },
          isWithinRadius: locationVerification?.isWithinRadius ?? null,
          distance: locationVerification?.distance ?? null,
        }),
        projectId: null,
        userId: worker.id,
        companyId: worker.companyId!,
      },
    } as any).catch(() => {})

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
    console.error("Service call checkin error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
