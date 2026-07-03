import { z } from "zod"

// Helper function for decimal validation (default max 1000)
const decimalValidation = (fieldName: string) =>
  z
    .number()
    .min(0, `${fieldName} must be greater than or equal to 0`)
    .max(1000, `${fieldName} must not be greater than 1000`)
    .transform((value) => (isNaN(value) ? undefined : value))
    .refine(
      (value) => value === undefined || /^\d+(\.\d{1,2})?$/.test(value.toString()),
      `${fieldName} allows only up to 2 decimal places`
    )

// Helper function for decimal validation with a custom max limit
const decimalValidationWithMax = (fieldName: string, max: number) =>
  z
    .number()
    .min(0, `${fieldName} must be greater than or equal to 0`)
    .max(max, `${fieldName} must not be greater than ${max}`)
    .transform((value) => (isNaN(value) ? undefined : value))
    .refine(
      (value) => value === undefined || /^\d+(\.\d{1,2})?$/.test(value.toString()),
      `${fieldName} allows only up to 2 decimal places`
    )

// Helper function for integer validation
const integerValidation = (fieldName: string) =>
  z.number()
    .int(`${fieldName} must be an integer`)
    .min(0, `${fieldName} must be greater than or equal to 0`)
    .max(1000, `${fieldName} must not be greater than 1000`)
    .transform((value, originalValue) => {
      const parsedValue = parseInt(originalValue.toString())
      return isNaN(parsedValue) ? null : parsedValue
    })

// Base validation schemas for HVAC input parameters
export const hvacInputSchema = z.object({
  // Project and space details
  projectName: z.string().min(1, "Project name is required").optional(),
  spaceName: z.string().min(1, "Space name is required"),
  sizeSqrft: decimalValidation("Size in square feet"),
  // Allow very large volumes up to 1 crore (10,000,000 cu ft)
  sizeCuft: decimalValidationWithMax("Size in cubic feet", 10_000_000).nullable().optional(),
  height: decimalValidation("Height"),
  rev: z.string().nullable().optional(),
  date: z.string().nullable().optional(),

  // Glass areas (square feet) - All required with decimal validation
  nGlass: decimalValidation("N Glass area"),
  neGlass: decimalValidation("NE Glass area"),
  eGlass: decimalValidation("E Glass area"),
  seGlass: decimalValidation("SE Glass area"),
  sGlass: decimalValidation("S Glass area"),
  swGlass: decimalValidation("SW Glass area"),
  wGlass: decimalValidation("W Glass area"),
  nwGlass: decimalValidation("NW Glass area"),
  skyLight: decimalValidation("Sky Light area"),

  // Transmission gain wall glass areas (square feet) - All required with decimal validation
  nTransGainWallGlass: decimalValidation("N Trans Gain Wall Glass"),
  neTransGainWallGlass: decimalValidation("NE Trans Gain Wall Glass"),
  eTransGainWallGlass: decimalValidation("E Trans Gain Wall Glass"),
  seTransGainWallGlass: decimalValidation("SE Trans Gain Wall Glass"),
  sTransGainWallGlass: decimalValidation("S Trans Gain Wall Glass"),
  swTransGainWallGlass: decimalValidation("SW Trans Gain Wall Glass"),
  wTransGainWallGlass: decimalValidation("W Trans Gain Wall Glass"),
  nwTransGainWallGlass: decimalValidation("NW Trans Gain Wall Glass"),

  // Roof areas (square feet) - All required with decimal validation
  roofSun: decimalValidation("Roof Sun area"),
  roofShaded: decimalValidation("Roof Shaded area"),

  // Partition area (square feet) - Required with decimal validation
  partition: decimalValidation("Partition area"),

  // Occupancy and equipment - All required with decimal validation
  occupancy: decimalValidation("Occupancy"),
  lighting: decimalValidation("Lighting"),
  eqLoad: decimalValidation("Equipment Load"),

  // Ventilation - All required with decimal validation
  freshAir: decimalValidation("Fresh Air"),
  AirChange: decimalValidation("Air Change"),

  // Summer conditions - All required with decimal validation
  outside: decimalValidation("Outside temperature"),
  outsideWb: decimalValidation("Outside wet bulb temperature"),
  outsideRh: decimalValidation("Outside relative humidity"),
  outsideDp: decimalValidation("Outside dew point"),
  outsideGr: decimalValidation("Outside grain moisture"),

  room: decimalValidation("Room temperature"),
  roomWb: decimalValidation("Room wet bulb temperature"),
  roomRh: decimalValidation("Room relative humidity"),
  roomDp: decimalValidation("Room dew point"),
  roomGr: decimalValidation("Room grain moisture"),

  // Winter conditions - All required with decimal validation
  outsideWinterDb: decimalValidation("Winter outside dry bulb"),
  outsideWinterWb: decimalValidation("Winter outside wet bulb"),
  outsideWinterRh: decimalValidation("Winter outside relative humidity"),
  outsideWinterDp: decimalValidation("Winter outside dew point"),
  outsideWinterGr: decimalValidation("Winter outside grain moisture"),

  roomWinterDb: decimalValidation("Winter room dry bulb"),
  roomWinterWb: decimalValidation("Winter room wet bulb"),
  roomWinterRh: decimalValidation("Winter room relative humidity"),
  roomWinterDp: decimalValidation("Winter room dew point"),
  roomWinterGr: decimalValidation("Winter room grain moisture"),

  // Monsoon conditions - All required with decimal validation
  outsideMonsoonDb: decimalValidation("Monsoon outside dry bulb"),
  outsideMonsoonWb: decimalValidation("Monsoon outside wet bulb"),
  outsideMonsoonRh: decimalValidation("Monsoon outside relative humidity"),
  outsideMonsoonDp: decimalValidation("Monsoon outside dew point"),
  outsideMonsoonGr: decimalValidation("Monsoon outside grain moisture"),

  roomMonsoonDb: decimalValidation("Monsoon room dry bulb"),
  roomMonsoonWb: decimalValidation("Monsoon room wet bulb"),
  roomMonsoonRh: decimalValidation("Monsoon room relative humidity"),
  roomMonsoonDp: decimalValidation("Monsoon room dew point"),
  roomMonsoonGr: decimalValidation("Monsoon room grain moisture"),

  // Internal Heat - All required with decimal validation
  sensibleHeat: decimalValidation("Sensible Heat"),
  latentHeat: decimalValidation("Latent Heat"),

  // ADP (Apparatus Dew Point) - All required with decimal validation
  selected: decimalValidation("Selected ADP"),
  indicated: decimalValidation("Indicated ADP"),
})

// Solar gain results schema
export const solarGainResultSchema = z.object({
  solarGainNglassHeatResult: z.number(),
  solarGainNEglassHeatResult: z.number(),
  solarGainEglassHeatResult: z.number(),
  solarGainSEglassHeatResult: z.number(),
  solarGainSglassHeatResult: z.number(),
  solarGainSWglassHeatResult: z.number(),
  solarGainWglassHeatResult: z.number(),
  solarGainNWlassHeatResult: z.number(),
  solarGainSkyLight: z.number(),
})

// Solar transmission gain wall results schema
export const solarTransGainWallResultSchema = z.object({
  solarTransGainWallNglassHeatResult: z.number(),
  solarTransGainWallNEglassHeatResult: z.number(),
  solarTransGainWallEglassHeatResult: z.number(),
  solarTransGainWallSEglassHeatResult: z.number(),
  solarTransGainWallSglassHeatResult: z.number(),
  solarTransGainWallSWglassHeatResult: z.number(),
  solarTransGainWallWglassHeatResult: z.number(),
  solarTransGainWallNWlassHeatResult: z.number(),
  solarTransGainWallRoofSunResult: z.number(),
  solarTransGainWallRoofShadedResult: z.number(),
})

// Summer calculation output schema
export const summerCalculationOutputSchema = z.object({
  // Solar gain results
  solarGainResult: solarGainResultSchema,
  sumOfSolarGainResults: z.number(),
  
  // Solar transmission gain wall results
  solarTransGainWallresult: solarTransGainWallResultSchema,
  sumOfSolarTransGainWallResults: z.number(),
  
  // Temperature differences
  conditionDifference: z.number(),
  transGainExceptWallAllGlassTempDiff: z.number(),
  transGainExceptWallPartitionTempDiff: z.number(),
  
  // Heat gain calculations
  totalSolarGain: z.number(),
  transGainExceptWallGlassHeatGainResult: z.number(),
  transGainExceptPartitonHeatGainResult: z.number(),
  transGainExceptCeilingHeatGainResult: z.number(),
  transGainExceptFloorHeatGainResult: z.number(),
  
  // Internal heat gain
  internalHeatGainPeopleBtuResult: z.number(),
  internalHeatGainLightBtuResult: z.number(),
  internalHeatGainEqLoadBtuResult: z.number(),
  lightInternalHeatValue: z.number(),
  internalHeatGainEquLoadBtuValue: z.number(),
  
  // Room sensible heat
  roomSensibleHeatRSH: z.number(),
  supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP: z.number(),
  SafetyFactor: z.number(),
  
  // Outside air calculations
  condtionOutSideRoomDifference: z.number(),
  outSideAirVentilationPerson: z.number(),
  outSideAirVentilationAirChange: z.number(),
  maxResult: z.number(),
  outsideAirHeatGainResult: z.number(),
  ershResult: z.number(),
  
  // Latent heat calculations
  roomLatentHeatRlh: z.number(),
  suppluDuctLeakageFactor: z.number(),
  outSideAirResult: z.number(),
  effectiveRoomLatentHeatErlh: z.number(),
  effectiveRoomTotalHeatErthSummer: z.number(),
  
  // Final calculations
  outSideAirHeatSensibleResult: z.number(),
  outSideAirHeatLatentResult: z.number(),
  outsideLatentHeatSubTotal: z.number(),
  ductHeatGainLeakLossDehumPipe: z.number(),
  grandTotalHeat: z.number(),
  TR: z.number(),
  
  // Performance metrics
  effSensibleHeatFactorEshf: z.number(),
  dehumTempRise: z.number(),
  dehumiDifieldCfm: z.number(),
  cfmLResult: z.number(),
  dehumSlResult: z.number(),
  monsoonTr: z.number(),
  dehCfmResult: z.number(),
  cfmAcph: z.number(),
  reHeat: z.number(),
})

// Winter calculation output schema (similar structure with winter-specific fields)
export const winterCalculationOutputSchema = z.object({
  solarGainResultWinter: z.object({
    solarGainNglassHeatResultWinter: z.number(),
    solarGainNEglassHeatResultWinter: z.number(),
    solarGainEglassHeatResultWinter: z.number(),
    solarGainSEglassHeatResultWinter: z.number(),
    solarGainSglassHeatResultWinter: z.number(),
    solarGainSWglassHeatResultWinter: z.number(),
    solarGainWglassHeatResultWinter: z.number(),
    solarGainNWlassHeatResultWinter: z.number(),
    solarGainSkyLightWinter: z.number(),
  }),
  
  solarTransGainWallresultWinter: z.object({
    solarTransGainWallNglassHeatResultWinter: z.number(),
    solarTransGainWallNEglassHeatResultWinter: z.number(),
    solarTransGainWallEglassHeatResultWinter: z.number(),
    solarTransGainWallSEglassHeatResultWinter: z.number(),
    solarTransGainWallSglassHeatResultWinter: z.number(),
    solarTransGainWallSWglassHeatResultWinter: z.number(),
    solarTransGainWallWglassHeatResultWinter: z.number(),
    solarTransGainWallNWlassHeatResultWinter: z.number(),
    solarTransGainWallRoofSunResultWinter: z.number(),
    solarTransGainWallRoofShadedResultWinter: z.number(),
  }),
  
  conditionDifference: z.number(),
  transGainExceptWallAllGlassTempDiffWinter: z.number(),
  transGainExceptWallPartitionTempDiffWinter: z.number(),
  transGainExceptWallGlassHeatGainResultWinter: z.number(),
  transGainExceptPartitonHeatGainResultWinter: z.number(),
  transGainExceptCeilingHeatGainResultWinter: z.number(),
  transGainExceptFloorHeatGainResultWinter: z.number(),
  
  internalHeatGainPeopleBtuResultWinter: z.number(),
  internalHeatGainLightBtuResultWinter: z.number(),
  internalHeatGainEqLoadBtuResultWinter: z.number(),
  lightInternalHeatValueWinter: z.number(),
  internalHeatGainEquLoadBtuValueWinter: z.number(),
  
  roomSensibleHeatRSHWinter: z.number(),
  SafetyFactorWinter: z.number(),
  outsideAirHeatGainResultWinter: z.number(),
  ershResultWinter: z.number(),
  
  roomLatentHeatRlhWinter: z.number(),
  suppluDuctLeakageFactorWinter: z.number(),
  outSideAirResultWinter: z.number(),
  effectiveRoomLatentHeatErlhWinter: z.number(),
  effectiveRoomTotalHeatErth: z.number(),
  
  outSideAirHeatSensibleResult: z.number(),
  outSideAirHeatLatentResult: z.number(),
  outsideLatentHeatSubTotal: z.number(),
  ductHeatGainLeakLossDehumPipe: z.number(),
  grandTotalHeat: z.number(),
  TR: z.number(),
  
  effSensibleHeatFactorEshf: z.number(),
  dehumTempRise: z.number(),
  dehumiDifieldCfm: z.number(),
  maxResultWinter: z.number(),
  condtionOutSideRoomDifferenceWinter: z.number(),
  outSideAirVentilationPersonWinter: z.number(),
  outSideAirVentilationAirChangeWinter: z.number(),
})

// Monsoon calculation output schema
export const monsoonCalculationOutputSchema = z.object({
  solarGainResultMonsoon: z.object({
    solarGainNglassHeatResultMonsoon: z.number(),
    solarGainNEglassHeatResultMonsoon: z.number(),
    solarGainEglassHeatResultMonsoon: z.number(),
    solarGainSEglassHeatResultMonsoon: z.number(),
    solarGainSglassHeatResultMonsoon: z.number(),
    solarGainSWglassHeatResultMonsoon: z.number(),
    solarGainWglassHeatResultMonsoon: z.number(),
    solarGainNWlassHeatResultMonsoon: z.number(),
    solarGainSkyLightMonsoon: z.number(),
  }),
  
  solarTransGainWallresultMonsoon: z.object({
    solarTransGainWallNglassHeatResultMonsoon: z.number(),
    solarTransGainWallNEglassHeatResultMonsoon: z.number(),
    solarTransGainWallEglassHeatResultMonsoon: z.number(),
    solarTransGainWallSEglassHeatResultMonsoon: z.number(),
    solarTransGainWallSglassHeatResultMonsoon: z.number(),
    solarTransGainWallSWglassHeatResultMonsoon: z.number(),
    solarTransGainWallWglassHeatResultMonsoon: z.number(),
    solarTransGainWallNWlassHeatResultMonsoon: z.number(),
    solarTransGainWallRoofSunResultMonsoon: z.number(),
    solarTransGainWallRoofShadedResultMonsoon: z.number(),
  }),
  
  conditionDifference: z.number(),
  transGainExceptWallAllGlassTempDiffMonsoon: z.number(),
  transGainExceptWallPartitionTempDiffMonsoon: z.number(),
  transGainExceptWallGlassHeatGainResultMonsoon: z.number(),
  transGainExceptPartitonHeatGainResultMonsoon: z.number(),
  transGainExceptCeilingHeatGainResultMonsoon: z.number(),
  transGainExceptFloorHeatGainResultMonsoon: z.number(),
  
  internalHeatGainPeopleBtuResultMonsoon: z.number(),
  internalHeatGainLightBtuResultMonsoon: z.number(),
  internalHeatGainEqLoadBtuResultMonsoon: z.number(),
  lightInternalHeatValueMonsoon: z.number(),
  internalHeatGainEquLoadBtuValueMonsoon: z.number(),
  
  roomSensibleHeatRSHMonsoon: z.number(),
  SafetyFactorMonsoon: z.number(),
  outsideAirHeatGainResultMonsoon: z.number(),
  ershResultMonsoon: z.number(),
  
  roomLatentHeatRlhMonsoon: z.number(),
  suppluDuctLeakageFactorMonsoon: z.number(),
  outSideAirResultMonsoon: z.number(),
  effectiveRoomLatentHeatErlhMonsoon: z.number(),
  effectiveRoomTotalHeatErthMonsoon: z.number(),
  
  outSideAirHeatSensibleResult: z.number(),
  outSideAirHeatLatentResult: z.number(),
  outsideLatentHeatSubTotal: z.number(),
  ductHeatGainLeakLossDehumPipe: z.number(),
  grandTotalHeat: z.number(),
  TRmonsoon: z.number(),
  reHeatMonsoon: z.number(),
  
  effSensibleHeatFactorEshf: z.number(),
  dehumiDifieldCfmMonsoon: z.number(),
  btuHsqftMonsoon: z.number(),
  dehCfmResultMonsoon: z.number(),
  cfmAcphMonsoon: z.number(),
  cfmTrMonsoon: z.number(),
  maxResultMonsoon: z.number(),
  condtionOutSideRoomDifferenceMonsoon: z.number(),
})

// Complete HVAC calculation output schema
export const hvacCalculationOutputSchema = z.object({
  // Summer calculations (main calculation)
  ...summerCalculationOutputSchema.shape,
  
  // Winter calculations
  winterCal: winterCalculationOutputSchema,
  
  // Monsoon calculations  
  monsoonCal: monsoonCalculationOutputSchema,
})

// Create HVAC calculation request schema
export const createHvacCalculationSchema = z.object({
  id: z.string().optional(),
  projectId: z.string().min(1, "Project ID is required"),
  ...hvacInputSchema.shape,
})

// Update HVAC calculation request schema
export const updateHvacCalculationSchema = createHvacCalculationSchema.partial().extend({
  id: z.string().min(1, "ID is required"),
})

// Get HVAC calculations query schema
export const getHvacCalculationsQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(10),
  search: z.string().optional(),
  projectId: z.string().optional(),
})

// HVAC calculation response schema
export const hvacCalculationResponseSchema = z.object({
  id: z.string(),
  spaceName: z.string(),
  projectId: z.string(),
  projectName: z.string().optional(),
  userId: z.string(),
  sizeSqrft: z.number(),
  sizeCuft: z.number(),
  rev: z.string().optional(),
  spaceInput: hvacInputSchema,
  spaceOutput: hvacCalculationOutputSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
})

// API response schemas
export const hvacCalculationApiResponseSchema = z.object({
  success: z.boolean(),
  data: hvacCalculationResponseSchema.optional(),
  message: z.string().optional(),
  error: z.string().optional(),
})

export const hvacCalculationListApiResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({
    calculations: z.array(hvacCalculationResponseSchema),
    pagination: z.object({
      page: z.number(),
      limit: z.number(),
      totalCount: z.number(),
      totalPages: z.number(),
      hasNext: z.boolean(),
      hasPrev: z.boolean(),
    }),
  }).optional(),
  message: z.string().optional(),
  error: z.string().optional(),
})

// Export types
export type HvacInput = z.infer<typeof hvacInputSchema>
export type HvacCalculationOutput = z.infer<typeof hvacCalculationOutputSchema>
export type CreateHvacCalculationRequest = z.infer<typeof createHvacCalculationSchema>
export type UpdateHvacCalculationRequest = z.infer<typeof updateHvacCalculationSchema>
export type GetHvacCalculationsQuery = z.infer<typeof getHvacCalculationsQuerySchema>
export type HvacCalculationResponse = z.infer<typeof hvacCalculationResponseSchema>
export type HvacCalculationApiResponse = z.infer<typeof hvacCalculationApiResponseSchema>
export type HvacCalculationListApiResponse = z.infer<typeof hvacCalculationListApiResponseSchema>
export type SummerCalculationOutput = z.infer<typeof summerCalculationOutputSchema>
export type WinterCalculationOutput = z.infer<typeof winterCalculationOutputSchema>
export type MonsoonCalculationOutput = z.infer<typeof monsoonCalculationOutputSchema>
