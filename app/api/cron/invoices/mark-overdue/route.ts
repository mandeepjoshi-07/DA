import { type NextRequest, NextResponse } from "next/server"
import { markInvoicesOverdue } from "@/lib/services/invoice-overdue.service"

// Helper to verify cron key
function verifyCronKey(request: NextRequest): boolean {
  const cronKey = request.headers.get("x-cron-key")
  const expectedKey = process.env.CRON_SECRET
  
  if (!expectedKey) {
    console.error("[cron] CRON_SECRET environment variable is not set!")
    return false
  }
  
  if (!cronKey) {
    console.error("[cron] x-cron-key header is missing!")
    return false
  }
  
  return cronKey === expectedKey
}

// GET and POST both supported for flexibility
export async function GET(request: NextRequest) {
  if (!verifyCronKey(request)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })
  }

  try {
    const result = await markInvoicesOverdue({})
    return NextResponse.json({ 
      success: true, 
      message: `Checked ${result.checked} invoices, marked ${result.updated} as overdue`,
      ...result 
    })
  } catch (error: any) {
    console.error("[cron] mark-overdue error:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to mark overdue" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  if (!verifyCronKey(request)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })
  }

  try {
    const result = await markInvoicesOverdue({})
    return NextResponse.json({ 
      success: true, 
      message: `Checked ${result.checked} invoices, marked ${result.updated} as overdue`,
      ...result 
    })
  } catch (error: any) {
    console.error("[cron] mark-overdue error:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to mark overdue" },
      { status: 500 }
    )
  }
}


