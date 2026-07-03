import type { HvacCalculationResponse } from "@/lib/validations/hvac-calculation"
import type { OverallResultsData, SeasonalData } from "../components/OverallResultsWidget"
import { UnitSystem } from '@/lib/constants/preferences'

export function calculateOverallResults(
  spaces: HvacCalculationResponse[],
  projectId: string | null,
  unitSystem?: UnitSystem
): OverallResultsData | null {
  if (!projectId || spaces.length === 0) return null

  const projectSpaces = spaces.filter(space => space.projectId === projectId)
  if (projectSpaces.length === 0) return null

  // Store raw area in sqft — widget will convert to display unit using its unitSystem prop
  const totalArea = projectSpaces.reduce((sum, space) => sum + (space.sizeSqrft || 0), 0)

  const overallResults: OverallResultsData = {
    totalSpaces: projectSpaces.length,
    calculatedSpaces: projectSpaces.filter(space => space.spaceOutput && Object.keys(space.spaceOutput).length > 0).length,
    totalArea,
    summer: {
      totalCoolingLoad: 0,
      avgCoolingLoad: 0,
      maxCoolingLoad: 0,
      minCoolingLoad: Infinity
    },
    monsoon: {
      totalCoolingLoad: 0,
      avgCoolingLoad: 0,
      maxCoolingLoad: 0,
      minCoolingLoad: Infinity
    },
    winter: {
      totalCoolingLoad: 0,
      avgCoolingLoad: 0,
      maxCoolingLoad: 0,
      minCoolingLoad: Infinity
    }
  }

  let summerCount = 0
  let monsoonCount = 0
  let winterCount = 0

  projectSpaces.forEach(space => {
    if (space.spaceOutput) {
      // Summer calculations
      const summerTR = (space.spaceOutput as any)?.mainCalculationResult?.TR ?? (space.spaceOutput as any)?.TR
      if (typeof summerTR === 'number') {
        overallResults.summer.totalCoolingLoad += summerTR
        overallResults.summer.maxCoolingLoad = Math.max(overallResults.summer.maxCoolingLoad, summerTR)
        overallResults.summer.minCoolingLoad = Math.min(overallResults.summer.minCoolingLoad, summerTR)
        summerCount++
      }

      // Monsoon calculations
      const monsoonTR = (space.spaceOutput as any)?.monsoonCal?.TR ?? (space.spaceOutput as any)?.monsoonCal?.TRmonsoon
      if (typeof monsoonTR === 'number') {
        overallResults.monsoon.totalCoolingLoad += monsoonTR
        overallResults.monsoon.maxCoolingLoad = Math.max(overallResults.monsoon.maxCoolingLoad, monsoonTR)
        overallResults.monsoon.minCoolingLoad = Math.min(overallResults.monsoon.minCoolingLoad, monsoonTR)
        monsoonCount++
      }

      // Winter calculations
      const winterTR = (space.spaceOutput as any)?.winterCal?.TR
      if (typeof winterTR === 'number') {
        overallResults.winter.totalCoolingLoad += winterTR
        overallResults.winter.maxCoolingLoad = Math.max(overallResults.winter.maxCoolingLoad, winterTR)
        overallResults.winter.minCoolingLoad = Math.min(overallResults.winter.minCoolingLoad, winterTR)
        winterCount++
      }
    }
  })

  // Calculate averages
  if (summerCount > 0) {
    overallResults.summer.avgCoolingLoad = overallResults.summer.totalCoolingLoad / summerCount
  }
  if (monsoonCount > 0) {
    overallResults.monsoon.avgCoolingLoad = overallResults.monsoon.totalCoolingLoad / monsoonCount
  }
  if (winterCount > 0) {
    overallResults.winter.avgCoolingLoad = overallResults.winter.totalCoolingLoad / winterCount
  }

  // Handle case where no winter calculations exist
  if (overallResults.winter.minCoolingLoad === Infinity) {
    overallResults.winter.minCoolingLoad = 0
  }

  return overallResults
}
