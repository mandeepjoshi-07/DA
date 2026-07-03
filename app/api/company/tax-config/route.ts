import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { taxConfigSchema } from "@/lib/validations/settings.validation"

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

    // Check if user has permission to view tax configuration
    if (!["admin", "owner", "manager", "super_admin"].includes(user.role)) {
      return NextResponse.json(
        { success: false, error: "Insufficient permissions to view tax configuration" },
        { status: 403 }
      )
    }

    // Get company tax configuration
    const company = await prisma.company.findUnique({
      where: { id: user.companyId },
      select: {
        taxCountry: true,
        taxState: true,
        isVatRegistered: true,
        taxRegistrationNumber: true,
        taxRateDefault: true,
        taxType: true,
        taxCurrency: true,
        invoiceNote: true,
        quotationTerms: true,
      }
    })

    if (!company) {
      return NextResponse.json(
        { success: false, error: "Company not found" },
        { status: 404 }
      )
    }

    const taxConfig = {
      taxCountry: company.taxCountry || "",
      taxState: company.taxState || "",
      isVatRegistered: company.isVatRegistered || false,
      taxRegistrationNumber: company.taxRegistrationNumber || "",
      taxRateDefault: company.taxRateDefault ? Number(company.taxRateDefault) : undefined,
      taxType: company.taxType || "",
      taxCurrency: company.taxCurrency || "",
      invoiceNote: company.invoiceNote || "",
      quotationTerms: company.quotationTerms || "",
    }

    return NextResponse.json({
      success: true,
      data: taxConfig
    })
  } catch (error) {
    console.error("Get tax configuration error:", error)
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

    // Check if user has permission to update tax configuration
    if (!["admin", "owner", "manager", "super_admin"].includes(user.role)) {
      return NextResponse.json(
        { success: false, error: "Insufficient permissions to update tax configuration" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const validatedData = taxConfigSchema.parse(body)

    // Update company tax configuration
    const updatedCompany = await prisma.company.update({
      where: { id: user.companyId },
      data: {
        taxCountry: validatedData.taxCountry || null,
        taxState: validatedData.taxState || null,
        isVatRegistered: validatedData.isVatRegistered,
        taxRegistrationNumber: validatedData.taxRegistrationNumber || null,
        taxRateDefault: validatedData.taxRateDefault ? validatedData.taxRateDefault : null,
        taxType: validatedData.taxType || null,
        taxCurrency: validatedData.taxCurrency || null,
        invoiceNote: validatedData.invoiceNote || null,
        quotationTerms: validatedData.quotationTerms || null,
      },
      select: {
        taxCountry: true,
        taxState: true,
        isVatRegistered: true,
        taxRegistrationNumber: true,
        taxRateDefault: true,
        taxType: true,
        taxCurrency: true,
        invoiceNote: true,
        quotationTerms: true,
      }
    })

    const taxConfig = {
      taxCountry: updatedCompany.taxCountry || "",
      taxState: updatedCompany.taxState || "",
      isVatRegistered: updatedCompany.isVatRegistered || false,
      taxRegistrationNumber: updatedCompany.taxRegistrationNumber || "",
      taxRateDefault: updatedCompany.taxRateDefault ? Number(updatedCompany.taxRateDefault) : undefined,
      taxType: updatedCompany.taxType || "",
      taxCurrency: updatedCompany.taxCurrency || "",
      invoiceNote: updatedCompany.invoiceNote || "",
      quotationTerms: updatedCompany.quotationTerms || "",
    }

    return NextResponse.json({
      success: true,
      data: taxConfig,
      message: "Tax configuration updated successfully"
    })
  } catch (error) {
    console.error("Update tax configuration error:", error)

    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json(
        {
          success: false,
          error: "Validation error",
          details: error.message,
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
