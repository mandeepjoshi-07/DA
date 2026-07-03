import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import * as ExcelJS from 'exceljs'
import { getCompanyDateFormat, formatDateServer } from '@/lib/utils/server-date-format'

// ─── helpers ──────────────────────────────────────────────────────────────────
function parseJson(v: any): any {
  if (!v) return {}
  try { return typeof v === 'string' ? JSON.parse(v) : v } catch { return {} }
}

function fmt2(n: number)   { return n ? Number(n.toFixed(2)) : 0 }
function fmtI(n: number)   { return n ? Math.round(n) : 0 }

// Unit conversion helpers (server-side, no React dependencies)
function convArea(sqft: number, isSI: boolean)   { return isSI ? Math.round(sqft * 0.0929 * 100) / 100 : sqft }
function convLength(ft: number, isSI: boolean)   { return isSI ? Math.round(ft * 0.3048 * 100) / 100 : ft }

/** Build the workbook from calculations */
async function buildWorkbook(
  project: { name: string; clientName: string },
  calculations: any[],
  unitSystem: string,
  dateFormat: string = 'DD/MM/YYYY'
): Promise<ExcelJS.Workbook> {
  const isSI = unitSystem === 'SI'
  const areaLabel  = isSI ? '(sqm)'  : '(Sqft)'
  const heightLabel = isSI ? '(m)'   : '(ft)'
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Heat Load Summary')

  sheet.columns = [
    { key: 'sno',        width: 6  },  // A
    { key: 'floor',      width: 14 },  // B
    { key: 'space',      width: 22 },  // C
    { key: 'area',       width: 10 },  // D
    { key: 'height',     width: 8  },  // E
    { key: 'occupancy',  width: 10 },  // F
    { key: 'summerTR',   width: 11 },  // G
    { key: 'monsoonTR',  width: 11 },  // H
    { key: 'winterTR',   width: 11 },  // I
    { key: 'summerBTU',  width: 14 },  // J
    { key: 'monsoonBTU', width: 14 },  // K
    { key: 'winterBTU',  width: 14 },  // L
    { key: 'summerCFM',  width: 12 },  // M
    { key: 'monsoonCFM', width: 12 },  // N
    { key: 'winterCFM',  width: 12 },  // O
    { key: 'freshAir',   width: 10 },  // P
    { key: 'unit',       width: 16 },  // Q
    { key: 'selTR',      width: 9  },  // R
    { key: 'selCFM',     width: 9  },  // S
    { key: 'selHP',      width: 9  },  // T
    { key: 'totTR',      width: 9  },  // U
    { key: 'totCFM',     width: 9  },  // V
    { key: 'totHP',      width: 9  },  // W
    { key: 'iduHP',      width: 8  },  // X
    { key: 'oduHP',      width: 8  },  // Y
  ]

  // ── Row 1: Project / Client / Date ─────────────────────────────────────────
  const infoRow = sheet.addRow(new Array(25).fill(''))
  infoRow.getCell(1).value  = `Project: ${project.name}`
  infoRow.getCell(9).value  = `Client: ${project.clientName || '-'}`
  infoRow.getCell(18).value = `Date: ${formatDateServer(new Date().toISOString(), dateFormat)}`
  infoRow.font   = { bold: true, size: 10 }
  infoRow.height = 18
  ;[1, 9, 18].forEach(c => {
    infoRow.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2EFDA' } }
  })
  sheet.mergeCells('A1:H1')
  sheet.mergeCells('I1:Q1')
  sheet.mergeCells('R1:Y1')

  // ── Row 2: Section titles ───────────────────────────────────────────────────
  const titleRow = sheet.addRow(new Array(25).fill(''))
  titleRow.getCell(1).value  = 'HEAT LOAD SUMMARY'
  titleRow.getCell(17).value = 'UNIT SELECTION'
  titleRow.font      = { bold: true, size: 12 }
  titleRow.height    = 22
  titleRow.alignment = { horizontal: 'center', vertical: 'middle' }
  titleRow.getCell(1).fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } }
  titleRow.getCell(17).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFBDD7EE' } }
  sheet.mergeCells('A2:P2')
  sheet.mergeCells('Q2:Y2')

  // ── Row 3: Headers ──────────────────────────────────────────────────────────
  const headerRow = sheet.addRow([
    'S.NO', 'FLOOR', 'CONDITION SPACE',
    `AREA\n${areaLabel}`, `HEIGHT\n${heightLabel}`, 'OCCUPANCY\n(Nos)',
    'SUMMER\nLOAD (TR)', 'MONSOON\nLOAD (TR)', 'WINTER\nLOAD (TR)',
    'SUMMER\nHEAT (BTU)', 'MONSOON\nHEAT (BTU)', 'WINTER\nHEAT (BTU)',
    'SUMMER\nDEHUM CFM', 'MONSOON\nDEHUM CFM', 'WINTER\nDEHUM CFM',
    'FRESH AIR\n(CFM)',
    'PROPOSED\nUNIT',
    'SELECTED\nTR', 'SELECTED\nCFM', 'SELECTED\nHP',
    'TOTAL\nTR', 'TOTAL\nCFM', 'TOTAL\nHP',
    'IDU HP', 'ODU HP',
  ])
  headerRow.font      = { bold: true, color: { argb: 'FFFFFFFF' }, size: 9 }
  headerRow.fill      = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4472C4' } }
  headerRow.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
  headerRow.height    = 36

  // ── Totals accumulators ─────────────────────────────────────────────────────
  let totArea = 0
  let totSumTR = 0, totMonTR = 0, totWinTR = 0
  let totSumBTU = 0, totMonBTU = 0, totWinBTU = 0
  let totSumCFM = 0, totMonCFM = 0, totWinCFM = 0
  let totFresh = 0
  let totSelTR = 0, totSelCFM = 0, totSelHP = 0
  let totTotTR = 0, totTotCFM = 0, totTotHP = 0
  let totIdu = 0, totOdu = 0

  calculations.forEach((calc: any, idx: number) => {
    const input = parseJson(calc.spaceInput)
    const out   = parseJson(calc.spaceOutput)

    // ── Correct field paths ──────────────────────────────────────────────────
    // Summer lives under mainCalculationResult
    const summer = out?.mainCalculationResult ?? out ?? {}
    const summerTR  = Number(summer?.TR ?? 0)
    const summerBTU = Number(summer?.grandTotalHeat ?? 0)
    const summerCFM = Number(summer?.dehumiDifieldCfm ?? 0)

    // Monsoon lives under monsoonCal — TR field is TRmonsoon, CFM is dehumiDifieldCfmMonsoon
    const monsoon = out?.monsoonCal ?? {}
    const monsoonTR  = Number(monsoon?.TRmonsoon ?? monsoon?.TR ?? 0)
    const monsoonBTU = Number(monsoon?.grandTotalHeat ?? 0)
    const monsoonCFM = Number(monsoon?.dehumiDifieldCfmMonsoon ?? monsoon?.dehumiDifieldCfm ?? 0)

    // Winter lives under winterCal
    const winter = out?.winterCal ?? {}
    const winterTR  = Number(winter?.TR ?? 0)
    const winterBTU = Number(winter?.grandTotalHeat ?? 0)
    const winterCFM = Number(winter?.dehumiDifieldCfm ?? 0)

    const area      = convArea(Number(calc.sizeSqrft ?? 0), isSI)
    const height    = fmt2(convLength(Number(input?.height ?? 0), isSI))
    const occupancy = Number(input?.occupancy ?? 0)
    const freshAir  = Math.round(occupancy * Number(input?.freshAir ?? 0))

    const floorName    = input?.floorName    ?? ''
    const proposedUnit = input?.proposedUnit ?? ''
    const selHP  = Number(input?.selectedHP ?? 0)
    const totHP  = Number(input?.totalHP    ?? 0)
    const iduHP  = Number(input?.iduHP      ?? 0)
    const oduHP  = Number(input?.oduHP      ?? 0)

    // Selected / Total TR & CFM = summer values
    const selTR  = summerTR
    const selCFM = summerCFM
    const totTR  = summerTR
    const totCFM = summerCFM

    totArea   += Number(calc.sizeSqrft ?? 0)  // accumulate raw sqft, convert only in totals row
    totSumTR  += summerTR;  totMonTR  += monsoonTR;  totWinTR  += winterTR
    totSumBTU += summerBTU; totMonBTU += monsoonBTU; totWinBTU += winterBTU
    totSumCFM += summerCFM; totMonCFM += monsoonCFM; totWinCFM += winterCFM
    totFresh  += freshAir
    totSelTR  += selTR;  totSelCFM += selCFM;  totSelHP += selHP
    totTotTR  += totTR;  totTotCFM += totCFM;  totTotHP += totHP
    totIdu    += iduHP;  totOdu    += oduHP

    const dataRow = sheet.addRow([
      idx + 1,
      floorName,
      calc.spaceName || '',
      fmt2(area),
      height || '',
      occupancy || '',
      fmt2(summerTR),
      fmt2(monsoonTR),
      fmt2(winterTR),
      fmtI(summerBTU),
      fmtI(monsoonBTU),
      fmtI(winterBTU),
      fmtI(summerCFM),
      fmtI(monsoonCFM),
      fmtI(winterCFM),
      freshAir || '',
      proposedUnit,
      fmt2(selTR),
      fmtI(selCFM),
      selHP || '',
      fmt2(totTR),
      fmtI(totCFM),
      totHP || '',
      iduHP || '',
      oduHP || '',
    ])
    dataRow.alignment = { horizontal: 'center', vertical: 'middle' }
    if (idx % 2 === 1) {
      dataRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F2F2' } }
    }
  })

  // ── Totals row ──────────────────────────────────────────────────────────────
  sheet.addRow([])
  const totalsRow = sheet.addRow([
    '', '', 'TOTAL',
    convArea(fmt2(totArea), isSI), '', '',
    fmt2(totSumTR), fmt2(totMonTR), fmt2(totWinTR),
    fmtI(totSumBTU), fmtI(totMonBTU), fmtI(totWinBTU),
    fmtI(totSumCFM), fmtI(totMonCFM), fmtI(totWinCFM),
    fmtI(totFresh),
    '',
    fmt2(totSelTR), fmtI(totSelCFM), fmt2(totSelHP),
    fmt2(totTotTR), fmtI(totTotCFM), fmt2(totTotHP),
    fmt2(totIdu), fmt2(totOdu),
  ])
  totalsRow.font      = { bold: true }
  totalsRow.fill      = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF2CC' } }
  totalsRow.alignment = { horizontal: 'center', vertical: 'middle' }

  // ── Count row ───────────────────────────────────────────────────────────────
  const countRow = sheet.addRow(new Array(25).fill(''))
  countRow.getCell(1).value = `Total Spaces: ${calculations.length}`
  countRow.font             = { bold: true, size: 9 }
  countRow.getCell(1).fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2EFDA' } }
  sheet.mergeCells(`A${countRow.number}:Y${countRow.number}`)

  // ── Borders ─────────────────────────────────────────────────────────────────
  sheet.eachRow((row, rowNum) => {
    if (rowNum < 3) return
    row.eachCell({ includeEmpty: true }, (cell, colNum) => {
      if (colNum <= 25) {
        cell.border = {
          top:    { style: 'thin' },
          left:   { style: 'thin' },
          bottom: { style: 'thin' },
          right:  { style: 'thin' },
        }
      }
    })
  })

  return workbook
}

// ─── GET: download .xlsx ──────────────────────────────────────────────────────
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })

    const { id: projectId } = await params
    const preview = new URL(request.url).searchParams.get('preview') === '1'

    const project = await prisma.project.findFirst({
      where: { id: projectId, companyId: user.companyId || '' },
      select: { id: true, name: true, clientName: true, unitSystem: true }
    })
    if (!project) return NextResponse.json({ success: false, error: 'Project not found' }, { status: 404 })

    const calculations = await (prisma as any).hvacCalculation.findMany({
      where: { projectId, companyId: user.companyId },
      select: { id: true, spaceName: true, sizeSqrft: true, spaceInput: true, spaceOutput: true, createdAt: true },
      orderBy: { createdAt: 'asc' }
    })

    if (!calculations?.length) {
      return NextResponse.json({ success: false, error: 'No HVAC calculations found' }, { status: 404 })
    }

    const projUnitSystem = (project as any).unitSystem || 'Imperial'

    // ── Preview mode: return JSON table data ──────────────────────────────────
    if (preview) {
      const isSIprev = projUnitSystem === 'SI'
      const rows = calculations.map((calc: any, idx: number) => {
        const input  = parseJson(calc.spaceInput)
        const out    = parseJson(calc.spaceOutput)
        const summer = out?.mainCalculationResult ?? out ?? {}
        const monsoon = out?.monsoonCal ?? {}
        const winter  = out?.winterCal  ?? {}
        const occupancy = Number(input?.occupancy ?? 0)
        const freshAir  = Math.round(occupancy * Number(input?.freshAir ?? 0))
        return {
          sno:        idx + 1,
          floor:      input?.floorName    ?? '',
          space:      calc.spaceName      ?? '',
          area:       convArea(fmt2(Number(calc.sizeSqrft ?? 0)), isSIprev),
          height:     fmt2(convLength(Number(input?.height ?? 0), isSIprev)),
          unitSystem: projUnitSystem,
          areaLabel:  isSIprev ? 'sqm' : 'sqft',
          heightLabel: isSIprev ? 'm' : 'ft',
          occupancy,
          summerTR:   fmt2(Number(summer?.TR ?? 0)),
          monsoonTR:  fmt2(Number(monsoon?.TRmonsoon ?? monsoon?.TR ?? 0)),
          winterTR:   fmt2(Number(winter?.TR ?? 0)),
          summerBTU:  fmtI(Number(summer?.grandTotalHeat ?? 0)),
          monsoonBTU: fmtI(Number(monsoon?.grandTotalHeat ?? 0)),
          winterBTU:  fmtI(Number(winter?.grandTotalHeat ?? 0)),
          summerCFM:  fmtI(Number(summer?.dehumiDifieldCfm ?? 0)),
          monsoonCFM: fmtI(Number(monsoon?.dehumiDifieldCfmMonsoon ?? monsoon?.dehumiDifieldCfm ?? 0)),
          winterCFM:  fmtI(Number(winter?.dehumiDifieldCfm ?? 0)),
          freshAir,
          proposedUnit: input?.proposedUnit ?? '',
          selTR:  fmt2(Number(summer?.TR ?? 0)),
          selCFM: fmtI(Number(summer?.dehumiDifieldCfm ?? 0)),
          selHP:  Number(input?.selectedHP ?? 0),
          totTR:  fmt2(Number(summer?.TR ?? 0)),
          totCFM: fmtI(Number(summer?.dehumiDifieldCfm ?? 0)),
          totHP:  Number(input?.totalHP ?? 0),
          iduHP:  Number(input?.iduHP ?? 0),
          oduHP:  Number(input?.oduHP ?? 0),
        }
      })
      return NextResponse.json({
        success: true,
        data: { project: { name: project.name, clientName: project.clientName }, rows, unitSystem: projUnitSystem }
      })
    }

    // ── Download mode: return .xlsx ───────────────────────────────────────────
    const companyDateFormat = user.companyId ? await getCompanyDateFormat(user.companyId) : 'DD/MM/YYYY'
    const workbook = await buildWorkbook(project, calculations, projUnitSystem, companyDateFormat)
    const buffer: any = await workbook.xlsx.writeBuffer()
    const filename = `${project.name.replace(/[^a-zA-Z0-9]/g, '_')}_Heat_Load_Summary_${new Date().toISOString().split('T')[0]}.xlsx`

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': buffer.length.toString(),
      },
    })
  } catch (error) {
    console.error('Error exporting HVAC summary:', error)
    return NextResponse.json({ success: false, error: 'Failed to export HVAC summary' }, { status: 500 })
  }
}
