import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { CalculationResult } from '@/types/heat-load'

// Validation schemas for heat load calculation inputs
const GlassSurfaceSchema = z.object({
  fbm: z.string().min(1, "FBM identifier is required"),
  area: z.number().min(0, "Area must be non-negative"),
  uValueShgf: z.number().min(0, "U-Value/SHGF must be non-negative"),
  dtTd: z.number(),
  factor: z.number().min(0, "Factor must be non-negative"),
})

const WallRoofSurfaceSchema = z.object({
  fbm: z.string().min(1, "FBM identifier is required"),
  area: z.number().min(0, "Area must be non-negative"),
  uValueShgf: z.number().min(0, "U-Value/SHGF must be non-negative"),
  dtTd: z.number(),
  factor: z.number().min(0, "Factor must be non-negative"),
})

const InternalHeatGainSchema = z.object({
  people: z.number().min(0, "Number of people must be non-negative"),
  lightsArea: z.number().min(0, "Lights area must be non-negative"),
  equipmentArea: z.number().min(0, "Equipment area must be non-negative"),
})

const OutsideAirSchema = z.object({
  // Supply duct heat/ply duct leak section
  supplyDuctHeat: z.number().min(0, "Supply duct heat must be non-negative"),
  plyDuctLeak: z.number().min(0, "Ply duct leak must be non-negative"),
  
  // Heat gain from fan HP section
  heatGainFromFanHP: z.number().min(0, "Heat gain from fan HP must be non-negative"),
  safetyFactor: z.number().min(0, "Safety factor must be non-negative"),
  
  // Outside air section
  cfm: z.number().min(0, "CFM must be non-negative"),
  db: z.number(),
  bf: z.number(),
  
  // Calculated factors
  factorCfm: z.number(),
  factorDb: z.number(),
  factorBf: z.number(),
  
  // Effective Room Sensible Heat
  ersh: z.number(),
})

const NotesSchema = z.object({
  occupancy: z.number().min(0, "Occupancy must be non-negative"),
  lighting: z.number().min(0, "Lighting must be non-negative"),
  equipment: z.number().min(0, "Equipment must be non-negative"),
  roomLength: z.number().min(0, "Room length must be non-negative"),
  roomWidth: z.number().min(0, "Room width must be non-negative"),
  roomHeight: z.number().min(0, "Room height must be non-negative"),
  freshAir: z.number().min(0, "Fresh air must be non-negative"),
  infiltration: z.number().min(0, "Infiltration must be non-negative"),
  peopleSensibleHeat: z.number().min(0, "People sensible heat must be non-negative"),
  peopleLatentHeat: z.number().min(0, "People latent heat must be non-negative"),
})

const HeatLoadCalculationSchema = z.object({
  jobName: z.string().min(1, "Job name is required"),
  spaceRoom: z.string().min(1, "Space/room is required"),
  date: z.string().min(1, "Date is required"),
  season: z.enum(["SUMMER", "WINTER", "MONSOON", "SPRING", "AUTUMN"]),
  estimatedBy: z.string().min(1, "Estimated by is required"),
  revision: z.string().min(1, "Revision is required"),
  
  // Solar Gain (Glass)
  solarGainGlass: z.array(GlassSurfaceSchema),
  
  // Solar & Transmission Gain (Walls & Roof)
  solarTransGainWallsRoof: z.array(WallRoofSurfaceSchema),
  
  // Transmission Gain (Except Walls & Roof)
  transGainExceptWallsRoof: z.array(GlassSurfaceSchema),
  
  // Internal Heat Gain
  internalHeatGain: InternalHeatGainSchema,
  
  // Outside Air
  outsideAir: OutsideAirSchema,
  
  // Notes/Remarks
  notes: NotesSchema,
})

type HeatLoadCalculationInput = z.infer<typeof HeatLoadCalculationSchema>

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate input
    const validatedInput = HeatLoadCalculationSchema.parse(body)
    
    // Perform calculations
    const result = calculateHeatLoad(validatedInput)
    
    return NextResponse.json({
      success: true,
      data: result,
      message: "Heat load calculation completed successfully"
    })
    
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({
        success: false,
        error: "Validation error",
        details: error.errors
      }, { status: 400 })
    }
    
    console.error("Heat load calculation error:", error)
    return NextResponse.json({
      success: false,
      error: "Internal server error"
    }, { status: 500 })
  }
}

function calculateHeatLoad(input: HeatLoadCalculationInput): CalculationResult {
  // Calculate Solar Gain (Glass) - Using Sun Gain formula: Area × Sun Gain × Factor
  const solarGainGlass = {
    surfaces: input.solarGainGlass.map(surface => ({
      ...surface,
      heat: surface.area * surface.uValueShgf * surface.factor
    })),
    total: 0
  }
  solarGainGlass.total = solarGainGlass.surfaces.reduce((sum, surface) => sum + surface.heat, 0)
  
  // Calculate Solar & Transmission Gain (Walls & Roof) - Using U-Value formula: Area × U-Value × DT/TD × Factor
  const solarTransGainWallsRoof = {
    surfaces: input.solarTransGainWallsRoof.map(surface => ({
      ...surface,
      heat: surface.area * surface.uValueShgf * surface.dtTd * surface.factor
    })),
    total: 0
  }
  solarTransGainWallsRoof.total = solarTransGainWallsRoof.surfaces.reduce((sum, surface) => sum + surface.heat, 0)
  
  // Calculate Transmission Gain (Except Walls & Roof) - Using U-Value formula: Area × U-Value × DT/TD × Factor
  const transGainExceptWallsRoof = {
    surfaces: input.transGainExceptWallsRoof.map(surface => ({
      ...surface,
      heat: surface.area * surface.uValueShgf * surface.dtTd * surface.factor
    })),
    total: 0
  }
  transGainExceptWallsRoof.total = transGainExceptWallsRoof.surfaces.reduce((sum, surface) => sum + surface.heat, 0)

  // Calculate Internal Heat Gain
  const internalHeatGain = {
    people: input.internalHeatGain.people * input.notes.peopleSensibleHeat,
    lights: input.internalHeatGain.lightsArea * input.notes.lighting * 3.41, // 3.41 BTU/hr per Watt
    equipment: input.internalHeatGain.equipmentArea * input.notes.equipment * 3.41,
    total: 0
  }
  internalHeatGain.total = internalHeatGain.people + internalHeatGain.lights + internalHeatGain.equipment
  
  // Calculate Room Sensible Heat (RSH)
  const roomSensibleHeat = solarGainGlass.total + solarTransGainWallsRoof.total + 
                           transGainExceptWallsRoof.total + internalHeatGain.total
  
  // Calculate Outside Air (Sensible) - Using the new formula from Excel
  const outsideAirSensible = input.outsideAir.cfm * input.outsideAir.db * 1.08 // 1.08 factor for sensible heat
  
  // Calculate Supply Duct Heat using the new Excel formula: RSH × supplyDuctHeat% ÷ 100
  const supplyDuctHeat = (roomSensibleHeat * input.outsideAir.supplyDuctHeat) / 100
  
  // Calculate Duct Leakage using plyDuctLeak value: (plyDuctLeak × RSH ÷ 100)
  const ductLeakage = (input.outsideAir.plyDuctLeak * roomSensibleHeat) / 100
  
  // Calculate Outside Air Result using the new Excel formula: CFM × °F × BF × CFM Factor
  const outsideAirResult = input.outsideAir.cfm * input.outsideAir.db * input.outsideAir.bf * input.outsideAir.factorCfm
  
  // Calculate Effective Room Sensible Heat (ERSH) using the new Excel formula
  // ERSH = RSH + Supply Duct Heat + (Ply Duct Leak × RSH ÷ 100) + Outside Air Result
  const effectiveRoomSensibleHeat = roomSensibleHeat + supplyDuctHeat + ductLeakage + outsideAirResult
  
  // Calculate Latent Heat
  const latentHeat = {
    people: input.internalHeatGain.people * input.notes.peopleLatentHeat,
    freshAir: input.outsideAir.cfm * input.notes.freshAir * 0.68, // 0.68 factor for latent heat
    total: 0
  }
  latentHeat.total = latentHeat.people + latentHeat.freshAir
  
  // Calculate Outside Air (Latent) - Using the new formula from Excel
  const outsideAirLatent = input.outsideAir.cfm * input.outsideAir.bf * 0.68 // 0.68 factor for latent heat
  
  // Calculate Supply Duct Leakage Latent Heat (12.5% safety factor)
  const supplyDuctLeakageLatent = (latentHeat.total + outsideAirLatent) * 0.125
  
  // Calculate Effective Room Latent Heat
  const effectiveRoomLatentHeat = latentHeat.total + outsideAirLatent + supplyDuctLeakageLatent
  
  // Calculate Effective Room Total Heat
  const effectiveRoomTotalHeat = effectiveRoomSensibleHeat + effectiveRoomLatentHeat
  
  // Calculate Outside Air (Total Heat) - Using the new formula from Excel
  const outsideAirTotalHeat = input.outsideAir.cfm * input.outsideAir.db * input.outsideAir.bf * 1.76 // 1.76 factor for total heat
  
  // Calculate Heat Sub Total
  const heatSubTotal = effectiveRoomTotalHeat + outsideAirTotalHeat
  
  // Calculate Grand Total Heat
  const grandTotalHeat = heatSubTotal
  
  // Calculate Tons of Refrigeration (1 TR = 12000 BTU/hr)
  const tonsOfRefrigeration = grandTotalHeat / 12000
  
  // Calculate Check Figures
  const cfmL = (input.outsideAir.cfm * input.notes.infiltration) / 60 // Convert to per second
  const sl = tonsOfRefrigeration
  const nl = tonsOfRefrigeration * 1.05 // 5% safety factor
  
  return {
    solarGainGlass,
    solarTransGainWallsRoof,
    transGainExceptWallsRoof,
    internalHeatGain,
    roomSensibleHeat,
    outsideAirSensible,
    supplyDuctHeat,
    ductLeakage,
    outsideAirResult,
    effectiveRoomSensibleHeat,
    latentHeat,
    outsideAirLatent,
    supplyDuctLeakageLatent,
    effectiveRoomLatentHeat,
    effectiveRoomTotalHeat,
    outsideAirTotalHeat,
    heatSubTotal,
    grandTotalHeat,
    tonsOfRefrigeration,
    checkFigures: {
      cfmL,
      sl,
      nl
    }
  }
}
