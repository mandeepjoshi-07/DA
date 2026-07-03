export interface SurfaceInput {
  fbm: string
  area: number
  uValueShgf: number
  dtTd: number
  factor: number
}

export interface InternalHeatGainInput {
  people: number
  lightsArea: number
  equipmentArea: number
}

export interface OutsideAirInput {
  // Supply duct heat/ply duct leak section
  supplyDuctHeat: number
  plyDuctLeak: number

  // Return duct heat gain & leak loss
  ductHeatGainLeakLoss: number

  // Heat gain from fan HP section
  heatGainFromFanHP: number
  safetyFactor: number
  
  // Outside air section
  cfm: number
  db: number
  bf: number
  
  // Calculated factors
  factorCfm: number
  factorDb: number
  factorBf: number
  
  // Effective Room Sensible Heat
  ersh: number
  
  // Condition table values (user editable)
  outsideTemp?: number
  outsideWetBulb?: number
  outsideRH?: number
  outsideDewPoint?: number
  outsideGrains?: number
  roomTemp?: number
  roomWetBulb?: number
  roomRH?: number
  roomDewPoint?: number
  roomGrains?: number
}

export interface NotesInput {
  occupancy: number
  lighting: number
  equipment: number
  roomLength: number
  roomWidth: number
  roomHeight: number
  freshAir: number
  infiltration: number
  peopleSensibleHeat: number
  peopleLatentHeat: number
}

export interface HeatLoadCalculationInput {
  jobName: string
  spaceRoom: string
  date: string
  season: "SUMMER" | "WINTER" | "MONSOON" | "SPRING" | "AUTUMN"
  estimatedBy: string
  revision: string
  
  // Solar Gain (Glass)
  solarGainGlass: SurfaceInput[]
  
  // Solar & Transmission Gain (Walls & Roof)
  solarTransGainWallsRoof: SurfaceInput[]
  
  // Transmission Gain (Except Walls & Roof)
  transGainExceptWallsRoof: SurfaceInput[]
  
  // Internal Heat Gain
  internalHeatGain: InternalHeatGainInput
  
  // Outside Air
  outsideAir: OutsideAirInput
  
  // Notes/Remarks
  notes: NotesInput
}

export interface CalculationResult {
  solarGainGlass: {
    surfaces: Array<SurfaceInput & { heat: number }>
    total: number
  }
  solarTransGainWallsRoof: {
    surfaces: Array<SurfaceInput & { heat: number }>
    total: number
  }
  transGainExceptWallsRoof: {
    surfaces: Array<SurfaceInput & { heat: number }>
    total: number
  }
  internalHeatGain: {
    people: number
    lights: number
    equipment: number
    total: number
  }
  roomSensibleHeat: number
  outsideAirSensible: number
  supplyDuctHeat: number
  ductLeakage: number
  outsideAirResult: number
  effectiveRoomSensibleHeat: number
  latentHeat: {
    people: number
    freshAir: number
    total: number
  }
  outsideAirLatent: number
  supplyDuctLeakageLatent: number
  effectiveRoomLatentHeat: number
  effectiveRoomTotalHeat: number
  outsideAirTotalHeat: number
  heatSubTotal: number
  grandTotalHeat: number
  tonsOfRefrigeration: number
  checkFigures: {
    cfmL: number
    sl: number
    nl: number
  }
}

export interface HeatLoadCalculationResponse {
  success: boolean
  data?: CalculationResult
  message?: string
  error?: string
  details?: any
}

export interface SeasonDefaults {
  dtTd: number
  db: number
  bf: number
  uValueShgf: number
}

export const SEASON_DEFAULTS = {
  SUMMER: {
    dtTd: 48,        // Temperature difference: 122°F - 74°F = 48°F
    db: 122,         // Outside dry bulb temperature
    bf: 0.15,        // Bypass Factor
    uValueShgf: 0.56, // Factor used in calculations
  },
  WINTER: {
    dtTd: -29,       // Difference: 45°F - 74°F = -29°F
    db: 45,          // Outside dry bulb temperature
    bf: 0.15,        // Bypass Factor
    uValueShgf: 0.56, // Factor from Solar Gain Glass
  },
  MONSOON: {
    dtTd: 21,        // Difference: 95°F - 74°F = 21°F
    db: 95,          // Outside dry bulb temperature
    bf: 0.15,        // Bypass Factor
    uValueShgf: 0.56, // Factor from Solar Gain Glass
  },
  SPRING: {
    dtTd: 12,
    db: 10,
    bf: 0.15,
    uValueShgf: 0.45,
  },
  AUTUMN: {
    dtTd: 8,
    db: 6,
    bf: 0.15,
    uValueShgf: 0.42,
  },
} as const

export type SeasonType = keyof typeof SEASON_DEFAULTS

// Season-specific glass surfaces
export const SUMMER_GLASS_SURFACES: SurfaceInput[] = [
  { fbm: "N - Glass", area: 5, uValueShgf: 14, dtTd: 0, factor: 0.56 },
  { fbm: "NE - Glass", area: 5, uValueShgf: 12, dtTd: 0, factor: 0.56 },
  { fbm: "E - Glass", area: 5, uValueShgf: 12, dtTd: 0, factor: 0.56 },
  { fbm: "SE - Glass", area: 5, uValueShgf: 12, dtTd: 0, factor: 0.56 },
  { fbm: "S - Glass", area: 5, uValueShgf: 12, dtTd: 0, factor: 0.56 },
  { fbm: "SW - Glass", area: 5, uValueShgf: 100, dtTd: 0, factor: 0.56 },
  { fbm: "W - Glass", area: 5, uValueShgf: 164, dtTd: 0, factor: 0.56 },
  { fbm: "NW - Glass", area: 5, uValueShgf: 130, dtTd: 0, factor: 0.56 },
  { fbm: "Sky light", area: 0, uValueShgf: 0, dtTd: 0, factor: 0.56 },
]

export const MONSOON_GLASS_SURFACES: SurfaceInput[] = [
  { fbm: "N - Glass", area: 5, uValueShgf: 11, dtTd: 0, factor: 0.56 },
  { fbm: "NE - Glass", area: 5, uValueShgf: 11, dtTd: 0, factor: 0.56 },
  { fbm: "E - Glass", area: 5, uValueShgf: 11, dtTd: 0, factor: 0.56 },
  { fbm: "SE - Glass", area: 5, uValueShgf: 11, dtTd: 0, factor: 0.56 },
  { fbm: "S - Glass", area: 5, uValueShgf: 13, dtTd: 0, factor: 0.56 },
  { fbm: "SW - Glass", area: 5, uValueShgf: 127, dtTd: 0, factor: 0.56 },
  { fbm: "W - Glass", area: 5, uValueShgf: 165, dtTd: 0, factor: 0.56 },
  { fbm: "NW - Glass", area: 5, uValueShgf: 100, dtTd: 0, factor: 0.56 },
  { fbm: "Sky light", area: 0, uValueShgf: 0, dtTd: 0, factor: 0.56 },
]

export const WINTER_GLASS_SURFACES: SurfaceInput[] = [
  { fbm: "N - Glass", area: 0, uValueShgf: 4, dtTd: 0, factor: 0.56 },
  { fbm: "NE - Glass", area: 0, uValueShgf: 4, dtTd: 0, factor: 0.56 },
  { fbm: "E - Glass", area: 0, uValueShgf: 4, dtTd: 0, factor: 0.56 },
  { fbm: "SE - Glass", area: 0, uValueShgf: 4, dtTd: 0, factor: 0.56 },
  { fbm: "S - Glass", area: 0, uValueShgf: 64, dtTd: 0, factor: 0.56 },
  { fbm: "SW - Glass", area: 0, uValueShgf: 114, dtTd: 0, factor: 0.56 },
  { fbm: "W - Glass", area: 0, uValueShgf: 92, dtTd: 0, factor: 0.56 },
  { fbm: "NW - Glass", area: 0, uValueShgf: 10, dtTd: 0, factor: 0.56 },
  { fbm: "Sky light", area: 0, uValueShgf: 0, dtTd: 0, factor: 0.56 },
]

export const DEFAULT_GLASS_SURFACES: SurfaceInput[] = MONSOON_GLASS_SURFACES

// Season-specific wall and roof surfaces
export const SUMMER_WALL_ROOF_SURFACES: SurfaceInput[] = [
  { fbm: "N - Wall", area: 0, uValueShgf: 0.36, dtTd: 34, factor: 1 },
  { fbm: "NE - Wall", area: 0, uValueShgf: 0.36, dtTd: 40, factor: 1 },
  { fbm: "E - Wall", area: 0, uValueShgf: 0.36, dtTd: 48, factor: 1 },
  { fbm: "SE - Wall", area: 0, uValueShgf: 0.36, dtTd: 48, factor: 1 },
  { fbm: "S - Wall", area: 145, uValueShgf: 0.36, dtTd: 46, factor: 1 },
  { fbm: "SW - Wall", area: 67, uValueShgf: 0.36, dtTd: 44, factor: 1 },
  { fbm: "W - Wall", area: 0, uValueShgf: 0.36, dtTd: 42, factor: 1 },
  { fbm: "NW - Wall", area: 0, uValueShgf: 0.36, dtTd: 36, factor: 1 },
  { fbm: "Roof Sun", area: 0, uValueShgf: 0.55, dtTd: 65, factor: 1 },
  { fbm: "Roof Shaded", area: 0, uValueShgf: 0.36, dtTd: 31, factor: 1 },
]

export const MONSOON_WALL_ROOF_SURFACES: SurfaceInput[] = [
  { fbm: "N - Wall", area: 0, uValueShgf: 0.36, dtTd: 17, factor: 1 },
  { fbm: "NE - Wall", area: 0, uValueShgf: 0.36, dtTd: 23, factor: 1 },
  { fbm: "E - Wall", area: 0, uValueShgf: 0.36, dtTd: 31, factor: 1 },
  { fbm: "SE - Wall", area: 0, uValueShgf: 0.36, dtTd: 31, factor: 1 },
  { fbm: "S - Wall", area: 145, uValueShgf: 0.36, dtTd: 29, factor: 1 },
  { fbm: "SW - Wall", area: 67, uValueShgf: 0.36, dtTd: 27, factor: 1 },
  { fbm: "W - Wall", area: 0, uValueShgf: 0.36, dtTd: 25, factor: 1 },
  { fbm: "NW - Wall", area: 0, uValueShgf: 0.36, dtTd: 19, factor: 1 },
  { fbm: "Roof Sun", area: 0, uValueShgf: 0.55, dtTd: 48, factor: 1 },
  { fbm: "Roof Shaded", area: 0, uValueShgf: 0.36, dtTd: 10, factor: 1 },
]

export const WINTER_WALL_ROOF_SURFACES: SurfaceInput[] = [
  { fbm: "N - Wall", area: 0, uValueShgf: 0.36, dtTd: -39, factor: 1 },
  { fbm: "NE - Wall", area: 0, uValueShgf: 0.36, dtTd: -33, factor: 1 },
  { fbm: "E - Wall", area: 0, uValueShgf: 0.36, dtTd: -25, factor: 1 },
  { fbm: "SE - Wall", area: 0, uValueShgf: 0.36, dtTd: -25, factor: 1 },
  { fbm: "S - Wall", area: 145, uValueShgf: 0.36, dtTd: -27, factor: 1 },
  { fbm: "SW - Wall", area: 67, uValueShgf: 0.36, dtTd: -29, factor: 1 },
  { fbm: "W - Wall", area: 0, uValueShgf: 0.36, dtTd: -31, factor: 1 },
  { fbm: "NW - Wall", area: 0, uValueShgf: 0.36, dtTd: -37, factor: 1 },
  { fbm: "Roof Sun", area: 0, uValueShgf: 0.55, dtTd: -8, factor: 1 },
  { fbm: "Roof Shaded", area: 0, uValueShgf: 0.20, dtTd: -29, factor: 1 },
]

export const DEFAULT_WALL_ROOF_SURFACES: SurfaceInput[] = MONSOON_WALL_ROOF_SURFACES

// Season-specific transmission surfaces
export const SUMMER_TRANS_SURFACES: SurfaceInput[] = [
  { fbm: "All Glass", area: 40, uValueShgf: 1.13, dtTd: 48, factor: 1 },
  { fbm: "Partition", area: 452, uValueShgf: 0.32, dtTd: 43, factor: 1 },
  { fbm: "Ceiling", area: 271.15, uValueShgf: 0.32, dtTd: 43, factor: 1 },
  { fbm: "Floor", area: 271.15, uValueShgf: 0.38, dtTd: 43, factor: 1 },
]

export const MONSOON_TRANS_SURFACES: SurfaceInput[] = [
  { fbm: "All Glass", area: 40, uValueShgf: 1.13, dtTd: 21, factor: 1 },
  { fbm: "Partition", area: 452, uValueShgf: 0.32, dtTd: 16, factor: 1 },
  { fbm: "Ceiling", area: 271.15, uValueShgf: 0.32, dtTd: 16, factor: 1 },
  { fbm: "Floor", area: 271.15, uValueShgf: 0.38, dtTd: 16, factor: 1 },
]

export const WINTER_TRANS_SURFACES: SurfaceInput[] = [
  { fbm: "All Glass", area: 40, uValueShgf: 1.13, dtTd: -29, factor: 1 },
  { fbm: "Partition", area: 452, uValueShgf: 0.32, dtTd: -34, factor: 1 },
  { fbm: "Ceiling", area: 271.15, uValueShgf: 0.38, dtTd: -34, factor: 1 },
  { fbm: "Floor", area: 271.15, uValueShgf: 0.38, dtTd: -34, factor: 1 },
]

export const DEFAULT_TRANS_SURFACES: SurfaceInput[] = MONSOON_TRANS_SURFACES

export const DEFAULT_INTERNAL_HEAT_GAIN: InternalHeatGainInput = {
  people: 2,
  lightsArea: 271.15,               // 271.15 sq ft from your sheet
  equipmentArea: 0,                  // 0 KW from your sheet
}

// Season-specific outside air values
export const SUMMER_OUTSIDE_AIR: OutsideAirInput = {
  supplyDuctHeat: 3,                // 3 from Excel sheet
  plyDuctLeak: 8.5,                 // 8.5 from Excel sheet
  ductHeatGainLeakLoss: 3.0,        // Return duct heat gain & leak loss
  heatGainFromFanHP: 688,           // 688 from Excel sheet
  safetyFactor: 1.25,               // 1.25 from Excel sheet
  cfm: 45,                          // 45 CFM from SUMMER sheet
  db: 122,                          // 122°F from SUMMER sheet
  bf: 0.15,                         // 0.15 BF from Excel sheet
  factorCfm: 1.08,                  // 1.08 from Excel sheet
  factorDb: 351,                    // 351 from Excel sheet
  factorBf: 0,                      // Blank in Excel sheet
  ersh: 25025,                     // 25025 from Excel sheet
}

export const MONSOON_OUTSIDE_AIR: OutsideAirInput = {
  supplyDuctHeat: 3,                // 3 from Excel sheet
  plyDuctLeak: 8.5,                // 8.5 from Excel sheet
  ductHeatGainLeakLoss: 3.0,        // Return duct heat gain & leak loss
  heatGainFromFanHP: 688,          // 688 from Excel sheet
  safetyFactor: 1.25,              // 1.25 from Excel sheet
  cfm: 45,                         // 45 CFM from MONSOON sheet
  db: 95,                          // 95°F from MONSOON sheet
  bf: 0.15,                        // 0.15 BF from Excel sheet
  factorCfm: 1.08,                 // 1.08 from Excel sheet
  factorDb: 351,                   // 351 from Excel sheet
  factorBf: 0,                     // Blank in Excel sheet
  ersh: 25025,                    // 25025 from Excel sheet
}

export const WINTER_OUTSIDE_AIR: OutsideAirInput = {
  supplyDuctHeat: 3,                // 3 from Excel sheet
  plyDuctLeak: 8.5,                // 8.5 from Excel sheet
  ductHeatGainLeakLoss: 3.0,        // Return duct heat gain & leak loss
  heatGainFromFanHP: 688,          // 688 from Excel sheet
  safetyFactor: 1.25,              // 1.25 from Excel sheet
  cfm: 45,                         // 45 CFM from WINTER sheet
  db: 45,                          // 45°F from WINTER sheet
  bf: 0.15,                        // 0.15 BF from Excel sheet
  factorCfm: 1.08,                 // 1.08 from Excel sheet
  factorDb: 351,                   // 351 from Excel sheet
  factorBf: 0,                     // Blank in Excel sheet
  ersh: 25025,                    // 25025 from Excel sheet
}

export const DEFAULT_OUTSIDE_AIR: OutsideAirInput = MONSOON_OUTSIDE_AIR

export const DEFAULT_NOTES: NotesInput = {
  occupancy: 2,
  lighting: 1.25,                   // 1.25 W/Sq ft from your calculation sheet
  equipment: 0.0,                   // 0.0 KW from your sheet
  roomLength: 20.0,
  roomWidth: 15.0,
  roomHeight: 10.0,                 // 10.0 FT from your sheet
  freshAir: 7.5,                    // 7.5 CFM per person from your sheet
  infiltration: 1.0,                // 1.0 Air changes per hour from your sheet
  peopleSensibleHeat: 245,          // 245 from your sheet
  peopleLatentHeat: 205,            // 205 from your sheet
}

// Function to get season-specific defaults
export function getSeasonDefaults(season: SeasonType) {
  return {
    glassSurfaces: season === 'SUMMER' ? SUMMER_GLASS_SURFACES : 
                   season === 'WINTER' ? WINTER_GLASS_SURFACES : 
                   MONSOON_GLASS_SURFACES,
    wallRoofSurfaces: season === 'SUMMER' ? SUMMER_WALL_ROOF_SURFACES : 
                      season === 'WINTER' ? WINTER_WALL_ROOF_SURFACES : 
                      MONSOON_WALL_ROOF_SURFACES,
    transSurfaces: season === 'SUMMER' ? SUMMER_TRANS_SURFACES : 
                   season === 'WINTER' ? WINTER_TRANS_SURFACES : 
                   MONSOON_TRANS_SURFACES,
    outsideAir: season === 'SUMMER' ? SUMMER_OUTSIDE_AIR : 
                season === 'WINTER' ? WINTER_OUTSIDE_AIR : 
                MONSOON_OUTSIDE_AIR,
    seasonDefaults: SEASON_DEFAULTS[season]
  }
}
