import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"
import { format } from "date-fns"

export async function GET(request: NextRequest) {
  try {
    // Check if user is super admin
    const user = await requireSuperAdmin(request)
    if (!user || user instanceof Response) {
      return Response.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Fetch all transactions for export
    const transactions = await prisma.subscriptionPayment.findMany({
      include: {
        company: {
          select: {
            name: true,
            email: true,
            phone: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    })

    // Create CSV content
    const csvHeader = [
      "Transaction ID",
      "Company Name", 
      "Company Email",
      "Company Phone",
      "Subscription Plan",
      "Billing Cycle",
      "Amount",
      "Currency",
      "Status",
      "Payment ID",
      "Order ID",
      "Payment Method",
      "Start Date",
      "End Date",
      "Created At",
      "Updated At"
    ].join(",")

    const csvRows = transactions.map(transaction => [
      transaction.id,
      `"${transaction.company.name}"`,
      transaction.company.email,
      transaction.company.phone || "",
      transaction.subscriptionPlan,
      transaction.billingCycle,
      transaction.amount,
      transaction.currency,
      transaction.status,
      transaction.paymentId || "",
      transaction.orderId || "",
      transaction.paymentMethod || "",
      format(new Date(transaction.startDate), "yyyy-MM-dd HH:mm:ss"),
      transaction.endDate ? format(new Date(transaction.endDate), "yyyy-MM-dd HH:mm:ss") : "",
      format(new Date(transaction.createdAt), "yyyy-MM-dd HH:mm:ss"),
      format(new Date(transaction.updatedAt), "yyyy-MM-dd HH:mm:ss")
    ].join(","))

    const csvContent = [csvHeader, ...csvRows].join("\n")

    // Return CSV file
    return new Response(csvContent, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="transactions_${format(new Date(), "yyyy-MM-dd")}.csv"`
      }
    })
  } catch (error) {
    console.error("Error exporting transactions:", error)
    return Response.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
