"use client"

import React from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Calculator } from "lucide-react"
import { HVAC_DECIMAL_PRECISION } from '@/lib/constants/hvac-constants'
import { formatToPrecision, CalculationType } from '@/lib/constants/decimal-precision'
import { UnitSystem } from '@/lib/constants/preferences'
import { getAreaUnitLabel } from '@/lib/utils/unit-utils'
import { convertStoredAreaToDisplay } from '@/lib/utils/unit-conversion-helpers'

interface SeasonalData {
  totalCoolingLoad: number
  avgCoolingLoad: number
  maxCoolingLoad: number
  minCoolingLoad: number
}

interface OverallResultsData {
  totalSpaces: number
  calculatedSpaces: number
  totalArea: number        // always stored in sqft (Imperial)
  summer: SeasonalData
  monsoon: SeasonalData
  winter: SeasonalData
}

interface OverallResultsWidgetProps {
  data: OverallResultsData | null
  projectId: string | null
  unitSystem?: UnitSystem
  isLoadingUnit?: boolean
  className?: string
}

export function OverallResultsWidget({ data, projectId, unitSystem = UnitSystem.IMPERIAL, isLoadingUnit = false, className = "" }: OverallResultsWidgetProps) {
  // Convert raw sqft area to display unit — always in sync with unitSystem prop
  const displayArea = convertStoredAreaToDisplay(data?.totalArea ?? 0, unitSystem)
  const areaUnit = getAreaUnitLabel(unitSystem)

  if (!data || !projectId) {
    return null
  }

  // Show skeleton while unit system is still being resolved
  if (isLoadingUnit) {
    return (
      <Card className={`mb-6 ${className}`}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-blue-600" />
            Overall Project Results
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="rounded-lg p-4 border bg-gray-50 dark:bg-muted/30 animate-pulse">
                <div className="h-3 bg-gray-200 dark:bg-muted rounded w-2/3 mb-3"></div>
                <div className="h-7 bg-gray-200 dark:bg-muted rounded w-1/2 mb-2"></div>
                <div className="h-3 bg-gray-200 dark:bg-muted rounded w-1/3"></div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="rounded-lg p-4 border bg-gray-50 dark:bg-muted/30 animate-pulse">
                <div className="h-4 bg-gray-200 dark:bg-muted rounded w-1/3 mb-4"></div>
                {[...Array(4)].map((_, j) => (
                  <div key={j} className="flex justify-between mb-2">
                    <div className="h-3 bg-gray-200 dark:bg-muted rounded w-1/3"></div>
                    <div className="h-3 bg-gray-200 dark:bg-muted rounded w-1/4"></div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={`mb-6 ${className}`}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calculator className="h-5 w-5 text-blue-600" />
          Overall Project Results
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="rounded-lg p-4 border border-border bg-card">
            <div className="text-sm font-medium text-muted-foreground">Total Spaces</div>
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{data.totalSpaces}</div>
            <div className="text-xs text-muted-foreground">{data.calculatedSpaces} calculated</div>
          </div>

          <div className="rounded-lg p-4 border border-border bg-card">
            <div className="text-sm font-medium text-muted-foreground">Total Area</div>
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">{formatToPrecision(displayArea, CalculationType.AREA)}</div>
            <div className="text-xs text-muted-foreground">{areaUnit}</div>
          </div>

          <div className="rounded-lg p-4 border border-border bg-card">
            <div className="text-sm font-medium text-muted-foreground">Total Cooling Load</div>
            <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
              {formatToPrecision(data.summer.totalCoolingLoad + data.monsoon.totalCoolingLoad + data.winter.totalCoolingLoad, CalculationType.POWER)}
            </div>
            <div className="text-xs text-muted-foreground">TR</div>
          </div>

          <div className="rounded-lg p-4 border border-border bg-card">
            <div className="text-sm font-medium text-muted-foreground">Avg per Space</div>
            <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
              {data.totalSpaces > 0 ?
                formatToPrecision((data.summer.totalCoolingLoad + data.monsoon.totalCoolingLoad + data.winter.totalCoolingLoad) / (data.totalSpaces * 3), CalculationType.POWER) :
                "0.00"
              }
            </div>
            <div className="text-xs text-muted-foreground">TR/space</div>
          </div>
        </div>

        {/* Seasonal Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Summer */}
          <div className="rounded-lg p-4 border border-border bg-card">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-3 h-3 bg-red-500 rounded-full"></div>
              <h3 className="font-semibold text-red-600 dark:text-red-400">Summer</h3>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Total Load:</span>
                <span className="font-semibold text-foreground">{formatToPrecision(data.summer.totalCoolingLoad, CalculationType.POWER)} TR</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Average:</span>
                <span className="font-semibold text-foreground">{formatToPrecision(data.summer.avgCoolingLoad, CalculationType.POWER)} TR</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Max:</span>
                <span className="font-semibold text-foreground">{formatToPrecision(data.summer.maxCoolingLoad, CalculationType.POWER)} TR</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Min:</span>
                <span className="font-semibold text-foreground">{formatToPrecision(data.summer.minCoolingLoad, CalculationType.POWER)} TR</span>
              </div>
            </div>
          </div>

          {/* Monsoon */}
          <div className="rounded-lg p-4 border border-border bg-card">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <h3 className="font-semibold text-green-600 dark:text-green-400">Monsoon</h3>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Total Load:</span>
                <span className="font-semibold text-foreground">{formatToPrecision(data.monsoon.totalCoolingLoad, CalculationType.POWER)} TR</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Average:</span>
                <span className="font-semibold text-foreground">{formatToPrecision(data.monsoon.avgCoolingLoad, CalculationType.POWER)} TR</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Max:</span>
                <span className="font-semibold text-foreground">{formatToPrecision(data.monsoon.maxCoolingLoad, CalculationType.POWER)} TR</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Min:</span>
                <span className="font-semibold text-foreground">{formatToPrecision(data.monsoon.minCoolingLoad, CalculationType.POWER)} TR</span>
              </div>
            </div>
          </div>

          {/* Winter */}
          <div className="rounded-lg p-4 border border-border bg-card">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
              <h3 className="font-semibold text-blue-600 dark:text-blue-400">Winter</h3>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Total Load:</span>
                <span className="font-semibold text-foreground">{formatToPrecision(data.winter.totalCoolingLoad, CalculationType.POWER)} TR</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Average:</span>
                <span className="font-semibold text-foreground">{formatToPrecision(data.winter.avgCoolingLoad, CalculationType.POWER)} TR</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Max:</span>
                <span className="font-semibold text-foreground">{formatToPrecision(data.winter.maxCoolingLoad, CalculationType.POWER)} TR</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Min:</span>
                <span className="font-semibold text-foreground">{formatToPrecision(data.winter.minCoolingLoad, CalculationType.POWER)} TR</span>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// Export types for use in other components
export type { OverallResultsData, SeasonalData }
