import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import * as ExcelJS from 'exceljs'
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { id: projectId } = params

    // Verify the project belongs to the same company
    const project = await prisma.project.findFirst({
      where: { id: projectId, companyId: user.companyId || '' },
      select: { id: true, name: true, clientName: true, unitSystem: true }
    })

    if (!project) {
      return NextResponse.json(
        { success: false, error: "Project not found" },
        { status: 404 }
      )
    }

    const companyDateFormat = await getCompanyDateFormat(user.companyId as string)

    // Fetch all HVAC calculations linked to this project
    const calculations = await (prisma as any).hvacCalculation.findMany({
      where: { projectId: projectId },
      select: {
        id: true,
        spaceName: true,
        sizeSqrft: true,
        sizeCuft: true,
        rev: true,
        spaceInput: true,
        spaceOutput: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' }
    })

    if (!calculations || calculations.length === 0) {
      return NextResponse.json(
        { success: false, error: "No HVAC calculations found for this project" },
        { status: 404 }
      )
    }

    const isSI = ((project as any).unitSystem || 'Imperial') === 'SI'
    const areaHeader   = isSI ? 'Area (Sq M)'   : 'Area (Sq Ft)'
    const volumeHeader = isSI ? 'Volume (Cu M)' : 'Volume (Cu Ft)'
    // Conversion helpers
    const cvArea   = (sqft: number) => isSI ? Math.round(sqft * 0.0929 * 100) / 100 : sqft
    const cvVolume = (cuft: number) => isSI ? Math.round(cuft * 0.0283 * 100) / 100 : cuft

    // Build workbook
    const workbook = new ExcelJS.Workbook()
    const summarySheet = workbook.addWorksheet('Summary')
    const spacesSheet = workbook.addWorksheet('Spaces')

    // Summary sheet header and project info
    summarySheet.columns = [
      { header: 'Field', key: 'field', width: 28 },
      { header: 'Value', key: 'value', width: 40 },
    ]
    summarySheet.addRows([
      { field: 'Project Name', value: project.name },
      { field: 'Client Name', value: project.clientName || 'N/A' },
      { field: 'Unit System',  value: (project as any).unitSystem || 'Imperial' },
      { field: 'Generated Date', value: formatDateServer(new Date().toISOString(), companyDateFormat) },
      { field: 'Total Spaces', value: String(calculations.length) },
    ])
    summarySheet.getRow(1).font = { bold: true }

    // Spaces sheet columns
    spacesSheet.columns = [
      { header: 'Space Name', key: 'spaceName', width: 28 },
      { header: areaHeader,   key: 'area',      width: 16 },
      { header: volumeHeader, key: 'volume',    width: 18 },
      { header: 'Summer TR', key: 'summerTR', width: 14 },
      { header: 'Monsoon TR', key: 'monsoonTR', width: 14 },
      { header: 'Winter TR', key: 'winterTR', width: 14 },
      { header: 'Revision', key: 'rev', width: 12 },
      { header: 'Created At', key: 'createdAt', width: 20 },
      { header: 'Calc ID', key: 'id', width: 36 },
    ]
    spacesSheet.getRow(1).font = { bold: true }

    // Aggregate totals while adding rows
    let totalArea = 0
    let totalSummerTR = 0
    let totalMonsoonTR = 0
    let totalWinterTR = 0

    for (const calc of calculations) {
      const out: any = calc.spaceOutput || {}
      const summerTR = typeof out?.TR === 'number' ? out.TR : 0
      const monsoonTR = typeof out?.monsoonCal?.TRmonsoon === 'number' ? out.monsoonCal.TRmonsoon : 0
      const winterTR = typeof out?.winterCal?.TR === 'number' ? out.winterCal.TR : 0

      totalArea += Number(calc.sizeSqrft || 0)
      totalSummerTR += summerTR
      totalMonsoonTR += monsoonTR
      totalWinterTR += winterTR

      spacesSheet.addRow({
        spaceName: calc.spaceName || 'N/A',
        area:   cvArea(Number(calc.sizeSqrft || 0)),
        volume: cvVolume(Number(calc.sizeCuft || 0)),
        summerTR: summerTR,
        monsoonTR: monsoonTR,
        winterTR: winterTR,
        rev: calc.rev || '-',
        createdAt: calc.createdAt ? formatDateServer(calc.createdAt, companyDateFormat) : '',
        id: calc.id,
      })
    }

    // Add totals row
    spacesSheet.addRow({})
    spacesSheet.addRow({ spaceName: 'Totals', area: cvArea(totalArea), summerTR: totalSummerTR, monsoonTR: totalMonsoonTR, winterTR: totalWinterTR })
    const lastRow = spacesSheet.lastRow
    if (lastRow) {
      lastRow.font = { bold: true }
    }

    const buffer: any = await workbook.xlsx.writeBuffer()
    const filename = `${project.name.replace(/[^a-zA-Z0-9]/g, '_')}_HVAC_Results_${new Date().toISOString().split('T')[0]}.xlsx`

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': buffer.length.toString(),
      },
    })
  } catch (error) {
    console.error("Error exporting HVAC results:", error)
    return NextResponse.json(
      { success: false, error: "Failed to export HVAC results" },
      { status: 500 }
    )
  }
}


