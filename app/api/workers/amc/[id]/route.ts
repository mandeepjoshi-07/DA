import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"

const VALID_QUARTERS = ["q1", "q2", "q3", "q4"] as const
type Quarter = typeof VALID_QUARTERS[number]

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const worker = await getAuthenticatedWorker(request)
    if (!worker) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params
    const { searchParams } = new URL(request.url)
    const q = searchParams.get("quarter") as Quarter | null

    if (!q || !VALID_QUARTERS.includes(q)) {
      return NextResponse.json(
        { success: false, error: "quarter param required (q1|q2|q3|q4)" },
        { status: 400 }
      )
    }

    const amc = await prisma.amc.findFirst({
      where: { id, companyId: worker.companyId! },
      include: {
        client: { select: { id: true, name: true, phone: true, email: true } },
        project: {
          select: {
            id: true, name: true,
            latitude: true, longitude: true, locationRadius: true,
            locationAddress: true, locationCity: true, locationState: true, locationZip: true,
          },
        },
        machines: {
          include: {
            inventoryItem: { select: { id: true, name: true, category: true } },
          },
        },
      },
    })

    if (!amc) return NextResponse.json({ success: false, error: "AMC not found" }, { status: 404 })

    // Parse JSON fields safely
    const beforePhotosRaw: string | null = (amc as any)[`${q}BeforePhotos`] ?? null
    const afterPhotosRaw: string | null  = (amc as any)[`${q}AfterPhotos`] ?? null
    const partsRaw: string | null        = (amc as any)[`${q}Parts`] ?? null

    let beforePhotos: string[] = []
    let afterPhotos: string[]  = []
    let parts: any[]           = []

    try { beforePhotos = beforePhotosRaw ? JSON.parse(beforePhotosRaw) : [] } catch { beforePhotos = [] }
    try { afterPhotos  = afterPhotosRaw  ? JSON.parse(afterPhotosRaw)  : [] } catch { afterPhotos  = [] }
    try { parts        = partsRaw        ? JSON.parse(partsRaw)        : [] } catch { parts        = [] }

    const assignedTo: string = (amc as any)[`${q}AssignedTo`] ?? ""
    const isAssignedToMe = assignedTo.split(",").map((s: string) => s.trim()).includes(worker.id)

    // Fetch linked maintenance record for this quarter
    const maintenanceRecord = await prisma.maintenanceRecord.findFirst({
      where: {
        amcId: id,
        amcQuarter: q,
        companyId: worker.companyId!,
        status: { notIn: ["cancelled"] },
      },
      select: {
        id: true,
        amcQuarter: true,
        status: true,
        completedDate: true,
        actualDuration: true,
        completionNotes: true,
        beforeServiceImages: true,
        afterServiceImages: true,
        partsUsed: true,
        checkInTime: true,
        checkInLocation: true,
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({
      success: true,
      data: {
        amcId:        amc.id,
        contractNo:   amc.contractNo,
        description:  amc.description,
        amcType:      amc.amcType,
        status:       amc.status,
        startDate:    amc.startDate?.toISOString() ?? null,
        endDate:      amc.endDate?.toISOString()   ?? null,
        amount:       amc.amount,
        currency:     amc.currency,
        siteAddress:  (amc as any).siteAddress  ?? null,
        siteLatitude: (amc as any).latitude     ?? null,
        siteLongitude:(amc as any).longitude    ?? null,
        contactPerson: amc.contactPerson ?? null,
        contactPhone:  amc.contactPhone  ?? null,
        contactEmail:  amc.contactEmail  ?? null,
        client:    amc.client,
        project:   amc.project,
        machines:  amc.machines,
        // Single quarter data
        quarter:         q,
        isAssignedToMe,
        quarterStatus:   (amc as any)[`${q}Status`]          ?? "pending",
        assignedTo:      assignedTo || null,
        servicingDate:   (amc as any)[`${q}ServicingDate`]?.toISOString()  ?? null,
        qStartDate:      (amc as any)[`${q}StartDate`]?.toISOString()      ?? null,
        qEndDate:        (amc as any)[`${q}EndDate`]?.toISOString()        ?? null,
        checkInTime:     (amc as any)[`${q}CheckInTime`]?.toISOString()    ?? null,
        completedAt:     (amc as any)[`${q}CompletedAt`]?.toISOString()    ?? null,
        timeTaken:       (amc as any)[`${q}TimeTaken`]       ?? null,
        completionNotes: (amc as any)[`${q}CompletionNotes`] ?? null,
        billing:         (amc as any)[`${q}Billing`]         ?? null,
        billingNotes:    (amc as any)[`${q}BillingNotes`]    ?? null,
        beforePhotos,
        afterPhotos,
        parts,
        maintenanceRecord: maintenanceRecord ?? null,
      },
    })
  } catch (error) {
    console.error("AMC worker detail error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
