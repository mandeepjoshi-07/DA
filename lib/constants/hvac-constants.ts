// HVAC Calculation Constants
// Based on Hvaccalculator.md analysis

import { CalculationType, getDecimalPrecision } from './decimal-precision'

export const HVAC_DECIMAL_PRECISION = getDecimalPrecision(CalculationType.HVAC)

export const HVAC_CONSTANTS = {
  // Solar gain glass factors for summer
  solarGainGlass: {
    nGlass: 14,
    neGlass: 12,
    eGlass: 12,
    seGlass: 12,
    sGlass: 12,
    swGlass: 100,
    wGlass: 164,
    nwGlass: 130,
    skylight: 0,
  },

  // Solar gain glass factors for monsoon
  solarGainGlassMonsoon: {
    nGlass: 11,
    neGlass: 11,
    eGlass: 11,
    seGlass: 11,
    sGlass: 13,
    swGlass: 127,
    wGlass: 165,
    nwGlass: 100,
    skylight: 0,
  },

  // Solar gain glass factors for winter
  solarGainGlassWinter: {
    nGlass: 4,
    neGlass: 4,
    eGlass: 4,
    seGlass: 4,
    sGlass: 64,
    swGlass: 114,
    wGlass: 92,
    nwGlass: 10,
    skylight: 0,
  },

  // Solar gain factors
  SunGainGlassFactor: 0.56,
  solarWallGainBtu: 0.36,
  roofSun: 0.55,

  // Gain except wall constants
  gainExceptWallallGlassBtu: 1.13,
  partitionConst: 0.32,
  ceilingConst: 0.32,
  floorConst: 0.38,

  // Monsoon gain except wall constants
  gainExceptWallallGlassBtuMonsoon: 1.13,
  partitionConstMonsoon: 0.32,
  ceilingConstMonsoon: 0.32,
  floorConstMonsoon: 0.38,

  // Winter gain except wall constants
  gainExceptWallallGlassBtuWinter: 1.13,
  partitionConstWinter: 0.32,
  ceilingConstWinter: 0.38,
  floorConstWinter: 0.38,

  // Internal heat constants
  peopleSensibleHeat: 245, // BTU per person
  peopleLatentHeat: 205, // BTU per person
  internalGainlightMid: 1.25, // Lighting multiplier factor
  lightEquipInternalGainFac: 3.41, // Conversion factor

  // Fan and safety factors
  heatGainFromFanRsh: 3, // Percentage
  safetyFactorRsh: 8.5, // Percentage
  heatGainFromFanRshMonsoon: 3, // Percentage
  heatGainFromFanRshWinter: 4, // Percentage

  // Outside air factors
  outSideAirBfRsh: 0.15, // Bypass factor for RSH (context)
  outSideFactorRsh: 1.08, // Factor for RSH (sensible)
  outSideAirBfErsh: 0.15, // Bypass factor for ERSH (latent)
  outSideAirFactorErsh: 0.68, // Factor for ERSH (latent)
  outSideAirHeatLetantFactor: 0.68, // Latent heat factor

  // Duct and dehumidification factors
  ductHeatGainLossHpPumpDehum: 3, // Percentage
  letantHeatductLeakageSafetyFactorErsh: 12.5, // Percentage (general)
  letantHeatductLeakageSafetyFactorErshMonsoon: 5, // Percentage
  letantHeatductLeakageSafetyFactorErshWinter: 5, // Percentage

  // ADP (Apparatus Dew Point)
  selectedAdp: 54, // Default ADP temperature (context)

  // Conversion factors
  BTU_TO_TR: 12000, // BTU per ton of refrigeration
  CFM_PER_SQFT: 400, // CFM per square foot for dehumidification
} as const;

// Temperature differences for solar trans gain wall calculations
export const SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS = {
  nGlass: 4,  // N-Wall base temp diff
  neGlass: 10, // NE-Wall base temp diff  
  eGlass: 18,  // E-Wall base temp diff
  seGlass: 18, // SE-Wall base temp diff
  sGlass: 16,  // S-Wall base temp diff
  swGlass: 14, // SW-Wall base temp diff
  wGlass: 12,  // W-Wall base temp diff
  nwGlass: 6,  // NW-Wall base temp diff
  roofSun: 35, // Roof Sun base temp diff
  roofShaded: 31, // Roof Shaded is constant 31 per context
} as const;

// Base temperature for calculations
export const BASE_TEMP = 35; // Base temperature for solar trans gain calculations
export const TEMP_ADJUSTMENT = 17; // Temperature adjustment factor
export const PARTITION_TEMP_DIFF = 5; // Temperature difference for partitions
export const CEILING_FLOOR_TEMP_DIFF = 5; // Temperature difference for ceiling/floor

// Validation limits
export const VALIDATION_LIMITS = {
  MAX_AREA: 10000000,         // 1 crore sqft
  MAX_DIMENSION: 10000,       // 10,000 ft
  MAX_HEIGHT: 1000,           // 1,000 ft
  MAX_OCCUPANCY: 1000000,     // 10 lakh people
  MAX_LIGHTING: 500,          // 500 W/sqft
  MAX_EQUIPMENT_LOAD: 500000, // 5 lakh kW
  MAX_FRESH_AIR: 10000,       // 10,000 CFM/person
  MAX_AIR_CHANGE: 10000,      // 10,000 ACH
  MAX_TEMPERATURE: 500,       // 500°F
  MIN_TEMPERATURE: -500,      // -500°F
} as const;

// Units for display
export const UNITS = {
  AREA: 'sq ft',
  VOLUME: 'cu ft',
  HEIGHT: 'ft',
  TEMPERATURE: '°F',
  LIGHTING: 'W/sq ft',
  EQUIPMENT_LOAD: 'kW',
  FRESH_AIR: 'CFM/person',
  AIR_CHANGE: 'ACH',
  BTU: 'BTU',
  TR: 'TR',
  CFM: 'CFM',
  PERCENTAGE: '%',
} as const;

// Glass types with their SHGC factor ranges
export const GLASS_TYPES = [
  { value: 'clear',      label: 'Clear Glass',      min: 0.86, max: 1.0,  midpoint: 0.95 },
  { value: 'laminated',  label: 'Laminated Glass',   min: 0.71, max: 0.85, midpoint: 0.80 },
  { value: 'tinted',     label: 'Tinted Glass',      min: 0.61, max: 0.70, midpoint: 0.65 },
  { value: 'double',     label: 'Double Glazing',    min: 0.51, max: 0.60, midpoint: 0.55 },
  { value: 'reflective', label: 'Reflective Glass',  min: 0.41, max: 0.50, midpoint: 0.45 },
  { value: 'lowe',       label: 'Low-E Glass',       min: 0.0,  max: 0.40, midpoint: 0.35 },
] as const;

/**
 * Returns the glass type whose range contains the factor.
 * If no exact range matches, returns the type with the nearest midpoint.
 */
export function getGlassTypeForFactor(factor: number): string {
  const exact = GLASS_TYPES.find(t => factor >= t.min && factor <= t.max);
  if (exact) return exact.value;
  // Fallback: nearest midpoint
  let closest: typeof GLASS_TYPES[number] = GLASS_TYPES[0];
  let minDiff = Math.abs(GLASS_TYPES[0].midpoint - factor);
  for (const t of GLASS_TYPES) {
    const diff = Math.abs(t.midpoint - factor);
    if (diff < minDiff) { minDiff = diff; closest = t; }
  }
  return closest.value;
}

// Form field configurations
export const FORM_FIELD_CONFIG = {
  DECIMAL_PLACES: 2,
  INTEGER_FIELDS: ['size_cuft', 'occupancy', 'AirChange'],
  REQUIRED_FIELDS: [
    'projectName',
    'space_name',
    'size_sqrft',
    'height',
    'nGlass',
    'neGlass',
    'eGlass',
    'seGlass',
    'sGlass',
    'swGlass',
    'wGlass',
    'nwGlass',
    'outside',
    'room',
    'outsideGr',
    'roomGr',
    'occupancy',
    'lighting',
    'eqLoad',
    'freshAir',
    'AirChange',
    'adp',
  ],
} as const;