"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import { Separator } from "@/components/ui/separator"
import { Calculator, Download, Save } from "lucide-react"

export default function HeatLoadCalculatorPage() {
  const [formData, setFormData] = useState({
    roomLength: "",
    roomWidth: "",
    roomHeight: "",
    insulationQuality: "",
    location: "",
    numberOfPeople: "",
    numberOfLights: "",
    equipment: "",
    windows: "",
    doors: "",
  })

  const [result, setResult] = useState<{
    btuPerHour: number
    tons: number
    recommendedCapacity: number
  } | null>(null)

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const calculateHeatLoad = () => {
    // Simplified HVAC heat load calculation
    const length = Number.parseFloat(formData.roomLength) || 0
    const width = Number.parseFloat(formData.roomWidth) || 0
    const height = Number.parseFloat(formData.roomHeight) || 0
    const people = Number.parseInt(formData.numberOfPeople) || 0
    const lights = Number.parseInt(formData.numberOfLights) || 0
    const windows = Number.parseInt(formData.windows) || 0
    const doors = Number.parseInt(formData.doors) || 0

    // Base calculation: Room volume * base factor
    const roomVolume = length * width * height
    const baseBtu = roomVolume * 25 // Base BTU per cubic foot

    // Insulation factor
    const insulationFactor =
      {
        poor: 1.3,
        average: 1.0,
        good: 0.8,
        excellent: 0.6,
      }[formData.insulationQuality] || 1.0

    // Location factor
    const locationFactor =
      {
        hot: 1.2,
        moderate: 1.0,
        cold: 0.8,
      }[formData.location] || 1.0

    // Additional loads
    const peopleBtu = people * 400 // 400 BTU per person
    const lightsBtu = lights * 200 // 200 BTU per light
    const windowsBtu = windows * 1000 // 1000 BTU per window
    const doorsBtu = doors * 500 // 500 BTU per door

    // Total calculation
    const totalBtu = baseBtu * insulationFactor * locationFactor + peopleBtu + lightsBtu + windowsBtu + doorsBtu

    const tons = totalBtu / 12000 // Convert BTU to tons
    const recommendedCapacity = Math.ceil(tons * 1.2) // 20% safety margin

    setResult({
      btuPerHour: Math.round(totalBtu),
      tons: Math.round(tons * 100) / 100,
      recommendedCapacity,
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Heat Load Calculator</h1>
        <p className="text-muted-foreground">
          Calculate the required cooling capacity for HVAC systems using scientific formulas.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Input Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calculator className="h-5 w-5" />
              Room & Environmental Data
            </CardTitle>
            <CardDescription>Enter the room specifications and environmental factors</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="length">Length (ft)</Label>
                <Input
                  id="length"
                  type="number"
                  placeholder="20"
                  value={formData.roomLength}
                  onChange={(e) => handleInputChange("roomLength", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="width">Width (ft)</Label>
                <Input
                  id="width"
                  type="number"
                  placeholder="15"
                  value={formData.roomWidth}
                  onChange={(e) => handleInputChange("roomWidth", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="height">Height (ft)</Label>
                <Input
                  id="height"
                  type="number"
                  placeholder="10"
                  value={formData.roomHeight}
                  onChange={(e) => handleInputChange("roomHeight", e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Insulation Quality</Label>
                <select 
                  value={formData.insulationQuality} 
                  onChange={(e) => handleInputChange("insulationQuality", e.target.value)}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="" disabled>Select insulation</option>
                  <option value="poor">Poor</option>
                  <option value="average">Average</option>
                  <option value="good">Good</option>
                  <option value="excellent">Excellent</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label>Climate Location</Label>
                <select 
                  value={formData.location} 
                  onChange={(e) => handleInputChange("location", e.target.value)}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="" disabled>Select climate</option>
                  <option value="hot">Hot Climate</option>
                  <option value="moderate">Moderate Climate</option>
                  <option value="cold">Cold Climate</option>
                </select>
              </div>
            </div>

            <Separator />

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="people">Number of People</Label>
                <Input
                  id="people"
                  type="number"
                  placeholder="5"
                  value={formData.numberOfPeople}
                  onChange={(e) => handleInputChange("numberOfPeople", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lights">Number of Lights</Label>
                <Input
                  id="lights"
                  type="number"
                  placeholder="8"
                  value={formData.numberOfLights}
                  onChange={(e) => handleInputChange("numberOfLights", e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="windows">Number of Windows</Label>
                <Input
                  id="windows"
                  type="number"
                  placeholder="4"
                  value={formData.windows}
                  onChange={(e) => handleInputChange("windows", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="doors">Number of Doors</Label>
                <Input
                  id="doors"
                  type="number"
                  placeholder="2"
                  value={formData.doors}
                  onChange={(e) => handleInputChange("doors", e.target.value)}
                />
              </div>
            </div>

            <Button onClick={calculateHeatLoad} className="w-full" size="lg">
              <Calculator className="mr-2 h-4 w-4" />
              Calculate Heat Load
            </Button>
          </CardContent>
        </Card>

        {/* Results */}
        <Card>
          <CardHeader>
            <CardTitle>Calculation Results</CardTitle>
            <CardDescription>Required cooling capacity based on your inputs</CardDescription>
          </CardHeader>
          <CardContent>
            {result ? (
              <div className="space-y-6">
                <div className="grid gap-4">
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <div className="text-2xl font-bold text-blue-900">{result.btuPerHour.toLocaleString()} BTU/hr</div>
                    <div className="text-sm text-blue-700">Total Heat Load</div>
                  </div>

                  <div className="p-4 bg-green-50 rounded-lg">
                    <div className="text-2xl font-bold text-green-900">{result.tons} Tons</div>
                    <div className="text-sm text-green-700">Cooling Capacity Required</div>
                  </div>

                  <div className="p-4 bg-orange-50 rounded-lg">
                    <div className="text-2xl font-bold text-orange-900">{result.recommendedCapacity} Tons</div>
                    <div className="text-sm text-orange-700">Recommended Capacity (with safety margin)</div>
                  </div>
                </div>

                <Separator />

                <div className="space-y-3">
                  <h4 className="font-medium">Calculation Breakdown:</h4>
                  <div className="text-sm text-muted-foreground space-y-1">
                    <div>
                      • Room Volume: {formData.roomLength} × {formData.roomWidth} × {formData.roomHeight} ={" "}
                      {(Number.parseFloat(formData.roomLength) || 0) *
                        (Number.parseFloat(formData.roomWidth) || 0) *
                        (Number.parseFloat(formData.roomHeight) || 0)}{" "}
                      ft³
                    </div>
                    <div>• Base Load: 25 BTU/ft³</div>
                    <div>• Insulation Factor: {formData.insulationQuality}</div>
                    <div>• Climate Factor: {formData.location}</div>
                    <div>• Additional Loads: People, lights, windows, doors</div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1 bg-transparent">
                    <Save className="mr-2 h-4 w-4" />
                    Save to Project
                  </Button>
                  <Button variant="outline" className="flex-1 bg-transparent">
                    <Download className="mr-2 h-4 w-4" />
                    Export PDF
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Calculator className="mx-auto h-12 w-12 mb-4 opacity-50" />
                <p>Enter room specifications and click "Calculate Heat Load" to see results</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
