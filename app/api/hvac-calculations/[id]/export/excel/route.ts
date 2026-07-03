import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import * as ExcelJS from 'exceljs'
import path from 'path'
import fs from 'fs'

/**
 * GET /api/hvac-calculations/[id]/export/excel
 * Export HVAC calculation as Excel file based on original NestJS implementation
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    const {id} = await params;
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Get the calculation data
    const data = await (prisma as any).hvacCalculation.findFirst({
      where: {
        id: id,
        userId: user.id,
      },
      include: {
        project: {
          select: {
            name: true,
          },
        },
        user: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    if (!data) {
      return NextResponse.json(
        { success: false, error: "HVAC calculation not found" },
        { status: 404 }
      )
    }

    // Read from Excel template file (like original implementation)
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.readFile(path.join(process.cwd(), 'app/api/hvac-calculations/[id]/export/excel/original.xlsx'))
    
    // Get existing worksheets from template
    const worksheet = workbook.getWorksheet('summer')
    const winter = workbook.getWorksheet('winter')
    const monsoon = workbook.getWorksheet('monsoon')

    if (!worksheet || !winter || !monsoon) {
      return NextResponse.json(
        { success: false, error: "Excel template worksheets not found" },
        { status: 500 }
      )
    }

    // Format date
    const date = new Date()
    const formattedDate = `${(date.getMonth() + 1)
      .toString()
      .padStart(2, '0')}-${date
      .getDate()
      .toString()
      .padStart(2, '0')}-${date.getFullYear()}`

    // Populate Summer worksheet
    populateSummerWorksheet(worksheet, data, formattedDate, user)
    
    // Populate Winter worksheet  
    populateWinterWorksheet(winter, data, formattedDate, user)
    
    // Populate Monsoon worksheet
    populateMonsoonWorksheet(monsoon, data, formattedDate, user)

    // Write to temporary file (like original implementation)
    const apiDir = path.dirname(__filename) || path.join(process.cwd(), 'app/api/hvac-calculations/[id]/export/excel')
    const tempFilePath = path.join(apiDir, `temp-${data.id}.xlsx`)
    await workbook.xlsx.writeFile(tempFilePath)

    // Read the file as buffer
    const buffer = fs.readFileSync(tempFilePath)
    
    // Clean up temp file
    try {
      fs.unlinkSync(tempFilePath)
    } catch (err) {
      console.warn('Could not delete temp file:', err instanceof Error ? err.message : String(err))
    }

    // Return Excel file
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${data.spaceName || 'hvac-calculation'}.xlsx"`,
      },
    })
  } catch (error) {
    console.error("Excel export error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

function populateSummerWorksheet(worksheet: ExcelJS.Worksheet, data: any, formattedDate: string, user: any) {
  // Basic info
  worksheet.getCell('B5').value = data?.spaceName
  worksheet.getCell('A1').value = ''
  worksheet.getCell('B4').value = data?.project?.name
  worksheet.getCell('K4').value = ''
  worksheet.getCell('B6').value = data?.sizeSqrft
  worksheet.getCell('D6').value = data?.sizeCuft
  worksheet.getCell('I5').value = `${user?.firstName} ${user?.lastName}`
  worksheet.getCell('I4').value = formattedDate

  // Solar gain data
  const spaceInput = data?.spaceInput || {}
  worksheet.getCell('B10').value = spaceInput?.nGlass || 0
  worksheet.getCell('B11').value = spaceInput?.neGlass || 0
  worksheet.getCell('B12').value = spaceInput?.eGlass || 0
  worksheet.getCell('B13').value = spaceInput?.seGlass || 0
  worksheet.getCell('B14').value = spaceInput?.sGlass || 0
  worksheet.getCell('B15').value = spaceInput?.swGlass || 0
  worksheet.getCell('B16').value = spaceInput?.wGlass || 0
  worksheet.getCell('B17').value = spaceInput?.nwGlass || 0
  worksheet.getCell('B18').value = spaceInput?.skyLight || 0

  const spaceOutput = data?.spaceOutput || {}
  worksheet.getCell('E10').value = spaceOutput.solarGainResult?.solarGainNglassHeatResult || 0
  worksheet.getCell('E11').value = spaceOutput.solarGainResult?.solarGainNEglassHeatResult || 0
  worksheet.getCell('E12').value = spaceOutput.solarGainResult?.solarGainEglassHeatResult || 0
  worksheet.getCell('E13').value = spaceOutput.solarGainResult?.solarGainSEglassHeatResult || 0
  worksheet.getCell('E14').value = spaceOutput.solarGainResult?.solarGainSglassHeatResult || 0
  worksheet.getCell('E15').value = spaceOutput.solarGainResult?.solarGainSWglassHeatResult || 0
  worksheet.getCell('E16').value = spaceOutput.solarGainResult?.solarGainWglassHeatResult || 0
  worksheet.getCell('E17').value = spaceOutput.solarGainResult?.solarGainNWlassHeatResult || 0
  worksheet.getCell('E18').value = spaceOutput.solarGainResult?.solarGainSkyLight || 0

  // Solar & Trans. Gain Walls & Roof
  worksheet.getCell('B22').value = spaceInput?.nTransGainWallGlass || 0
  worksheet.getCell('B23').value = spaceInput?.neTransGainWallGlass || 0
  worksheet.getCell('B24').value = spaceInput?.eTransGainWallGlass || 0
  worksheet.getCell('B25').value = spaceInput?.seTransGainWallGlass || 0
  worksheet.getCell('B26').value = spaceInput?.sTransGainWallGlass || 0
  worksheet.getCell('B27').value = spaceInput?.swTransGainWallGlass || 0
  worksheet.getCell('B28').value = spaceInput?.wTransGainWallGlass || 0
  worksheet.getCell('B29').value = spaceInput?.nwTransGainWallGlass || 0
  worksheet.getCell('B30').value = spaceInput?.roofSun || 0
  worksheet.getCell('B31').value = spaceInput?.roofShaded || 0

  worksheet.getCell('E22').value = spaceOutput?.solarTransGainWallresult?.solarTransGainWallNglassHeatResult || 0
  worksheet.getCell('E23').value = spaceOutput?.solarTransGainWallresult?.solarTransGainWallNEglassHeatResult || 0
  worksheet.getCell('E24').value = spaceOutput?.solarTransGainWallresult?.solarTransGainWallEglassHeatResult || 0
  worksheet.getCell('E25').value = spaceOutput?.solarTransGainWallresult?.solarTransGainWallSEglassHeatResult || 0
  worksheet.getCell('E26').value = spaceOutput?.solarTransGainWallresult?.solarTransGainWallSglassHeatResult || 0
  worksheet.getCell('E27').value = spaceOutput?.solarTransGainWallresult?.solarTransGainWallSWglassHeatResult || 0
  worksheet.getCell('E28').value = spaceOutput?.solarTransGainWallresult?.solarTransGainWallWglassHeatResult || 0
  worksheet.getCell('E29').value = spaceOutput?.solarTransGainWallresult?.solarTransGainWallNWlassHeatResult || 0
  worksheet.getCell('E30').value = spaceOutput?.solarTransGainWallresult?.solarTransGainWallRoofSunResult || 0
  worksheet.getCell('E31').value = spaceOutput?.solarTransGainWallresult?.solarTransGainWallRoofShadedResult || 0

  // Trans. Gain Except Walls & Roof
  worksheet.getCell('B35').value = spaceOutput?.totalSolarGain || 0
  worksheet.getCell('B36').value = spaceInput?.partition || 0
  worksheet.getCell('B37').value = spaceInput?.sizeSqrft || 0
  worksheet.getCell('B38').value = spaceInput?.sizeSqrft || 0

  worksheet.getCell('C35').value = spaceOutput?.transGainExceptWallAllGlassTempDiff || 0
  worksheet.getCell('C36').value = spaceOutput?.transGainExceptWallPartitionTempDiff || 0
  worksheet.getCell('C37').value = spaceOutput?.transGainExceptWallPartitionTempDiff || 0
  worksheet.getCell('C38').value = spaceOutput?.transGainExceptWallPartitionTempDiff || 0

  worksheet.getCell('E35').value = spaceOutput?.transGainExceptWallGlassHeatGainResult || 0
  worksheet.getCell('E36').value = spaceOutput?.transGainExceptPartitonHeatGainResult || 0
  worksheet.getCell('E37').value = spaceOutput?.transGainExceptCeilingHeatGainResult || 0
  worksheet.getCell('E38').value = spaceOutput?.transGainExceptFloorHeatGainResult || 0

  // Internal Heat
  worksheet.getCell('B40').value = spaceInput?.occupancy || 0
  worksheet.getCell('B41').value = spaceOutput?.lightInternalHeatValue || 0
  worksheet.getCell('B42').value = spaceInput?.eqLoad || 0

  worksheet.getCell('E40').value = spaceOutput?.internalHeatGainPeopleBtuResult || 0
  worksheet.getCell('E41').value = spaceOutput?.internalHeatGainLightBtuResult || 0
  worksheet.getCell('E42').value = spaceOutput?.internalHeatGainEqLoadBtuResult || 0
  worksheet.getCell('E43').value = spaceOutput?.roomSensibleHeatRSH || 0
  worksheet.getCell('E44').value = spaceOutput?.supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP || 0
  worksheet.getCell('E45').value = spaceOutput?.SafetyFactor || 0

  worksheet.getCell('A48').value = spaceOutput?.maxResult || 0
  worksheet.getCell('B48').value = spaceOutput?.conditionDifference || 0
  worksheet.getCell('E48').value = spaceOutput?.outsideAirHeatGainResult || 0
  worksheet.getCell('E49').value = spaceOutput?.ershResult || 0
  worksheet.getCell('E52').value = spaceOutput?.roomLatentHeatRlh || 0
  worksheet.getCell('E53').value = spaceOutput?.suppluDuctLeakageFactor || 0

  worksheet.getCell('A56').value = spaceOutput?.maxResult || 0
  worksheet.getCell('B56').value = spaceOutput?.condtionOutSideRoomDifference || 0
  worksheet.getCell('E56').value = spaceOutput?.outSideAirResult || 0

  worksheet.getCell('E57').value = spaceOutput?.effectiveRoomLatentHeatErlh || 0
  worksheet.getCell('E58').value = spaceOutput?.effectiveRoomTotalHeatErthSummer || 0

  worksheet.getCell('A61').value = spaceOutput?.maxResult || 0
  worksheet.getCell('B61').value = spaceOutput?.condtionOutSideRoomDifference || 0
  worksheet.getCell('E61').value = spaceOutput?.outSideAirHeatSensibleResult || 0

  worksheet.getCell('A64').value = spaceOutput?.maxResult || 0
  worksheet.getCell('B64').value = spaceOutput?.condtionOutSideRoomDifference || 0
  worksheet.getCell('E64').value = spaceOutput?.outSideAirHeatLatentResult || 0

  worksheet.getCell('E65').value = spaceOutput?.outsideLatentHeatSubTotal || 0
  worksheet.getCell('E66').value = spaceOutput?.ductHeatGainLeakLossDehumPipe || 0

  // Condition outside room difference
  worksheet.getCell('G8').value = spaceInput?.outside || 0
  worksheet.getCell('H8').value = spaceInput?.outsideWb || 0
  worksheet.getCell('I8').value = spaceInput?.outsideRh || 0
  worksheet.getCell('J8').value = spaceInput?.outsideDp || 0
  worksheet.getCell('K8').value = spaceInput?.outsideGr || 0

  worksheet.getCell('G9').value = spaceInput?.room || 0
  worksheet.getCell('H9').value = spaceInput?.roomWb || 0
  worksheet.getCell('I9').value = spaceInput?.roomRh || 0
  worksheet.getCell('J9').value = spaceInput?.roomDp || 0
  worksheet.getCell('K9').value = spaceInput?.roomGr || 0

  worksheet.getCell('G10').value = spaceOutput?.conditionDifference || 0
  worksheet.getCell('K10').value = spaceOutput?.condtionOutSideRoomDifference || 0

  // Notes
  worksheet.getCell('G32').value = spaceInput?.occupancy || 0
  worksheet.getCell('G33').value = spaceInput?.lighting || 0
  worksheet.getCell('G34').value = spaceOutput?.internalHeatGainEquLoadBtuValue || 0
  worksheet.getCell('G35').value = spaceInput?.height || 0
  worksheet.getCell('G36').value = spaceInput?.freshAir || 0
  worksheet.getCell('G37').value = spaceInput?.AirChange || 0

  // Check figures
  worksheet.getCell('G60').value = spaceOutput?.monsoonTr?.toFixed(2) || '0.00'
  worksheet.getCell('G61').value = spaceOutput?.dehCfmResult?.toFixed(2) || '0.00'
  worksheet.getCell('G62').value = spaceOutput?.cfmAcph?.toFixed(2) || '0.00'
  worksheet.getCell('G63').value = spaceOutput?.reHeat?.toFixed(2) || '0.00'

  // Outside air ventilation
  worksheet.getCell('F13').value = spaceInput?.occupancy || 0
  worksheet.getCell('H13').value = spaceInput?.freshAir || 0
  worksheet.getCell('K13').value = spaceOutput?.outSideAirVentilationPerson || 0

  worksheet.getCell('F14').value = data?.sizeCuft || 0
  worksheet.getCell('K14').value = spaceOutput?.outSideAirVentilationAirChange || 0

  worksheet.getCell('K15').value = spaceOutput?.maxResult || 0

  worksheet.getCell('J17').value = spaceOutput?.effSensibleHeatFactorEshf?.toFixed(2) || '0.00'

  worksheet.getCell('H20').value = spaceOutput?.dehumTempRise?.toFixed(2) || '0.00'
  worksheet.getCell('H21').value = spaceOutput?.dehumiDifieldCfm?.toFixed(2) || '0.00'

  worksheet.getCell('I24').value = spaceOutput?.cfmLResult?.toFixed(2) || '0.00'
  worksheet.getCell('I25').value = spaceOutput?.dehumSlResult?.toFixed(2) || '0.00'
  worksheet.getCell('I26').value = spaceOutput?.monsoonCal?.TRmonsoon?.toFixed(2) || '0.00'

  worksheet.getCell('B67').value = spaceOutput?.TR?.toFixed(2) || '0.00'
  worksheet.getCell('E67').value = spaceOutput?.monsoonCal?.TRmonsoon?.toFixed(2) || '0.00'
}

function populateWinterWorksheet(winter: ExcelJS.Worksheet, data: any, formattedDate: string, user: any) {
  const spaceInput = data?.spaceInput || {}
  const spaceOutput = data?.spaceOutput || {}
  const winterCal = spaceOutput?.winterCal || {}

  // Basic info
  winter.getCell('B5').value = data?.spaceName
  winter.getCell('A1').value = ''
  winter.getCell('B4').value = data?.project?.name
  winter.getCell('K4').value = ''
  winter.getCell('B6').value = data?.sizeSqrft
  winter.getCell('D6').value = data?.sizeCuft
  winter.getCell('I5').value = `${user?.firstName} ${user?.lastName}`
  winter.getCell('I4').value = formattedDate

  // Solar gain
  winter.getCell('B10').value = spaceInput?.nGlass || 0
  winter.getCell('B11').value = spaceInput?.neGlass || 0
  winter.getCell('B12').value = spaceInput?.eGlass || 0
  winter.getCell('B13').value = spaceInput?.seGlass || 0
  winter.getCell('B14').value = spaceInput?.sGlass || 0
  winter.getCell('B15').value = spaceInput?.swGlass || 0
  winter.getCell('B16').value = spaceInput?.wGlass || 0
  winter.getCell('B17').value = spaceInput?.nwGlass || 0
  winter.getCell('B18').value = spaceInput?.skyLight || 0

  winter.getCell('E10').value = winterCal?.solarGainResultWinter?.solarGainNglassHeatResultWinter || 0
  winter.getCell('E11').value = winterCal?.solarGainResultWinter?.solarGainNEglassHeatResultWinter || 0
  winter.getCell('E12').value = winterCal?.solarGainResultWinter?.solarGainEglassHeatResultWinter || 0
  winter.getCell('E13').value = winterCal?.solarGainResultWinter?.solarGainSEglassHeatResultWinter || 0
  winter.getCell('E14').value = winterCal?.solarGainResultWinter?.solarGainSglassHeatResultWinter || 0
  winter.getCell('E15').value = winterCal?.solarGainResultWinter?.solarGainSWglassHeatResultWinter || 0
  winter.getCell('E16').value = winterCal?.solarGainResultWinter?.solarGainWglassHeatResultWinter || 0
  winter.getCell('E17').value = winterCal?.solarGainResultWinter?.solarGainNWlassHeatResultWinter || 0
  winter.getCell('E18').value = winterCal?.solarGainResultWinter?.solarGainSkyLightWinter || 0

  // Solar & Trans. Gain Walls & Roof
  winter.getCell('B22').value = spaceInput?.nTransGainWallGlass || 0
  winter.getCell('B23').value = spaceInput?.neTransGainWallGlass || 0
  winter.getCell('B24').value = spaceInput?.eTransGainWallGlass || 0
  winter.getCell('B25').value = spaceInput?.seTransGainWallGlass || 0
  winter.getCell('B26').value = spaceInput?.sTransGainWallGlass || 0
  winter.getCell('B27').value = spaceInput?.swTransGainWallGlass || 0
  winter.getCell('B28').value = spaceInput?.wTransGainWallGlass || 0
  winter.getCell('B29').value = spaceInput?.nwTransGainWallGlass || 0
  winter.getCell('B30').value = spaceInput?.roofSun || 0
  winter.getCell('B31').value = spaceInput?.roofShaded || 0

  winter.getCell('C22').value = winterCal?.solarTransGainWallNglassHeatTempWinter || 0
  winter.getCell('C23').value = winterCal?.solarTransGainWallNEglassHeatTempWinter || 0
  winter.getCell('C24').value = winterCal?.solarTransGainWallEglassHeatTempWinter || 0
  winter.getCell('C25').value = winterCal?.solarTransGainWallSEglassHeatTempWinter || 0
  winter.getCell('C26').value = winterCal?.solarTransGainWallSglassHeatTempWinter || 0
  winter.getCell('C27').value = winterCal?.solarTransGainWallSwglassHeatTempWinter || 0
  winter.getCell('C28').value = winterCal?.solarTransGainWallWglassHeatTempWinter || 0
  winter.getCell('C29').value = winterCal?.solarTransGainWallNWglassHeatTempWinter || 0
  winter.getCell('C30').value = winterCal?.solarTransGainWallRoofSunTempWinter || 0
  winter.getCell('C31').value = winterCal?.solarTransGainWallRoofShadedResultWinter || 0

  winter.getCell('E22').value = winterCal?.solarTransGainWallresultWinter?.solarTransGainWallNglassHeatResultWinter || 0
  winter.getCell('E23').value = winterCal?.solarTransGainWallresultWinter?.solarTransGainWallNEglassHeatResultWinter || 0
  winter.getCell('E24').value = winterCal?.solarTransGainWallresultWinter?.solarTransGainWallEglassHeatResultWinter || 0
  winter.getCell('E25').value = winterCal?.solarTransGainWallresultWinter?.solarTransGainWallSEglassHeatResultWinter || 0
  winter.getCell('E26').value = winterCal?.solarTransGainWallresultWinter?.solarTransGainWallSglassHeatResultWinter || 0
  winter.getCell('E27').value = winterCal?.solarTransGainWallresultWinter?.solarTransGainWallSWglassHeatResultWinter || 0
  winter.getCell('E28').value = winterCal?.solarTransGainWallresultWinter?.solarTransGainWallWglassHeatResultWinter || 0
  winter.getCell('E29').value = winterCal?.solarTransGainWallresultWinter?.solarTransGainWallNWlassHeatResultWinter || 0
  winter.getCell('E30').value = winterCal?.solarTransGainWallresultWinter?.solarTransGainWallRoofSunResultWinter || 0
  winter.getCell('E31').value = winterCal?.solarTransGainWallresultWinter?.solarTransGainWallRoofShadedResultWinter || 0

  // Trans. Gain Except Walls & Roof
  winter.getCell('B35').value = spaceOutput?.totalSolarGain || 0
  winter.getCell('B36').value = spaceInput?.partition || 0
  winter.getCell('B37').value = spaceInput?.sizeSqrft || 0
  winter.getCell('B38').value = spaceInput?.sizeSqrft || 0

  winter.getCell('C35').value = winterCal?.transGainExceptWallAllGlassTempDiffWinter || 0
  winter.getCell('C36').value = winterCal?.transGainExceptWallPartitionTempDiffWinter || 0
  winter.getCell('C37').value = winterCal?.transGainExceptCeilingHeatGainTemp || 0
  winter.getCell('C38').value = winterCal?.transGainExceptFloorHeatGainTemp || 0

  winter.getCell('E35').value = winterCal?.transGainExceptWallGlassHeatGainResultWinter || 0
  winter.getCell('E36').value = winterCal?.transGainExceptPartitonHeatGainResultWinter || 0
  winter.getCell('E37').value = winterCal?.transGainExceptCeilingHeatGainResultWinter || 0
  winter.getCell('E38').value = winterCal?.transGainExceptFloorHeatGainResultWinter || 0

  // Internal Heat
  winter.getCell('B40').value = spaceInput?.occupancy || 0
  winter.getCell('B41').value = winterCal?.lightInternalHeatValueWinter || 0
  winter.getCell('B42').value = winterCal?.internalHeatGainEquLoadBtuValueWinter || 0

  winter.getCell('E40').value = winterCal?.internalHeatGainPeopleBtuResultWinter || 0
  winter.getCell('E41').value = winterCal?.internalHeatGainLightBtuResultWinter || 0
  winter.getCell('E42').value = winterCal?.internalHeatGainEqLoadBtuResultWinter || 0
  winter.getCell('E43').value = winterCal?.roomSensibleHeatRSHWinter || 0
  winter.getCell('E44').value = winterCal?.supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP || 0
  winter.getCell('E45').value = winterCal?.SafetyFactorWinter || 0

  winter.getCell('A48').value = winterCal?.maxResultWinter || 0
  winter.getCell('B48').value = winterCal?.conditionDifference || 0
  winter.getCell('E48').value = winterCal?.outsideAirHeatGainResultWinter || 0
  winter.getCell('E49').value = winterCal?.ershResultWinter || 0
  winter.getCell('E52').value = winterCal?.roomLatentHeatRlhWinter || 0
  winter.getCell('E53').value = winterCal?.suppluDuctLeakageFactorWinter || 0

  winter.getCell('A56').value = winterCal?.maxResultWinter || 0
  winter.getCell('B56').value = winterCal?.condtionOutSideRoomDifferenceWinter || 0
  winter.getCell('E56').value = winterCal?.outSideAirResultWinter || 0

  winter.getCell('E57').value = winterCal?.effectiveRoomLatentHeatErlhWinter || 0
  winter.getCell('E58').value = winterCal?.effectiveRoomTotalHeatErth || 0

  winter.getCell('A61').value = winterCal?.maxResultWinter || 0
  winter.getCell('B61').value = winterCal?.conditionDifference || 0
  winter.getCell('E61').value = winterCal?.outSideAirHeatSensibleResult || 0

  winter.getCell('A64').value = winterCal?.maxResultWinter || 0
  winter.getCell('B64').value = winterCal?.condtionOutSideRoomDifferenceWinter || 0
  winter.getCell('E64').value = winterCal?.outSideAirHeatLatentResult || 0

  winter.getCell('E65').value = winterCal?.outsideLatentHeatSubTotal || 0
  winter.getCell('E66').value = winterCal?.ductHeatGainLeakLossDehumPipe || 0

  // Condition outside room difference
  winter.getCell('G8').value = spaceInput?.outsideWinterDb || 0
  winter.getCell('H8').value = spaceInput?.outsideWinterWb || 0
  winter.getCell('I8').value = spaceInput?.outsideWinterRh || 0
  winter.getCell('J8').value = spaceInput?.outsideWinterDp || 0
  winter.getCell('K8').value = spaceInput?.outsideWinterGr || 0

  winter.getCell('G9').value = spaceInput?.roomWinterDb || 0
  winter.getCell('H9').value = spaceInput?.roomWinterWb || 0
  winter.getCell('I9').value = spaceInput?.roomWinterRh || 0
  winter.getCell('J9').value = spaceInput?.roomWinterDp || 0
  winter.getCell('K9').value = spaceInput?.roomWinterGr || 0

  winter.getCell('G10').value = winterCal?.conditionDifference || 0
  winter.getCell('K10').value = winterCal?.condtionOutSideRoomDifferenceWinter || 0

  // Notes
  winter.getCell('G32').value = spaceInput?.occupancy || 0
  winter.getCell('G33').value = spaceInput?.lighting || 0
  winter.getCell('G34').value = spaceOutput?.internalHeatGainEquLoadBtuValue || 0
  winter.getCell('G35').value = spaceInput?.height || 0
  winter.getCell('G36').value = spaceInput?.freshAir || 0
  winter.getCell('G37').value = spaceInput?.AirChange || 0

  // Outside air ventilation
  winter.getCell('F13').value = spaceInput?.occupancy || 0
  winter.getCell('H13').value = spaceInput?.freshAir || 0
  winter.getCell('K13').value = winterCal?.outSideAirVentilationPersonWinter || 0

  winter.getCell('F14').value = data?.sizeCuft || 0
  winter.getCell('K14').value = spaceOutput?.outSideAirVentilationAirChange || 0

  winter.getCell('K15').value = spaceOutput?.maxResult || 0

  winter.getCell('J17').value = winterCal?.effSensibleHeatFactorEshf?.toFixed(2) || '0.00'

  winter.getCell('H20').value = winterCal?.dehumTempRise?.toFixed(2) || '0.00'
  winter.getCell('H21').value = winterCal?.dehumiDifieldCfm?.toFixed(2) || '0.00'

  // Final results
  winter.getCell('B67').value = winterCal?.TR?.toFixed(2) || '0.00'
  winter.getCell('E67').value = winterCal?.grandTotalHeat || 0
}

function populateMonsoonWorksheet(monsoon: ExcelJS.Worksheet, data: any, formattedDate: string, user: any) {
  const spaceInput = data?.spaceInput || {}
  const spaceOutput = data?.spaceOutput || {}
  const monsoonCal = spaceOutput?.monsoonCal || {}

  // Basic info
  monsoon.getCell('B5').value = data?.spaceName
  monsoon.getCell('A1').value = ''
  monsoon.getCell('B4').value = data?.project?.name
  monsoon.getCell('K4').value = ''
  monsoon.getCell('B6').value = data?.sizeSqrft
  monsoon.getCell('D6').value = data?.sizeCuft
  monsoon.getCell('I5').value = `${user?.firstName} ${user?.lastName}`
  monsoon.getCell('I4').value = formattedDate

  // Solar gain
  monsoon.getCell('B10').value = spaceInput?.nGlass || 0
  monsoon.getCell('B11').value = spaceInput?.neGlass || 0
  monsoon.getCell('B12').value = spaceInput?.eGlass || 0
  monsoon.getCell('B13').value = spaceInput?.seGlass || 0
  monsoon.getCell('B14').value = spaceInput?.sGlass || 0
  monsoon.getCell('B15').value = spaceInput?.swGlass || 0
  monsoon.getCell('B16').value = spaceInput?.wGlass || 0
  monsoon.getCell('B17').value = spaceInput?.nwGlass || 0
  monsoon.getCell('B18').value = spaceInput?.skyLight || 0

  monsoon.getCell('E10').value = monsoonCal?.solarGainResultMonsoon?.solarGainNglassHeatResultMonsoon || 0
  monsoon.getCell('E11').value = monsoonCal?.solarGainResultMonsoon?.solarGainNEglassHeatResultMonsoon || 0
  monsoon.getCell('E12').value = monsoonCal?.solarGainResultMonsoon?.solarGainEglassHeatResultMonsoon || 0
  monsoon.getCell('E13').value = monsoonCal?.solarGainResultMonsoon?.solarGainSEglassHeatResultMonsoon || 0
  monsoon.getCell('E14').value = monsoonCal?.solarGainResultMonsoon?.solarGainSglassHeatResultMonsoon || 0
  monsoon.getCell('E15').value = monsoonCal?.solarGainResultMonsoon?.solarGainSWglassHeatResultMonsoon || 0
  monsoon.getCell('E16').value = monsoonCal?.solarGainResultMonsoon?.solarGainWglassHeatResultMonsoon || 0
  monsoon.getCell('E17').value = monsoonCal?.solarGainResultMonsoon?.solarGainNWlassHeatResultMonsoon || 0
  monsoon.getCell('E18').value = monsoonCal?.solarGainResultMonsoon?.solarGainSkyLightMonsoon || 0

  // Solar & Trans. Gain Walls & Roof
  monsoon.getCell('B22').value = spaceInput?.nTransGainWallGlass || 0
  monsoon.getCell('B23').value = spaceInput?.neTransGainWallGlass || 0
  monsoon.getCell('B24').value = spaceInput?.eTransGainWallGlass || 0
  monsoon.getCell('B25').value = spaceInput?.seTransGainWallGlass || 0
  monsoon.getCell('B26').value = spaceInput?.sTransGainWallGlass || 0
  monsoon.getCell('B27').value = spaceInput?.swTransGainWallGlass || 0
  monsoon.getCell('B28').value = spaceInput?.wTransGainWallGlass || 0
  monsoon.getCell('B29').value = spaceInput?.nwTransGainWallGlass || 0
  monsoon.getCell('B30').value = spaceInput?.roofSun || 0
  monsoon.getCell('B31').value = spaceInput?.roofShaded || 0

  monsoon.getCell('C22').value = monsoonCal?.solarTransGainWallNglassHeatTempMonsoon || 0
  monsoon.getCell('C23').value = monsoonCal?.solarTransGainWallNEglassHeatTempMonsoon || 0
  monsoon.getCell('C24').value = monsoonCal?.solarTransGainWallEglassHeatTempMonsoon || 0
  monsoon.getCell('C25').value = monsoonCal?.solarTransGainWallSEglassHeatTempMonsoon || 0
  monsoon.getCell('C26').value = monsoonCal?.solarTransGainWallSglassHeatTempMonsoon || 0
  monsoon.getCell('C27').value = monsoonCal?.solarTransGainWallSwglassHeatTempMonsoon || 0
  monsoon.getCell('C28').value = monsoonCal?.solarTransGainWallWglassHeatTempMonsoon || 0
  monsoon.getCell('C29').value = monsoonCal?.solarTransGainWallNWglassHeatTempMonsoon || 0
  monsoon.getCell('C30').value = monsoonCal?.solarTransGainWallRoofSunTempMonsoon || 0
  monsoon.getCell('C31').value = monsoonCal?.solarTransGainWallRoofShadedResultMonsoon || 0

  monsoon.getCell('E22').value = monsoonCal?.solarTransGainWallresultMonsoon?.solarTransGainWallNglassHeatResultMonsoon || 0
  monsoon.getCell('E23').value = monsoonCal?.solarTransGainWallresultMonsoon?.solarTransGainWallNEglassHeatResultMonsoon || 0
  monsoon.getCell('E24').value = monsoonCal?.solarTransGainWallresultMonsoon?.solarTransGainWallEglassHeatResultMonsoon || 0
  monsoon.getCell('E25').value = monsoonCal?.solarTransGainWallresultMonsoon?.solarTransGainWallSEglassHeatResultMonsoon || 0
  monsoon.getCell('E26').value = monsoonCal?.solarTransGainWallresultMonsoon?.solarTransGainWallSglassHeatResultMonsoon || 0
  monsoon.getCell('E27').value = monsoonCal?.solarTransGainWallresultMonsoon?.solarTransGainWallSWglassHeatResultMonsoon || 0
  monsoon.getCell('E28').value = monsoonCal?.solarTransGainWallresultMonsoon?.solarTransGainWallWglassHeatResultMonsoon || 0
  monsoon.getCell('E29').value = monsoonCal?.solarTransGainWallresultMonsoon?.solarTransGainWallNWlassHeatResultMonsoon || 0
  monsoon.getCell('E30').value = monsoonCal?.solarTransGainWallresultMonsoon?.solarTransGainWallRoofSunResultMonsoon || 0
  monsoon.getCell('E31').value = monsoonCal?.solarTransGainWallresultMonsoon?.solarTransGainWallRoofShadedResultMonsoon || 0

  // Trans. Gain Except Walls & Roof
  monsoon.getCell('B35').value = spaceOutput?.totalSolarGain || 0
  monsoon.getCell('B36').value = spaceInput?.partition || 0
  monsoon.getCell('B37').value = spaceInput?.sizeSqrft || 0
  monsoon.getCell('B38').value = spaceInput?.sizeSqrft || 0

  monsoon.getCell('C35').value = monsoonCal?.transGainExceptWallAllGlassTempDiffMonsoon || 0
  monsoon.getCell('C36').value = monsoonCal?.transGainExceptWallPartitionTempDiffMonsoon || 0
  monsoon.getCell('C37').value = monsoonCal?.transGainExceptWallPartitionTempDiffMonsoon || 0
  monsoon.getCell('C38').value = monsoonCal?.transGainExceptWallPartitionTempDiffMonsoon || 0

  monsoon.getCell('E35').value = monsoonCal?.transGainExceptWallGlassHeatGainResultMonsoon || 0
  monsoon.getCell('E36').value = monsoonCal?.transGainExceptPartitonHeatGainResultMonsoon || 0
  monsoon.getCell('E37').value = monsoonCal?.transGainExceptCeilingHeatGainResultMonsoon || 0
  monsoon.getCell('E38').value = monsoonCal?.transGainExceptFloorHeatGainResultMonsoon || 0

  // Internal Heat
  monsoon.getCell('B40').value = spaceInput?.occupancy || 0
  monsoon.getCell('B41').value = spaceOutput?.lightInternalHeatValue || 0
  monsoon.getCell('B42').value = spaceOutput?.eqLoad || 0

  monsoon.getCell('E40').value = monsoonCal?.internalHeatGainPeopleBtuResultMonsoon || 0
  monsoon.getCell('E41').value = monsoonCal?.internalHeatGainLightBtuResultMonsoon || 0
  monsoon.getCell('E42').value = monsoonCal?.internalHeatGainEqLoadBtuResultMonsoon || 0
  monsoon.getCell('E43').value = monsoonCal?.roomSensibleHeatRSHMonsoon || 0
  monsoon.getCell('E44').value = monsoonCal?.supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP || 0
  monsoon.getCell('E45').value = monsoonCal?.SafetyFactorMonsoon || 0

  monsoon.getCell('A48').value = monsoonCal?.maxResultMonsoon || 0
  monsoon.getCell('B48').value = monsoonCal?.conditionDifference || 0
  monsoon.getCell('E48').value = monsoonCal?.outsideAirHeatGainResultMonsoon || 0
  monsoon.getCell('E49').value = monsoonCal?.ershResultMonsoon || 0
  monsoon.getCell('E52').value = monsoonCal?.roomLatentHeatRlhMonsoon || 0
  monsoon.getCell('E53').value = monsoonCal?.suppluDuctLeakageFactorMonsoon || 0

  monsoon.getCell('A56').value = monsoonCal?.maxResultMonsoon || 0
  monsoon.getCell('B56').value = monsoonCal?.condtionOutSideRoomDifferenceMonsoon || 0
  monsoon.getCell('E56').value = monsoonCal?.outSideAirResultMonsoon || 0

  monsoon.getCell('E57').value = monsoonCal?.effectiveRoomLatentHeatErlhMonsoon || 0
  monsoon.getCell('E58').value = monsoonCal?.effectiveRoomTotalHeatErthMonsoon || 0

  monsoon.getCell('A61').value = monsoonCal?.maxResultMonsoon || 0
  monsoon.getCell('B61').value = monsoonCal?.conditionDifference || 0
  monsoon.getCell('E61').value = monsoonCal?.outSideAirHeatSensibleResult || 0

  monsoon.getCell('A64').value = monsoonCal?.maxResultMonsoon || 0
  monsoon.getCell('B64').value = monsoonCal?.condtionOutSideRoomDifferenceMonsoon || 0
  monsoon.getCell('E64').value = monsoonCal?.outSideAirHeatLatentResult || 0

  monsoon.getCell('E65').value = monsoonCal?.outsideLatentHeatSubTotal || 0
  monsoon.getCell('E66').value = monsoonCal?.ductHeatGainLeakLossDehumPipe || 0

  // Condition outside room difference
  monsoon.getCell('G8').value = spaceInput?.outsideMonsoonDb || 0
  monsoon.getCell('H8').value = spaceInput?.outsideMonsoonWb || 0
  monsoon.getCell('I8').value = spaceInput?.outsideMonsoonRh || 0
  monsoon.getCell('J8').value = spaceInput?.outsideMonsoonDp || 0
  monsoon.getCell('K8').value = spaceInput?.outsideMonsoonGr || 0

  monsoon.getCell('G9').value = spaceInput?.roomMonsoonDb || 0
  monsoon.getCell('H9').value = spaceInput?.roomMonsoonWb || 0
  monsoon.getCell('I9').value = spaceInput?.roomMonsoonRh || 0
  monsoon.getCell('J9').value = spaceInput?.roomMonsoonDp || 0
  monsoon.getCell('K9').value = spaceInput?.roomMonsoonGr || 0

  monsoon.getCell('G10').value = monsoonCal?.conditionDifference || 0
  monsoon.getCell('K10').value = monsoonCal?.condtionOutSideRoomDifferenceMonsoon || 0

  // Notes
  monsoon.getCell('G33').value = spaceInput?.occupancy || 0
  monsoon.getCell('G34').value = spaceInput?.lighting || 0
  monsoon.getCell('G35').value = spaceOutput?.eqLoad || 0
  monsoon.getCell('G36').value = spaceInput?.height || 0
  monsoon.getCell('G37').value = spaceInput?.freshAir || 0
  monsoon.getCell('G38').value = spaceInput?.AirChange || 0

  // Check figures
  monsoon.getCell('G57').value = monsoonCal?.btuHsqftMonsoon?.toFixed(2) || '0.00'
  monsoon.getCell('G57').value = monsoonCal?.dehCfmResultMonsoon?.toFixed(2) || '0.00'
  monsoon.getCell('G58').value = monsoonCal?.cfmAcphMonsoon?.toFixed(2) || '0.00'
  monsoon.getCell('G63').value = monsoonCal?.cfmTrMonsoon?.toFixed(2) || '0.00'

  // Outside air ventilation
  monsoon.getCell('F13').value = spaceInput?.occupancy || 0
  monsoon.getCell('H13').value = spaceInput?.freshAir || 0
  monsoon.getCell('K13').value = spaceOutput?.outSideAirVentilationPerson || 0

  monsoon.getCell('F14').value = data?.sizeCuft || 0
  monsoon.getCell('K14').value = spaceOutput?.outSideAirVentilationAirChange || 0

  monsoon.getCell('K15').value = spaceOutput?.maxResult || 0

  monsoon.getCell('J17').value = monsoonCal?.effSensibleHeatFactorEshf?.toFixed(2) || '0.00'

  monsoon.getCell('H20').value = spaceOutput?.dehumTempRise?.toFixed(2) || '0.00'
  monsoon.getCell('H21').value = monsoonCal?.dehumiDifieldCfmMonsoon?.toFixed(2) || '0.00'

  // Final results
  monsoon.getCell('B67').value = monsoonCal?.TRmonsoon?.toFixed(2) || '0.00'
  monsoon.getCell('E67').value = monsoonCal?.grandTotalHeat || 0
  monsoon.getCell('G66').value = monsoonCal?.reHeatMonsoon?.toFixed(2) || '0.00'
}
