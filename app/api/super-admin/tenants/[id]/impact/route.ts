import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params
        const authResult = await requireSuperAdmin(request)
        if (authResult instanceof Response) return authResult

        const companyId = id

        // Fetch counts of dependent records
        const [
            userCount,
            projectCount,
            invoiceCount,
            enquiryCount,
            maintenanceRecordCount,
            inventoryCount,
            supplierCount,
            taskCount,
            workflowStageCount,
            purchaseOrderCount,
            procurementCount,
            stockOutCount,
            ductProjectCount,
        ] = await Promise.all([
            prisma.user.count({ where: { companyId } }),
            prisma.project.count({ where: { companyId } }),
            prisma.invoice.count({ where: { companyId } }),
            prisma.enquiry.count({ where: { companyId } }),
            prisma.maintenanceRecord.count({ where: { companyId } }),
            prisma.inventory.count({ where: { companyId } }),
            prisma.supplier.count({ where: { companyId } }),
            prisma.workflowTask.count({ where: { companyId } }),
            prisma.workflowStage.count({ where: { companyId } }),
            prisma.purchaseOrder.count({ where: { companyId } }),
            prisma.procurement.count({ where: { companyId } }),
            prisma.stockOut.count({ where: { companyId } }),
            prisma.ductProject.count({ where: { companyId } }),
        ])

        return NextResponse.json({
            success: true,
            data: {
                users: userCount,
                projects: projectCount,
                invoices: invoiceCount,
                enquiries: enquiryCount,
                maintenanceRecords: maintenanceRecordCount,
                inventory: inventoryCount,
                suppliers: supplierCount,
                tasks: taskCount,
                workflowStages: workflowStageCount,
                purchaseOrders: purchaseOrderCount,
                procurements: procurementCount,
                stockOuts: stockOutCount,
                ductProjects: ductProjectCount,
            },
        })
    } catch (error) {
        console.error("Error fetching tenant impact:", error)
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        )
    }
}
