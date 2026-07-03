import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { entries } = body

    if (!entries || !Array.isArray(entries)) {
      return NextResponse.json(
        { success: false, error: "Entries array is required" },
        { status: 400 }
      )
    }

    if (entries.length < 2) {
      return NextResponse.json(
        { success: false, error: "At least 2 entries are required", valid: false },
        { status: 400 }
      )
    }

    // Validate debit = credit
    let totalDebit = 0
    let totalCredit = 0
    const errors: string[] = []

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i]
      
      if (!entry.accountHeadId || !entry.entryType || !entry.amount) {
        errors.push(`Entry ${i + 1}: accountHeadId, entryType, and amount are required`)
        continue
      }

      if (!["debit", "credit"].includes(entry.entryType)) {
        errors.push(`Entry ${i + 1}: entryType must be 'debit' or 'credit'`)
        continue
      }

      const amount = parseFloat(entry.amount)
      if (isNaN(amount) || amount <= 0) {
        errors.push(`Entry ${i + 1}: amount must be a positive number`)
        continue
      }

      if (entry.entryType === "debit") {
        totalDebit += amount
      } else {
        totalCredit += amount
      }
    }

    const isBalanced = Math.abs(totalDebit - totalCredit) <= 0.01

    if (!isBalanced) {
      errors.push(`Debit (${totalDebit.toFixed(2)}) and Credit (${totalCredit.toFixed(2)}) must be equal`)
    }

    return NextResponse.json({
      success: true,
      valid: errors.length === 0,
      balanced: isBalanced,
      totalDebit,
      totalCredit,
      difference: Math.abs(totalDebit - totalCredit),
      errors: errors.length > 0 ? errors : undefined,
    })
  } catch (error) {
    console.error("Error validating voucher:", error)
    return NextResponse.json(
      { success: false, error: "Failed to validate voucher" },
      { status: 500 }
    )
  }
}

