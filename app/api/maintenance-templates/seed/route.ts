import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { copyMasterTemplatesToCompany } from "@/lib/utils/maintenance-template-master"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Copy master templates to the user's company
    const copiedTemplates = await copyMasterTemplatesToCompany(user.companyId!, user.id)

    return NextResponse.json({
      success: true,
      data: {
        created: copiedTemplates.length,
        templates: copiedTemplates,
      },
      message: `Successfully copied ${copiedTemplates.length} master maintenance template(s) to your company.`,
    })
  } catch (error: any) {
    console.error("Error copying master maintenance templates:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
