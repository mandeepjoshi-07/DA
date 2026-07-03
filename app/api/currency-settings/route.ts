import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { getCompanyCurrencyConfig, updateCompanyCurrencyConfig, SUPPORTED_CURRENCIES } from "@/lib/utils/currency-config"
import { z } from "zod"

const updateCurrencySchema = z.object({
  currency: z.string().min(1, "Currency code is required"),
  currencySymbol: z.string().min(1, "Currency symbol is required"),
  currencyName: z.string().min(1, "Currency name is required"),
  decimalPlaces: z.number().int().min(0).max(4, "Decimal places must be between 0 and 4"),
  thousandSeparator: z.string().length(1, "Thousand separator must be a single character"),
  decimalSeparator: z.string().length(1, "Decimal separator must be a single character"),
  symbolPosition: z.enum(["before", "after"], {
    errorMap: () => ({ message: "Symbol position must be 'before' or 'after'" })
  })
})

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    if (!user.companyId) {
      return NextResponse.json(
        { success: false, error: "User not associated with a company" },
        { status: 400 }
      )
    }

    // Check if user has permission to view currency settings
    if (!["admin", "manager", "super_admin"].includes(user.role)) {
      return NextResponse.json(
        { success: false, error: "Insufficient permissions to view currency settings" },
        { status: 403 }
      )
    }

    const currencyConfig = await getCompanyCurrencyConfig(user.companyId)

    return NextResponse.json({
      success: true,
      data: {
        currencyConfig,
        supportedCurrencies: SUPPORTED_CURRENCIES
      }
    })

  } catch (error) {
    console.error("Get currency settings error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    if (!user.companyId) {
      return NextResponse.json(
        { success: false, error: "User not associated with a company" },
        { status: 400 }
      )
    }

    // Check if user has permission to update currency settings
    if (!["admin", "manager", "super_admin"].includes(user.role)) {
      return NextResponse.json(
        { success: false, error: "Insufficient permissions to update currency settings" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const validatedData = updateCurrencySchema.parse(body)

    const updatedConfig = await updateCompanyCurrencyConfig(user.companyId, validatedData)

    return NextResponse.json({
      success: true,
      data: {
        currencyConfig: updatedConfig
      },
      message: "Currency settings updated successfully"
    })

  } catch (error) {
    console.error("Update currency settings error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: error.errors[0].message,
        },
        { status: 400 },
      )
    }

    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
