"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Loader2, Calculator, FileText, Thermometer, Sun, Zap } from "lucide-react"
import { toast } from "sonner"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { DatePicker } from "@/components/ui/date-picker"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import {
  SurfaceInput,
  InternalHeatGainInput,
  OutsideAirInput,
  NotesInput,
  HeatLoadCalculationInput,
  CalculationResult,
  SeasonType,
  SEASON_DEFAULTS,
  DEFAULT_GLASS_SURFACES,
  DEFAULT_WALL_ROOF_SURFACES,
  DEFAULT_TRANS_SURFACES,
  DEFAULT_INTERNAL_HEAT_GAIN,
  DEFAULT_OUTSIDE_AIR,
  DEFAULT_NOTES,
  getSeasonDefaults,
} from "@/types/heat-load"

const seasonDefaults = SEASON_DEFAULTS

export default function HeatLoadCalculatorPage() {
  const [isLoading, setIsLoading] = useState(false)
  const [results, setResults] = useState<CalculationResult | null>(null)
  const { getAreaUnit, getVolumeUnit, getLengthUnit } = usePreferences()

  // Get SUMMER season defaults for initial display
  const summerDefaults = getSeasonDefaults('SUMMER')

  // Function to generate default results based on SUMMER season
  const generateDefaultResults = (): CalculationResult => {
    const initialSolarGainGlassTotal = summerDefaults.glassSurfaces.reduce((sum, surface) =>
      sum + (surface.area * surface.uValueShgf * surface.factor), 0
    )

    const initialWallsRoofTotal = summerDefaults.wallRoofSurfaces.reduce((sum, surface) =>
      sum + (surface.area * surface.uValueShgf * surface.dtTd * surface.factor), 0
    )

    const initialTransTotal = summerDefaults.transSurfaces.reduce((sum, surface) =>
      sum + (surface.area * surface.uValueShgf * surface.dtTd * surface.factor), 0
    )

    const initialInternalHeatTotal = (DEFAULT_INTERNAL_HEAT_GAIN.people * DEFAULT_NOTES.peopleSensibleHeat) +
      (DEFAULT_INTERNAL_HEAT_GAIN.lightsArea * DEFAULT_NOTES.lighting * 3.41) +
      (DEFAULT_INTERNAL_HEAT_GAIN.equipmentArea * DEFAULT_NOTES.equipment * 3.41)

    const initialRoomSensibleHeat = initialSolarGainGlassTotal + initialWallsRoofTotal + initialTransTotal + initialInternalHeatTotal

    return {
      solarGainGlass: {
        surfaces: [],
        total: initialSolarGainGlassTotal
      },
      solarTransGainWallsRoof: {
        surfaces: [],
        total: initialWallsRoofTotal
      },
      transGainExceptWallsRoof: {
        surfaces: [],
        total: initialTransTotal
      },
      internalHeatGain: {
        people: DEFAULT_INTERNAL_HEAT_GAIN.people * DEFAULT_NOTES.peopleSensibleHeat,
        lights: DEFAULT_INTERNAL_HEAT_GAIN.lightsArea * DEFAULT_NOTES.lighting * 3.41,
        equipment: DEFAULT_INTERNAL_HEAT_GAIN.equipmentArea * DEFAULT_NOTES.equipment * 3.41,
        total: initialInternalHeatTotal
      },
      roomSensibleHeat: initialRoomSensibleHeat,
      outsideAirSensible: 0,
      supplyDuctHeat: 0,
      ductLeakage: 0,
      outsideAirResult: 0,
      effectiveRoomSensibleHeat: initialRoomSensibleHeat,
      latentHeat: {
        people: DEFAULT_INTERNAL_HEAT_GAIN.people * DEFAULT_NOTES.peopleLatentHeat,
        freshAir: 0,
        total: DEFAULT_INTERNAL_HEAT_GAIN.people * DEFAULT_NOTES.peopleLatentHeat
      },
      outsideAirLatent: 0,
      supplyDuctLeakageLatent: 0,
      effectiveRoomLatentHeat: DEFAULT_INTERNAL_HEAT_GAIN.people * DEFAULT_NOTES.peopleLatentHeat,
      effectiveRoomTotalHeat: initialRoomSensibleHeat + (DEFAULT_INTERNAL_HEAT_GAIN.people * DEFAULT_NOTES.peopleLatentHeat),
      outsideAirTotalHeat: 0,
      heatSubTotal: initialRoomSensibleHeat,
      grandTotalHeat: initialRoomSensibleHeat,
      tonsOfRefrigeration: initialRoomSensibleHeat / 12000,
      checkFigures: {
        cfmL: 0,
        sl: 0,
        nl: 0
      }
    }
  }

  // Default calculation results for immediate display based on SUMMER season
  const defaultResults = generateDefaultResults()

  const [formData, setFormData] = useState<HeatLoadCalculationInput>({
    jobName: "Flat",
    spaceRoom: "Bed Room 1",
    date: new Date().toISOString().split('T')[0],
    season: "SUMMER",
    estimatedBy: "Pradeep Sharma",
    revision: "A",
    solarGainGlass: [...summerDefaults.glassSurfaces],
    solarTransGainWallsRoof: [...summerDefaults.wallRoofSurfaces],
    transGainExceptWallsRoof: [...summerDefaults.transSurfaces],
    internalHeatGain: { ...DEFAULT_INTERNAL_HEAT_GAIN },
    outsideAir: { ...summerDefaults.outsideAir },
    notes: { ...DEFAULT_NOTES }
  })

  const updateSurface = (section: 'solarGainGlass' | 'solarTransGainWallsRoof' | 'transGainExceptWallsRoof', index: number, field: keyof SurfaceInput, value: number) => {
    setFormData(prev => ({
      ...prev,
      [section]: prev[section].map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    }))
  }

  const updateFormData = (field: string, value: any) => {
    setFormData(prev => {
      const newData = { ...prev, [field]: value }

      // If season changed, automatically apply new season defaults
      if (field === 'season') {
        const seasonDefaults = getSeasonDefaults(value as SeasonType)
        return {
          ...newData,
          solarGainGlass: [...seasonDefaults.glassSurfaces],
          solarTransGainWallsRoof: [...seasonDefaults.wallRoofSurfaces],
          transGainExceptWallsRoof: [...seasonDefaults.transSurfaces],
          outsideAir: { ...seasonDefaults.outsideAir }
        }
      }

      return newData
    })
  }

  const updateNestedFormData = (
    section: 'internalHeatGain' | 'outsideAir' | 'notes',
    field: string,
    value: any
  ) => {
    setFormData(prev => ({
      ...prev,
      [section]: { ...prev[section], [field]: value }
    }))
  }

  const applySeasonDefaults = () => {
    const seasonDefaults = getSeasonDefaults(formData.season)
    setFormData(prev => ({
      ...prev,
      solarGainGlass: [...seasonDefaults.glassSurfaces],
      solarTransGainWallsRoof: [...seasonDefaults.wallRoofSurfaces],
      transGainExceptWallsRoof: [...seasonDefaults.transSurfaces],
      outsideAir: { ...seasonDefaults.outsideAir }
    }))
  }

  // Calculate ERSH based on Excel formula
  const calculateERSH = () => {
    const rsh = (results || defaultResults)?.roomSensibleHeat || 0
    const supplyDuctHeat = formData.outsideAir.supplyDuctHeat
    const plyDuctLeak = formData.outsideAir.plyDuctLeak

    // ERSH = RSH + Supply Duct Heat + (Ply Duct Leak × RSH ÷ 100) + Outside Air Result
    const supplyDuctHeatGain = (supplyDuctHeat * rsh) / 100
    const plyDuctLeakGain = (plyDuctLeak * rsh) / 100
    const outsideAirResult = calculateOutsideAirResult()
    const ersh = rsh + supplyDuctHeatGain + plyDuctLeakGain + outsideAirResult

    return Math.round(ersh)
  }

  // Calculate Outside Air Result based on formula: CFM × °F × BF × CFM Factor
  const calculateOutsideAirResult = () => {
    const cfm = Math.max(2 * 7.5, (2712 * 1.0) / 60) // Use calculated CFM from ventilation
    const outsideTemp = formData.outsideAir.outsideTemp || SEASON_DEFAULTS[formData.season].db
    const roomTemp = formData.outsideAir.roomTemp || 74
    const db = outsideTemp - roomTemp // Use user-editable temperature difference (OUTSIDE - ROOM)
    const bf = SEASON_DEFAULTS[formData.season].bf
    const cfmFactor = formData.outsideAir.factorCfm

    return (cfm * db * bf * cfmFactor)
  }

  const handleCalculate = async () => {
    setIsLoading(true)
    try {
      const response = await fetch('/api/calculations/heat-load', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })

      const data = await response.json()

      if (data.success) {
        setResults(data.data)
        toast.success(`Heat load calculated successfully. Total: ${(data.data.grandTotalHeat + calculateERSH()).toFixed(2)} BTU/hr (${((data.data.grandTotalHeat + calculateERSH()) / 12000).toFixed(2)} TR)`)
      } else {
        toast.error(data.error || "An error occurred during calculation")
      }
    } catch (error) {
      toast.error("Failed to perform calculation. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  const SurfaceInputRow = ({ surface, index, section, title }: { surface: SurfaceInput, index: number, section: 'solarGainGlass' | 'solarTransGainWallsRoof' | 'transGainExceptWallsRoof', title: string }) => {
    // Calculate heat gain based on section type
    const getHeatGain = () => {
      if (section === 'solarGainGlass') {
        return surface.area * surface.uValueShgf * surface.factor
      } else {
        return surface.area * surface.uValueShgf * surface.dtTd * surface.factor
      }
    }

    const heatGain = getHeatGain()

    return (
      <div className="grid grid-cols-6 gap-2 items-center">
        <div className="col-span-1">
          <Label className="text-xs font-medium">{surface.fbm}</Label>
        </div>
        <div className="col-span-1">
          <Input
            type="number"
            step="0.01"
            value={surface.area}
            onChange={(e) => updateSurface(section, index, 'area', parseFloat(e.target.value) || 0)}
            placeholder="Area"
            className="text-xs bg-yellow-50 border-yellow-300 focus:border-yellow-500"
          />
        </div>
        <div className="col-span-1">
          <Input
            type="number"
            step="0.01"
            value={surface.uValueShgf}
            onChange={(e) => updateSurface(section, index, 'uValueShgf', parseFloat(e.target.value) || 0)}
            placeholder={section === 'solarGainGlass' ? 'Sun Gain' : 'U-Value'}
            className="text-xs bg-yellow-50 border-yellow-300 focus:border-yellow-500"
          />
        </div>
        <div className="col-span-1">
          <Input
            type="number"
            step="0.01"
            value={surface.dtTd}
            onChange={(e) => updateSurface(section, index, 'dtTd', parseFloat(e.target.value) || 0)}
            placeholder="DT/TD"
            className="text-xs bg-yellow-50 border-yellow-300 focus:border-yellow-500"
          />
        </div>
        <div className="col-span-1">
          <Input
            type="number"
            step="0.01"
            value={surface.factor}
            onChange={(e) => updateSurface(section, index, 'factor', parseFloat(e.target.value) || 0)}
            placeholder="Factor"
            className="text-xs bg-yellow-50 border-yellow-300 focus:border-yellow-500"
          />
        </div>
        <div className="col-span-1">
          <Input
            type="number"
            value={heatGain.toFixed(2)}
            readOnly
            className="text-xs bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
          />
        </div>
      </div>
    )
  }

  return (
    <div className=" space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Heat Load Calculator</h1>
          <p className="text-muted-foreground">Calculate heat load for all seasons with comprehensive analysis</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{formData.season}</Badge>
          <Button onClick={applySeasonDefaults} variant="outline" size="sm">
            Apply {formData.season} Defaults
          </Button>
        </div>
      </div>

      {/* Color Coding Legend */}
      <div className="flex items-center gap-6 p-4 bg-muted rounded-lg">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-yellow-50 border-2 border-yellow-300 rounded"></div>
          <span className="text-sm font-medium">Yellow Background = User Input (Changeable)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-red-100 border-2 border-red-300 rounded"></div>
          <span className="text-sm font-medium">Red Background = Auto-Calculated (Read-Only)</span>
        </div>
      </div>

      {/* Condition Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Thermometer className="h-5 w-5" />
            CONDITION
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollableTable>
            <table className="w-full border-collapse border border-gray-300 min-w-[900px]">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-300 px-3 py-2 text-left font-medium">CONDITION</th>
                  <th className="border border-gray-300 px-3 py-2 text-left font-medium">DB (°F)</th>
                  <th className="border border-gray-300 px-3 py-2 text-left font-medium">WB (°F)</th>
                  <th className="border border-gray-300 px-3 py-2 text-left font-medium">% RH</th>
                  <th className="border border-gray-300 px-3 py-2 text-left font-medium">DP (°F)</th>
                  <th className="border border-gray-300 px-3 py-2 text-left font-medium">GR/LB</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-gray-300 px-3 py-2 font-medium">OUTSIDE</td>
                  <td className="border border-gray-300 px-3 py-2 text-center">
                    <Input
                      type="number"
                      value={formData.outsideAir.outsideTemp || SEASON_DEFAULTS[formData.season].db}
                      onChange={(e) => updateNestedFormData('outsideAir', 'outsideTemp', parseFloat(e.target.value) || SEASON_DEFAULTS[formData.season].db)}
                      className="w-20 text-center bg-yellow-50 border-yellow-300 focus:border-yellow-500 font-bold"
                    />
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-center">
                    <Input
                      type="number"
                      value={formData.outsideAir.outsideWetBulb || 75}
                      onChange={(e) => updateNestedFormData('outsideAir', 'outsideWetBulb', parseFloat(e.target.value) || 75)}
                      className="w-20 text-center bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                    />
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-center">
                    <Input
                      type="number"
                      value={formData.outsideAir.outsideRH || 0}
                      onChange={(e) => updateNestedFormData('outsideAir', 'outsideRH', parseFloat(e.target.value) || 0)}
                      className="w-20 text-center bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                      placeholder="-"
                    />
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-center">
                    <Input
                      type="number"
                      value={formData.outsideAir.outsideDewPoint || 0}
                      onChange={(e) => updateNestedFormData('outsideAir', 'outsideDewPoint', parseFloat(e.target.value) || 0)}
                      className="w-20 text-center bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                      placeholder="-"
                    />
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-center">
                    <Input
                      type="number"
                      value={formData.outsideAir.outsideGrains || 74}
                      onChange={(e) => updateNestedFormData('outsideAir', 'outsideGrains', parseFloat(e.target.value) || 74)}
                      className="w-20 text-center bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                    />
                  </td>
                </tr>
                <tr>
                  <td className="border border-gray-300 px-3 py-2 font-medium">ROOM</td>
                  <td className="border border-gray-300 px-3 py-2 text-center">
                    <Input
                      type="number"
                      value={formData.outsideAir.roomTemp || 74}
                      onChange={(e) => updateNestedFormData('outsideAir', 'roomTemp', parseFloat(e.target.value) || 74)}
                      className="w-20 text-center bg-yellow-50 border-yellow-300 focus:border-yellow-500 font-bold"
                    />
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-center">
                    <Input
                      type="number"
                      value={formData.outsideAir.roomWetBulb || 0}
                      onChange={(e) => updateNestedFormData('outsideAir', 'roomWetBulb', parseFloat(e.target.value) || 0)}
                      className="w-20 text-center bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                      placeholder="-"
                    />
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-center">
                    <Input
                      type="number"
                      value={formData.outsideAir.roomRH || 55}
                      onChange={(e) => updateNestedFormData('outsideAir', 'roomRH', parseFloat(e.target.value) || 55)}
                      className="w-20 text-center bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                    />
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-center">
                    <Input
                      type="number"
                      value={formData.outsideAir.roomDewPoint || 0}
                      onChange={(e) => updateNestedFormData('outsideAir', 'roomDewPoint', parseFloat(e.target.value) || 0)}
                      className="w-20 text-center bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                      placeholder="-"
                    />
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-center">
                    <Input
                      type="number"
                      value={formData.outsideAir.roomGrains || 66}
                      onChange={(e) => updateNestedFormData('outsideAir', 'roomGrains', parseFloat(e.target.value) || 66)}
                      className="w-20 text-center bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                    />
                  </td>
                </tr>
                <tr>
                  <td className="border border-gray-300 px-3 py-2 font-medium">DIFFERENCE</td>
                  <td className="border border-gray-300 px-3 py-2 text-center font-bold text-blue-600">
                    {(formData.outsideAir.outsideTemp || SEASON_DEFAULTS[formData.season].db) - (formData.outsideAir.roomTemp || 74)}
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-center text-gray-400">XXXX</td>
                  <td className="border border-gray-300 px-3 py-2 text-center text-gray-400">XXXX</td>
                  <td className="border border-gray-300 px-3 py-2 text-center text-gray-400">XXXX</td>
                  <td className="border border-gray-300 px-3 py-2 text-center font-bold text-blue-600">
                    {(formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)}
                  </td>
                </tr>
              </tbody>
            </table>
          </ScrollableTable>
        </CardContent>
      </Card>

      {/* Season Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Thermometer className="h-5 w-5" />
            {formData.season} Season Environmental Conditions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div className="p-3 bg-muted rounded-lg">
              <div className="text-muted-foreground">Outside Temperature</div>
              <div className="text-xl font-bold text-primary">
                {SEASON_DEFAULTS[formData.season].db}°F
              </div>
            </div>
            <div className="p-3 bg-muted rounded-lg">
              <div className="text-muted-foreground">Temperature Difference</div>
              <div className="text-xl font-bold text-primary">
                {SEASON_DEFAULTS[formData.season].dtTd}°F
              </div>
            </div>
            <div className="p-3 bg-muted rounded-lg">
              <div className="text-muted-foreground">Bypass Factor</div>
              <div className="text-xl font-bold text-primary">
                {SEASON_DEFAULTS[formData.season].bf}
              </div>
            </div>
          </div>
          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="text-sm text-blue-800">
              <strong>Note:</strong> Changing the season will automatically update all surface values, temperature differences, and environmental conditions to match the selected season's defaults.
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Input Form */}
        <div className="lg:col-span-2 space-y-6">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Project Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="jobName">Job Name</Label>
                  <Input
                    id="jobName"
                    value={formData.jobName}
                    onChange={(e) => updateFormData('jobName', e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="spaceRoom">Space/Room</Label>
                  <Input
                    id="spaceRoom"
                    value={formData.spaceRoom}
                    onChange={(e) => updateFormData('spaceRoom', e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="date">Date</Label>
                  <DatePicker
                    value={formData.date ? new Date(formData.date + "T12:00:00") : undefined}
                    onChange={(d) => updateFormData('date', d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "")}
                  />
                </div>
                <div>
                  <Label htmlFor="season">Season</Label>
                  <select 
                    value={formData.season} 
                    onChange={(e) => updateFormData('season', e.target.value)}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {Object.keys(seasonDefaults).map(season => (
                        <option key={season} value={season}>{season}</option>
                      ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor="estimatedBy">Estimated By</Label>
                  <Input
                    id="estimatedBy"
                    value={formData.estimatedBy}
                    onChange={(e) => updateFormData('estimatedBy', e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="revision">Revision</Label>
                  <Input
                    id="revision"
                    value={formData.revision}
                    onChange={(e) => updateFormData('revision', e.target.value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Room Dimensions & Volume */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Room Dimensions & Volume
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="roomLength">Room Length (Ft.)</Label>
                  <Input
                    id="roomLength"
                    type="number"
                    step="0.1"
                    value={formData.notes.roomLength || 0}
                    onChange={(e) => updateNestedFormData('notes', 'roomLength', parseFloat(e.target.value) || 0)}
                    placeholder="Length"
                  />
                </div>
                <div>
                  <Label htmlFor="roomWidth">Room Width (Ft.)</Label>
                  <Input
                    id="roomWidth"
                    type="number"
                    step="0.1"
                    value={formData.notes.roomWidth || 0}
                    onChange={(e) => updateNestedFormData('notes', 'roomWidth', parseFloat(e.target.value) || 0)}
                    placeholder="Width"
                  />
                </div>
                <div>
                  <Label htmlFor="roomHeight">Room Height (Ft.)</Label>
                  <Input
                    id="roomHeight"
                    type="number"
                    step="0.1"
                    value={formData.notes.roomHeight}
                    onChange={(e) => updateNestedFormData('notes', 'roomHeight', parseFloat(e.target.value) || 0)}
                    placeholder="Height"
                  />
                </div>
              </div>

              {/* Calculated Values Display */}
              <div className="pt-4 border-t">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="p-3 bg-muted rounded-lg">
                    <div className="text-sm text-muted-foreground">Floor Area</div>
                    <div className="text-xl font-bold text-primary">
                      {((formData.notes.roomLength || 0) * (formData.notes.roomWidth || 0)).toFixed(2)} {getAreaUnit()}
                    </div>
                  </div>
                  <div className="p-3 bg-muted rounded-lg">
                    <div className="text-sm text-muted-foreground">Wall Area</div>
                    <div className="text-xl font-bold text-primary">
                      {((formData.notes.roomLength || 0) + (formData.notes.roomWidth || 0)) * 2 * formData.notes.roomHeight} {getAreaUnit()}
                    </div>
                  </div>
                  <div className="p-3 bg-muted rounded-lg">
                    <div className="text-sm text-muted-foreground">Room Volume</div>
                    <div className="text-xl font-bold text-primary">
                      {((formData.notes.roomLength || 0) * (formData.notes.roomWidth || 0) * formData.notes.roomHeight).toFixed(2)} {getVolumeUnit()}
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Solar Gain (Glass) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sun className="h-5 w-5" />
                Solar Gain (Glass)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-6 gap-2 text-xs font-medium text-muted-foreground">
                <div>ITEM</div>
                <div>Area ({getAreaUnit()})</div>
                <div>Sun Gain (Btu/h.{getAreaUnit()})</div>
                <div>DT/TD (°F)</div>
                <div>Factor</div>
                <div>HEAT GAIN (Btu/hour)</div>
              </div>
              {formData.solarGainGlass.map((surface, index) => (
                <SurfaceInputRow
                  key={surface.fbm}
                  surface={surface}
                  index={index}
                  section="solarGainGlass"
                  title="Solar Gain Glass"
                />
              ))}
              {(results || defaultResults) && (
                <div className="pt-2 border-t">
                  <div className="grid grid-cols-6 gap-2">
                    <div className="col-span-5 font-medium">Total</div>
                    <div className="font-bold text-primary">{(results || defaultResults).solarGainGlass?.total?.toFixed(2) || '0.00'}</div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Solar & Transmission Gain (Walls & Roof) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Thermometer className="h-5 w-5" />
                Solar & Transmission Gain (Walls & Roof)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-6 gap-2 text-xs font-medium text-muted-foreground">
                <div>ITEM</div>
                <div>Area ({getAreaUnit()})</div>
                <div>U-Value (Btu/h.{getAreaUnit()})</div>
                <div>Eq. temp. diff. (°F)</div>
                <div>Factor</div>
                <div>HEAT GAIN (Btu/hour)</div>
              </div>
              {formData.solarTransGainWallsRoof.map((surface, index) => (
                <SurfaceInputRow
                  key={surface.fbm}
                  surface={surface}
                  index={index}
                  section="solarTransGainWallsRoof"
                  title="Walls & Roof"
                />
              ))}
              {(results || defaultResults) && (
                <div className="pt-2 border-t">
                  <div className="grid grid-cols-6 gap-2">
                    <div className="col-span-5 font-medium">Total</div>
                    <div className="font-bold text-primary">{(results || defaultResults).solarTransGainWallsRoof?.total?.toFixed(2) || '0.00'}</div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Transmission Gain (Except Walls & Roof) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Thermometer className="h-5 w-5" />
                Transmission Gain (Except Walls & Roof)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-6 gap-2 text-xs font-medium text-muted-foreground">
                <div>ITEM</div>
                <div>Area ({getAreaUnit()})</div>
                <div>U-Value (Btu/h.{getAreaUnit()})</div>
                <div>Temp. diff. (°F)</div>
                <div>Factor</div>
                <div>HEAT GAIN (Btu/hour)</div>
              </div>
              {formData.transGainExceptWallsRoof.map((surface, index) => (
                <SurfaceInputRow
                  key={surface.fbm}
                  surface={surface}
                  index={index}
                  section="transGainExceptWallsRoof"
                  title="Except Walls & Roof"
                />
              ))}
              {(results || defaultResults) && (
                <div className="pt-2 border-t">
                  <div className="grid grid-cols-6 gap-2">
                    <div className="col-span-5 font-medium">
                      Total
                    </div>
                    <div className="font-bold text-primary">{(results || defaultResults).transGainExceptWallsRoof?.total?.toFixed(2) || '0.00'}</div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Internal Heat Gain */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5" />
                Internal Heat Gain
              </CardTitle>


            </CardHeader>
            <CardContent className="space-y-4">
              {/* Input Fields */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="people">Number of People</Label>
                  <Input
                    id="people"
                    type="number"
                    value={formData.internalHeatGain.people}
                    onChange={(e) => updateNestedFormData('internalHeatGain', 'people', parseInt(e.target.value) || 0)}
                    className="bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                  />
                </div>
                <div>
                  <Label htmlFor="lightsArea">Lights Area ({getAreaUnit()})</Label>
                  <Input
                    id="lightsArea"
                    type="number"
                    value={formData.internalHeatGain.lightsArea}
                    onChange={(e) => updateNestedFormData('internalHeatGain', 'lightsArea', parseFloat(e.target.value) || 0)}
                    className="bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                  />
                </div>
                <div>
                  <Label htmlFor="equipmentArea">Equipment Area ({getAreaUnit()})</Label>
                  <Input
                    id="equipmentArea"
                    type="number"
                    value={formData.internalHeatGain.equipmentArea}
                    onChange={(e) => updateNestedFormData('internalHeatGain', 'equipmentArea', parseFloat(e.target.value) || 0)}
                    className="bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                  />
                </div>
                <div>
                  <Label>Total Heat Gain (BTU/hr)</Label>
                  <Input
                    type="number"
                    value={(results || defaultResults)?.internalHeatGain?.total?.toFixed(2) || '0.00'}
                    readOnly
                    className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                  />
                </div>
              </div>


              {(results || defaultResults) && (
                <div className="pt-2 border-t">
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="font-medium">People:</span> {(results || defaultResults).internalHeatGain?.people?.toFixed(2) || '0.00'} BTU/hr
                      <div className="text-xs text-muted-foreground">
                        ({formData.internalHeatGain.people} × {formData.notes.peopleSensibleHeat})
                      </div>
                    </div>
                    <div>
                      <span className="font-medium">Lights:</span> {(results || defaultResults).internalHeatGain?.lights?.toFixed(2) || '0.00'} BTU/hr
                      <div className="text-xs text-muted-foreground">
                        ({formData.internalHeatGain.lightsArea} × {formData.notes.lighting} × 3.41)
                      </div>
                    </div>
                    <div>
                      <span className="font-medium">Equipment:</span> {(results || defaultResults).internalHeatGain?.equipment?.toFixed(2) || '0.00'} BTU/hr
                      <div className="text-xs text-muted-foreground">
                        ({formData.internalHeatGain.equipmentArea} × {formData.notes.equipment} × 3.41)
                      </div>
                    </div>
                  </div>
                  <div className="pt-2 border-t">
                    <div className="font-bold text-primary">Total: {(results || defaultResults).internalHeatGain?.total?.toFixed(2) || '0.00'} BTU/hr</div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Supply Duct Heat & Fan HP Heat Gain */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Thermometer className="h-5 w-5" />
                Supply Duct Heat & Fan HP Heat Gain
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="supplyDuctHeat">Supply Duct Heat (%)</Label>
                  <Input
                    id="supplyDuctHeat"
                    type="number"
                    step="0.01"
                    value={formData.outsideAir.supplyDuctHeat}
                    onChange={(e) => updateNestedFormData('outsideAir', 'supplyDuctHeat', parseFloat(e.target.value) || 0)}
                    className="bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                  />
                  <div className="text-xs text-muted-foreground">gain+ (RSH × % ÷ 100)</div>
                </div>
                <div>
                  <Label htmlFor="plyDuctLeak">Ply Duct Leak (k)</Label>
                  <Input
                    id="plyDuctLeak"
                    type="number"
                    step="0.01"
                    value={formData.outsideAir.plyDuctLeak}
                    onChange={(e) => updateNestedFormData('outsideAir', 'plyDuctLeak', parseFloat(e.target.value) || 0)}
                    className="bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                  />
                  <div className="text-xs text-muted-foreground">gain+</div>
                </div>
                <div>
                  <Label htmlFor="heatGainFromFanHP">Heat Gain from Fan HP (%)</Label>
                  <Input
                    id="heatGainFromFanHP"
                    type="number"
                    step="0.01"
                    value={formData.outsideAir.heatGainFromFanHP}
                    onChange={(e) => updateNestedFormData('outsideAir', 'heatGainFromFanHP', parseFloat(e.target.value) || 0)}
                    className="bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                  />
                  <div className="text-xs text-muted-foreground">gain+ (RSH × % ÷ 100)</div>
                </div>
                <div>
                  <Label htmlFor="safetyFactor">Safety Factor (%)</Label>
                  <Input
                    id="safetyFactor"
                    type="number"
                    step="0.01"
                    value={formData.outsideAir.safetyFactor}
                    onChange={(e) => updateNestedFormData('outsideAir', 'safetyFactor', parseFloat(e.target.value) || 0)}
                    className="bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                  />
                  <div className="text-xs text-muted-foreground">gain+ (RSH × % ÷ 100)</div>
                </div>
              </div>

              {/* Calculated Results Display */}
              <div className="pt-4 border-t">
                <div className="grid grid-cols-2 gap-4 text-center">
                  <div className="p-3 bg-muted rounded-lg">
                    <div className="text-sm text-muted-foreground">Supply Duct Heat Result</div>
                    <div className="text-xl font-bold text-primary">
                      {((formData.outsideAir.supplyDuctHeat * ((results || defaultResults)?.roomSensibleHeat || 0)) / 100).toFixed(0)} BTU/hr
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formData.outsideAir.supplyDuctHeat}% × {(results || defaultResults)?.roomSensibleHeat?.toFixed(0) || '0'} ÷ 100
                    </div>
                  </div>
                  <div className="p-3 bg-muted rounded-lg">
                    <div className="text-sm text-muted-foreground">Fan HP Heat Gain Result</div>
                    <div className="text-xl font-bold text-primary">
                      {((formData.outsideAir.heatGainFromFanHP * formData.outsideAir.safetyFactor * ((results || defaultResults)?.roomSensibleHeat || 0)) / 10000).toFixed(0)} BTU/hr
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formData.outsideAir.heatGainFromFanHP}% × {formData.outsideAir.safetyFactor}% × {(results || defaultResults)?.roomSensibleHeat?.toFixed(0) || '0'} ÷ 10000
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Outside Air (Ventilation) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Thermometer className="h-5 w-5" />
                OUTSIDE AIR (VENTILATION)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-4 gap-4">
                <div>
                  <Label>2 People ×</Label>
                  <Input
                    type="number"
                    value="7.5"
                    readOnly
                    className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                  />
                  <div className="text-xs text-muted-foreground">CFM/Person</div>
                </div>
                <div>
                  <Label>2712 Cu ft ×</Label>
                  <Input
                    type="number"
                    value="1.0"
                    readOnly
                    className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                  />
                  <div className="text-xs text-muted-foreground">Air change per hour</div>
                </div>
                <div>
                  <Label>Result</Label>
                  <Input
                    type="number"
                    value="15"
                    readOnly
                    className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                  />
                </div>
                <div>
                  <Label>Result</Label>
                  <Input
                    type="number"
                    value="45"
                    readOnly
                    className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                  />
                </div>
              </div>

              {/* CFM Ventilation Result */}
              <div className="pt-4 border-t">
                <div className="text-center">
                  <div className="text-sm text-muted-foreground">CFM VENTILATION</div>
                  <div className="text-2xl font-bold text-primary">
                    {Math.max(2 * 7.5, (2712 * 1.0) / 60)} CFM
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Max of: People-based (15) vs Volume-based (45)
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Outside Air */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Thermometer className="h-5 w-5" />
                OUTSIDE AIR
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-4 gap-4">
                <div>
                  <Label htmlFor="cfm">CFM</Label>
                  <Input
                    id="cfm"
                    type="number"
                    step="0.01"
                    value={Math.max(2 * 7.5, (2712 * 1.0) / 60)}
                    readOnly
                    className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                  />
                </div>
                <div>
                  <Label htmlFor="db">°F</Label>
                  <Input
                    id="db"
                    type="number"
                    step="0.01"
                    value={(formData.outsideAir.outsideTemp || SEASON_DEFAULTS[formData.season].db) - (formData.outsideAir.roomTemp || 74)}
                    readOnly
                    className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                  />
                </div>
                <div>
                  <Label htmlFor="bf">BF</Label>
                  <Input
                    id="bf"
                    type="number"
                    step="0.01"
                    value={SEASON_DEFAULTS[formData.season].bf}
                    readOnly
                    className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                  />
                </div>
                <div>
                  <Label htmlFor="factorCfm">CFM Factor</Label>
                  <Input
                    id="factorCfm"
                    type="number"
                    step="0.01"
                    value={formData.outsideAir.factorCfm}
                    readOnly
                    className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Calculated Outside Air Result */}
              <div className="pt-4 border-t">
                <div className="text-center">
                  <div className="text-sm text-muted-foreground">Outside Air Result</div>
                  <div className="text-2xl font-bold text-primary">
                    {calculateOutsideAirResult().toFixed(2)} BTU/hr
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Formula: CFM × °F × BF × CFM Factor
                  </div>
                  <div className="text-xs text-muted-foreground">
                    = {Math.max(2 * 7.5, (2712 * 1.0) / 60)} × {(formData.outsideAir.outsideTemp || SEASON_DEFAULTS[formData.season].db) - (formData.outsideAir.roomTemp || 74)} × {SEASON_DEFAULTS[formData.season].bf} × {formData.outsideAir.factorCfm}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>



          {/* Effective Room Sensible Heat */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-primary">
                <Calculator className="h-5 w-5" />
                EFFECTIVE ROOM SENSIBLE HEAT (ERSH)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-center">
                <div className="text-3xl font-bold text-primary">
                  {calculateERSH()}
                </div>
                <div className="text-sm text-muted-foreground">BTU/hr</div>

                <div className="mt-4 text-xs text-muted-foreground space-y-1">
                  <div>Calculation Breakdown:</div>
                  <div>RSH: {(results || defaultResults)?.roomSensibleHeat?.toFixed(0) || '0'}</div>
                  <div>+ Supply Duct Heat: {((formData.outsideAir.supplyDuctHeat * ((results || defaultResults)?.roomSensibleHeat || 0)) / 100).toFixed(0)}</div>
                  <div>+ Ply Duct Leak: {((formData.outsideAir.plyDuctLeak * ((results || defaultResults)?.roomSensibleHeat || 0)) / 100).toFixed(0)}</div>
                  <div>+ Outside Air Result: {calculateOutsideAirResult().toFixed(0)}</div>
                  <div>= ERSH: {calculateERSH()}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Comprehensive Heat Load Analysis */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-primary">
                <Calculator className="h-5 w-5" />
                COMPREHENSIVE HEAT LOAD ANALYSIS
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* LATENT HEAT Section */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-blue-600">LATENT HEAT</h3>
                <div className="grid grid-cols-5 gap-4 text-sm">
                  <div>
                    <Label className="text-xs font-medium">People</Label>
                    <Input
                      type="number"
                      value={formData.internalHeatGain.people}
                      onChange={(e) => updateNestedFormData('internalHeatGain', 'people', parseInt(e.target.value) || 0)}
                      className="bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Nos X</Label>
                    <Input
                      type="number"
                      value={formData.notes.peopleLatentHeat}
                      onChange={(e) => updateNestedFormData('notes', 'peopleLatentHeat', parseInt(e.target.value) || 0)}
                      className="bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">ROOM LATENT HEAT</Label>
                    <Input
                      type="number"
                      value={(formData.internalHeatGain.people * formData.notes.peopleLatentHeat).toFixed(0)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Supply duct leakage loss</Label>
                    <div className="space-y-2">
                      <Input
                        type="number"
                        value={formData.outsideAir.plyDuctLeak}
                        onChange={(e) => updateNestedFormData('outsideAir', 'plyDuctLeak', parseFloat(e.target.value) || 0)}
                        className="bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                      />

                    </div>
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Result (0.05 × RLH)</Label>
                    <Input
                      type="number"
                      value={(0.05 * (formData.internalHeatGain.people * formData.notes.peopleLatentHeat)).toFixed(3)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                </div>
              </div>

              {/* OUTSIDE AIR Section */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-green-600">OUTSIDE AIR</h3>
                <div className="grid grid-cols-6 gap-4 text-sm">
                  <div>
                    <Label className="text-xs font-medium">CFM</Label>
                    <Input
                      type="number"
                      value={Math.max(2 * 7.5, (2712 * 1.0) / 60)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">GR/LB</Label>
                    <Input
                      type="number"
                      value={(formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                    <div className="text-xs text-muted-foreground">
                      From CONDITION table
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs font-medium">BF</Label>
                    <Input
                      type="number"
                      value={SEASON_DEFAULTS[formData.season].bf}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                    <div className="text-xs text-muted-foreground">
                      From Season Defaults
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs font-medium">FACTOR</Label>
                    <Input
                      type="number"
                      value="0.68"
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Total</Label>
                    <Input
                      type="number"
                      value={(Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)) * SEASON_DEFAULTS[formData.season].bf * 0.68).toFixed(0)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">EFFECTIVE ROOM LATENT HEAT (ERLH)</Label>
                    <Input
                      type="number"
                      value={((formData.internalHeatGain.people * formData.notes.peopleLatentHeat) +
                        (0.05 * (formData.internalHeatGain.people * formData.notes.peopleLatentHeat)) +
                        (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)) * SEASON_DEFAULTS[formData.season].bf * 0.68)).toFixed(0)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">EFFECTIVE ROOM TOTAL HEAT</Label>
                    <Input
                      type="number"
                      value={(calculateERSH() +
                        (formData.internalHeatGain.people * formData.notes.peopleLatentHeat) +
                        (0.05 * (formData.internalHeatGain.people * formData.notes.peopleLatentHeat)) +
                        (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)) * SEASON_DEFAULTS[formData.season].bf * 0.68)).toFixed(0)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                </div>
              </div>

              {/* OUTSIDE AIR HEAT (SENSIBLE) Section */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-orange-600">OUTSIDE AIR HEAT (SENSIBLE)</h3>
                <div className="grid grid-cols-5 gap-4 text-sm">
                  <div>
                    <Label className="text-xs font-medium">CFM</Label>
                    <Input
                      type="number"
                      value={Math.max(2 * 7.5, (2712 * 1.0) / 60)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">°F</Label>
                    <Input
                      type="number"
                      value={(formData.outsideAir.outsideTemp || SEASON_DEFAULTS[formData.season].db) - (formData.outsideAir.roomTemp || 74)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">1 - BF</Label>
                    <Input
                      type="number"
                      value={(1 - SEASON_DEFAULTS[formData.season].bf).toFixed(2)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">FACTOR</Label>
                    <Input
                      type="number"
                      value="1.08"
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Result</Label>
                    <Input
                      type="number"
                      value={(Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideTemp || SEASON_DEFAULTS[formData.season].db) - (formData.outsideAir.roomTemp || 74)) * (1 - SEASON_DEFAULTS[formData.season].bf) * 1.08).toFixed(0)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                </div>
              </div>

              {/* OUTSIDE AIR HEAT (LATENT) Section */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-purple-600">OUTSIDE AIR HEAT (LATENT)</h3>
                <div className="grid grid-cols-5 gap-4 text-sm">
                  <div>
                    <Label className="text-xs font-medium">CFM</Label>
                    <Input
                      type="number"
                      value={Math.max(2 * 7.5, (2712 * 1.0) / 60)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">GR/LB</Label>
                    <Input
                      type="number"
                      value={(formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                    <div className="text-xs text-muted-foreground">
                      From CONDITION table
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs font-medium">1 - BF</Label>
                    <Input
                      type="number"
                      value={(1 - SEASON_DEFAULTS[formData.season].bf).toFixed(2)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">FACTOR</Label>
                    <Input
                      type="number"
                      value="0.68"
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Result</Label>
                    <Input
                      type="number"
                      value={(Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)) * (1 - SEASON_DEFAULTS[formData.season].bf) * 0.68).toFixed(0)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                </div>
              </div>

              {/* Bottom Summary Section */}
              <div className="space-y-4 pt-4 border-t-2 border-gray-300">
                <h3 className="text-lg font-semibold text-red-600">HEAT SUB TOTAL & GRAND TOTAL</h3>
                <div className="grid grid-cols-5 gap-4 text-sm">
                  <div>
                    <Label className="text-xs font-medium">Return duct heat gain & leak. loss +</Label>
                    <Input
                      type="number"
                      step="0.1"
                      value={formData.outsideAir.ductHeatGainLeakLoss || 0}
                      onChange={(e) => updateNestedFormData('outsideAir', 'ductHeatGainLeakLoss', parseFloat(e.target.value) || 0)}
                      className="bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Dehum. & Pipe loss (%)</Label>
                    <Input
                      type="number"
                      value={(
                        ((formData.outsideAir.ductHeatGainLeakLoss || 0) / 100) *
                        ((calculateERSH() +
                          (formData.internalHeatGain.people * formData.notes.peopleLatentHeat) +
                          (0.05 * (formData.internalHeatGain.people * formData.notes.peopleLatentHeat)) +
                          (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)) * SEASON_DEFAULTS[formData.season].bf * 0.68)) +
                          (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideTemp || SEASON_DEFAULTS[formData.season].db) - (formData.outsideAir.roomTemp || 74)) * (1 - SEASON_DEFAULTS[formData.season].bf) * 1.08) +
                          (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)) * (1 - SEASON_DEFAULTS[formData.season].bf) * 0.68))
                      ).toFixed(0)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">HEAT SUB TOTAL</Label>
                    <Input
                      type="number"
                      value={((calculateERSH() +
                        (formData.internalHeatGain.people * formData.notes.peopleLatentHeat) +
                        (0.05 * (formData.internalHeatGain.people * formData.notes.peopleLatentHeat)) +
                        (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)) * SEASON_DEFAULTS[formData.season].bf * 0.68)) +
                        (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideTemp || SEASON_DEFAULTS[formData.season].db) - (formData.outsideAir.roomTemp || 74)) * (1 - SEASON_DEFAULTS[formData.season].bf) * 1.08) +
                        (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)) * (1 - SEASON_DEFAULTS[formData.season].bf) * 0.68)).toFixed(0)}
                      readOnly
                      className="bg-red-100 border-red-300 text-red-800 font-bold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">TR</Label>
                    <Input
                      type="number"
                      value={(
                        ((calculateERSH() +
                          (formData.internalHeatGain.people * formData.notes.peopleLatentHeat) +
                          (0.05 * (formData.internalHeatGain.people * formData.notes.peopleLatentHeat)) +
                          (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)) * SEASON_DEFAULTS[formData.season].bf * 0.68) +
                          (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideTemp || SEASON_DEFAULTS[formData.season].db) - (formData.outsideAir.roomTemp || 74)) * (1 - SEASON_DEFAULTS[formData.season].bf) * 1.08) +
                          (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)) * (1 - SEASON_DEFAULTS[formData.season].bf) * 0.68)) +
                         (((formData.outsideAir.ductHeatGainLeakLoss || 0) / 100) *
                           ((calculateERSH() +
                             (formData.internalHeatGain.people * formData.notes.peopleLatentHeat) +
                             (0.05 * (formData.internalHeatGain.people * formData.notes.peopleLatentHeat)) +
                             (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)) * SEASON_DEFAULTS[formData.season].bf * 0.68)) +
                             (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideTemp || SEASON_DEFAULTS[formData.season].db) - (formData.outsideAir.roomTemp || 74)) * (1 - SEASON_DEFAULTS[formData.season].bf) * 1.08) +
                             (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)) * (1 - SEASON_DEFAULTS[formData.season].bf) * 0.68)))) / 12000
                      ).toFixed(2)}
                      readOnly
                      className="bg-gray-700 border-gray-600 text-white font-bold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">GRAND TOTAL HEAT</Label>
                    <Input
                      type="number"
                      value={(
                        (calculateERSH() +
                          (formData.internalHeatGain.people * formData.notes.peopleLatentHeat) +
                          (0.05 * (formData.internalHeatGain.people * formData.notes.peopleLatentHeat)) +
                          (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)) * SEASON_DEFAULTS[formData.season].bf * 0.68) +
                          (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideTemp || SEASON_DEFAULTS[formData.season].db) - (formData.outsideAir.roomTemp || 74)) * (1 - SEASON_DEFAULTS[formData.season].bf) * 1.08) +
                          (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)) * (1 - SEASON_DEFAULTS[formData.season].bf) * 0.68)) +
                        (((formData.outsideAir.ductHeatGainLeakLoss || 0) / 100) *
                          ((calculateERSH() +
                            (formData.internalHeatGain.people * formData.notes.peopleLatentHeat) +
                            (0.05 * (formData.internalHeatGain.people * formData.notes.peopleLatentHeat)) +
                            (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)) * SEASON_DEFAULTS[formData.season].bf * 0.68)) +
                            (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideTemp || SEASON_DEFAULTS[formData.season].db) - (formData.outsideAir.roomTemp || 74)) * (1 - SEASON_DEFAULTS[formData.season].bf) * 1.08) +
                            (Math.max(2 * 7.5, (2712 * 1.0) / 60) * ((formData.outsideAir.outsideGrains || 74) - (formData.outsideAir.roomGrains || 66)) * (1 - SEASON_DEFAULTS[formData.season].bf) * 0.68)))
                      ).toFixed(0)}
                      readOnly
                      className="bg-gray-700 border-gray-600 text-white font-bold cursor-not-allowed"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Notes/Remarks */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Notes/Remarks
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="occupancy">Occupancy (Nos.)</Label>
                  <Input
                    id="occupancy"
                    type="number"
                    step="0.1"
                    value={formData.notes.occupancy}
                    onChange={(e) => updateNestedFormData('notes', 'occupancy', parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <Label htmlFor="lighting">Lighting (W/{getAreaUnit()})</Label>
                  <Input
                    id="lighting"
                    type="number"
                    step="0.1"
                    value={formData.notes.lighting}
                    onChange={(e) => updateNestedFormData('notes', 'lighting', parseFloat(e.target.value) || 0)}
                    className="bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                  />
                </div>
                <div>
                  <Label htmlFor="equipment">Equipment (W/{getAreaUnit()})</Label>
                  <Input
                    id="equipment"
                    type="number"
                    step="0.1"
                    value={formData.notes.equipment}
                    onChange={(e) => updateNestedFormData('notes', 'equipment', parseFloat(e.target.value) || 0)}
                    className="bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                  />
                </div>


                <div>
                  <Label htmlFor="roomLength">Room Length (Ft.)</Label>
                  <Input
                    id="roomLength"
                    type="number"
                    step="0.1"
                    value={formData.notes.roomLength || 0}
                    onChange={(e) => updateNestedFormData('notes', 'roomLength', parseFloat(e.target.value) || 0)}
                    className="bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                  />
                </div>
                <div>
                  <Label htmlFor="roomWidth">Room Width (Ft.)</Label>
                  <Input
                    id="roomWidth"
                    type="number"
                    step="0.1"
                    value={formData.notes.roomWidth || 0}
                    onChange={(e) => updateNestedFormData('notes', 'roomWidth', parseFloat(e.target.value) || 0)}
                    className="bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                  />
                </div>
                <div>
                  <Label htmlFor="roomHeight">Room Height (Ft.)</Label>
                  <Input
                    id="roomHeight"
                    type="number"
                    step="0.1"
                    value={formData.notes.roomHeight}
                    onChange={(e) => updateNestedFormData('notes', 'roomHeight', parseFloat(e.target.value) || 0)}
                    className="bg-yellow-50 border-yellow-300 focus:border-yellow-500"
                  />
                </div>
                <div>
                  <Label htmlFor="freshAir">Fresh Air (CFM per person)</Label>
                  <Input
                    id="freshAir"
                    type="number"
                    step="0.1"
                    value={formData.notes.freshAir}
                    onChange={(e) => updateNestedFormData('notes', 'freshAir', parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <Label htmlFor="infiltration">Infiltration (Air change per hour)</Label>
                  <Input
                    id="infiltration"
                    type="number"
                    step="0.1"
                    value={formData.notes.infiltration}
                    onChange={(e) => updateNestedFormData('notes', 'infiltration', parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <Label htmlFor="peopleSensibleHeat">People Sensible Heat (BTU/hr per person)</Label>
                  <Input
                    id="peopleSensibleHeat"
                    type="number"
                    value={formData.notes.peopleSensibleHeat}
                    onChange={(e) => updateNestedFormData('notes', 'peopleSensibleHeat', parseInt(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <Label htmlFor="peopleLatentHeat">People Latent Heat (BTU/hr per person)</Label>
                  <Input
                    id="peopleLatentHeat"
                    type="number"
                    value={formData.notes.peopleLatentHeat}
                    onChange={(e) => updateNestedFormData('notes', 'peopleLatentHeat', parseInt(e.target.value) || 0)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Button
            onClick={handleCalculate}
            disabled={isLoading}
            className="w-full"
            size="lg"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Calculating...
              </>
            ) : (
              <>
                <Calculator className="mr-2 h-4 w-4" />
                Calculate Heat Load
              </>
            )}
          </Button>
        </div>

        {/* Results Panel */}
        <div className="space-y-6">
          {(results || defaultResults) && (
            <>
              {/* Summary Results */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-center text-2xl font-bold text-primary">
                    {(((results?.grandTotalHeat || 0) + calculateERSH()) / 12000).toFixed(2)} TR
                  </CardTitle>
                  <p className="text-center text-muted-foreground">
                    Tons of Refrigeration (including ERSH)
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-center">
                    <div className="text-3xl font-bold text-primary">
                      {(results?.grandTotalHeat || 0) + calculateERSH()}
                    </div>
                    <div className="text-sm text-muted-foreground">BTU/hr (including ERSH)</div>
                  </div>

                  <Separator />

                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>Room Sensible Heat:</span>
                      <span className="font-medium">{(results || defaultResults)?.roomSensibleHeat?.toFixed(0) || '0'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Effective RSH (ERSH):</span>
                      <span className="font-medium">{calculateERSH()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Effective RLH:</span>
                      <span className="font-medium">{(results || defaultResults)?.effectiveRoomLatentHeat?.toFixed(0) || '0'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Effective RTH:</span>
                      <span className="font-medium">{(results || defaultResults)?.effectiveRoomTotalHeat?.toFixed(0) || '0'}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Detailed Results */}
              <Card>
                <CardHeader>
                  <CardTitle>Detailed Results</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div className="text-sm">
                      <div className="font-medium">Solar Gain (Glass):</div>
                      <div className="text-primary font-bold">{results?.solarGainGlass?.total?.toFixed(2) || '0.00'} BTU/hr</div>
                    </div>

                    <div className="text-sm">
                      <div className="font-medium">Walls & Roof:</div>
                      <div className="text-primary font-bold">{results?.solarTransGainWallsRoof?.total?.toFixed(2) || '0.00'} BTU/hr</div>
                    </div>

                    <div className="text-sm">
                      <div className="font-medium">Partitions & Ceiling:</div>
                      <div className="text-primary font-bold">{results?.transGainExceptWallsRoof?.total?.toFixed(2) || '0.00'} BTU/hr</div>
                    </div>

                    <div className="text-sm">
                      <div className="font-medium">Internal Heat:</div>
                      <div className="text-primary font-bold">{results?.internalHeatGain?.total?.toFixed(2) || '0.00'} BTU/hr</div>
                    </div>

                    <Separator />

                    <div className="text-sm">
                      <div className="font-medium">Supply Duct Heat:</div>
                      <div className="text-primary font-bold">{formData.outsideAir.supplyDuctHeat}%</div>
                      <div className="text-xs text-muted-foreground">
                        ({formData.outsideAir.supplyDuctHeat}% × {(results || defaultResults)?.roomSensibleHeat?.toFixed(0) || '0'} ÷ 100 = {((formData.outsideAir.supplyDuctHeat * ((results || defaultResults)?.roomSensibleHeat || 0)) / 100).toFixed(0)} BTU/hr)
                      </div>
                    </div>

                    <div className="text-sm">
                      <div className="font-medium">Ply Duct Leak:</div>
                      <div className="text-primary font-bold">{formData.outsideAir.plyDuctLeak} k</div>
                    </div>



                    <div className="text-sm">
                      <div className="font-medium">Outside Air CFM:</div>
                      <div className="text-primary font-bold">{Math.max(2 * 7.5, (2712 * 1.0) / 60)} CFM</div>
                    </div>

                    <div className="text-sm">
                      <div className="font-medium">Outside Air Temperature Difference:</div>
                      <div className="text-primary font-bold">{(formData.outsideAir.outsideTemp || SEASON_DEFAULTS[formData.season].db) - (formData.outsideAir.roomTemp || 74)}°F</div>
                      <div className="text-xs text-muted-foreground">
                        (Outside: {formData.outsideAir.outsideTemp || SEASON_DEFAULTS[formData.season].db}°F - Room: {formData.outsideAir.roomTemp || 74}°F)
                      </div>
                    </div>

                    <div className="text-sm">
                      <div className="font-medium">Bypass Factor:</div>
                      <div className="text-primary font-bold">{SEASON_DEFAULTS[formData.season].bf}</div>
                    </div>

                    <div className="text-sm">
                      <div className="font-medium">Outside Air Result:</div>
                      <div className="text-primary font-bold">{calculateOutsideAirResult().toFixed(2)} BTU/hr</div>
                      <div className="text-xs text-muted-foreground">
                        CFM × °F × BF × CFM Factor = {Math.max(2 * 7.5, (2712 * 1.0) / 60)} × {(formData.outsideAir.outsideTemp || SEASON_DEFAULTS[formData.season].db) - (formData.outsideAir.roomTemp || 74)} × {SEASON_DEFAULTS[formData.season].bf} × {formData.outsideAir.factorCfm}
                      </div>
                    </div>

                    <div className="text-sm">
                      <div className="font-medium">Effective Room Sensible Heat (ERSH):</div>
                      <div className="text-primary font-bold">{calculateERSH()} BTU/hr</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Check Figures */}
              <Card>
                <CardHeader>
                  <CardTitle>Check Figures</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>CFM L:</span>
                    <span className="font-medium">{results?.checkFigures?.cfmL?.toFixed(6) || '0.000000'}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>SL:</span>
                    <span className="font-medium">{results?.checkFigures?.sl?.toFixed(2) || '0.00'}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>NL:</span>
                    <span className="font-medium">{results?.checkFigures?.nl?.toFixed(2) || '0.00'}</span>
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {/* Room Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Room Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-medium">Dimensions:</span>
                  <div className="text-muted-foreground">
                    {formData.notes.roomLength || 0} × {formData.notes.roomWidth || 0} × {formData.notes.roomHeight} {getLengthUnit()}
                  </div>
                </div>
                <div>
                  <span className="font-medium">Floor Area:</span>
                  <div className="text-primary font-medium">
                    {((formData.notes.roomLength || 0) * (formData.notes.roomWidth || 0)).toFixed(2)} {getAreaUnit()}
                  </div>
                </div>
                <div>
                  <span className="font-medium">Wall Area:</span>
                  <div className="text-primary font-medium">
                    {((formData.notes.roomLength || 0) + (formData.notes.roomWidth || 0)) * 2 * formData.notes.roomHeight} {getAreaUnit()}
                  </div>
                </div>
                <div>
                  <span className="font-medium">Room Volume:</span>
                  <div className="text-primary font-medium">
                    {((formData.notes.roomLength || 0) * (formData.notes.roomWidth || 0) * formData.notes.roomHeight).toFixed(2)} {getVolumeUnit()}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Instructions */}
          <Card>
            <CardHeader>
              <CardTitle>Instructions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <p>1. Fill in all required fields for your space</p>
              <p>2. Select the appropriate season</p>
              <p>3. Enter surface areas and thermal properties</p>
              <p>4. Specify internal heat sources</p>
              <p>5. Click Calculate to get results</p>
              <p>6. Results show total heat load in BTU/hr and TR</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
