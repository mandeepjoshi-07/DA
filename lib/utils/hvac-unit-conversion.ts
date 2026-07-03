/**
 * HVAC Form Unit Conversion Utilities
 *
 * Storage format (DB / API): Always Imperial (ft, sqft, cuft, °F, gr/lb)
 * Display format: Based on project unitSystem (Imperial or SI)
 *
 * SI display units:
 *   Length  → metres (m)
 *   Area    → square metres (m²)
 *   Volume  → cubic metres (m³)
 *   Temp    → Celsius (°C)
 *   Grain   → g/kg (grams per kilogram dry air)
 *
 * Imperial display units:
 *   Length  → feet (ft)
 *   Area    → square feet (sqft)
 *   Volume  → cubic feet (cuft)
 *   Temp    → Fahrenheit (°F)
 *   Grain   → gr/lb (grains per pound dry air)
 */

import { UnitSystem } from '@/lib/constants/preferences'
import {
  convertStoredAreaToDisplay,
  convertStoredLengthToDisplay,
  convertStoredVolumeToDisplay,
  convertDisplayAreaToStorage,
  convertDisplayLengthToStorage,
  convertDisplayVolumeToStorage,
} from './unit-conversion-helpers'

// ── Temperature ────────────────────────────────────────────────────────────────
export function fahrenheitToCelsius(f: number): number {
  if (f === 0 || !f) return f ?? 0
  return parseFloat(((f - 32) * 5 / 9).toFixed(2))
}
export function celsiusToFahrenheit(c: number): number {
  if (c === 0 || !c) return c ?? 0
  return parseFloat(((c * 9 / 5) + 32).toFixed(2))
}

// ── Grain (humidity ratio) ─────────────────────────────────────────────────────
// 1 gr/lb = 0.1429 g/kg  |  1 g/kg = 7.000 gr/lb (approx)
const GR_LB_TO_G_KG = 0.1429
const G_KG_TO_GR_LB = 1 / GR_LB_TO_G_KG

export function grainLbToGKg(v: number): number {
  if (!v) return v ?? 0
  return parseFloat((v * GR_LB_TO_G_KG).toFixed(3))
}
export function grainGKgToLb(v: number): number {
  if (!v) return v ?? 0
  return parseFloat((v * G_KG_TO_GR_LB).toFixed(2))
}

// ── Safe conversion helper ─────────────────────────────────────────────────────
function safeConv(
  val: number | undefined | null,
  fn: (n: number) => number
): number {
  if (val === undefined || val === null) return 0
  const n = Number(val)
  if (isNaN(n) || n === 0) return n || 0
  return fn(n)
}

// ── Field lists ────────────────────────────────────────────────────────────────

/** Length fields stored in ft, displayed in m (SI) or ft (Imperial) */
const LENGTH_FIELDS = [
  'area_width', 'area_length', 'height',

  // Glass length/width (9 glass types × 2)
  'nGlassLength', 'nGlassWidth',
  'neGlassLength', 'neGlassWidth',
  'eGlassLength', 'eGlassWidth',
  'seGlassLength', 'seGlassWidth',
  'sGlassLength', 'sGlassWidth',
  'swGlassLength', 'swGlassWidth',
  'wGlassLength', 'wGlassWidth',
  'nwGlassLength', 'nwGlassWidth',
  'skyLightLength', 'skyLightWidth',

  // Solar/wall glass length/width (8 directions × 2)
  'nTransGainWallGlassLength', 'nTransGainWallGlassWidth',
  'neTransGainWallGlassLength', 'neTransGainWallGlassWidth',
  'eTransGainWallGlassLength', 'eTransGainWallGlassWidth',
  'seTransGainWallGlassLength', 'seTransGainWallGlassWidth',
  'sTransGainWallGlassLength', 'sTransGainWallGlassWidth',
  'swTransGainWallGlassLength', 'swTransGainWallGlassWidth',
  'wTransGainWallGlassLength', 'wTransGainWallGlassWidth',
  'nwTransGainWallGlassLength', 'nwTransGainWallGlassWidth',

  // Roof
  'roofSunLength', 'roofSunWidth',
  'roofShadedLength', 'roofShadedWidth',

  // Partition (4 directions × 2)
  'partitionNorthLength', 'partitionNorthWidth',
  'partitionSouthLength', 'partitionSouthWidth',
  'partitionEastLength', 'partitionEastWidth',
  'partitionWestLength', 'partitionWestWidth',
]

/** Area fields stored in sqft, displayed in m² (SI) or sqft (Imperial) */
const AREA_FIELDS = [
  'size_sqrft',
  // Glass areas (9 directions)
  'nGlass', 'neGlass', 'eGlass', 'seGlass', 'sGlass', 'swGlass', 'wGlass', 'nwGlass', 'skyLight',
  // Solar/wall glass areas (8 directions)
  'nTransGainWallGlass', 'neTransGainWallGlass', 'eTransGainWallGlass', 'seTransGainWallGlass',
  'sTransGainWallGlass', 'swTransGainWallGlass', 'wTransGainWallGlass', 'nwTransGainWallGlass',
  // Roof
  'roofSun', 'roofShaded',
  // Partition
  'partition',
]

/** Volume fields stored in cuft, displayed in m³ (SI) or cuft (Imperial) */
const VOLUME_FIELDS = ['size_cuft']

/** Temperature fields stored in °F, displayed in °C (SI) or °F (Imperial) */
const TEMP_FIELDS = [
  // Summer
  'outside', 'room', 'outsideWb', 'roomWb', 'outsideDp', 'roomDp',
  // Winter
  'outsideWinterDb', 'roomWinterDb', 'outsideWinterWb', 'roomWinterWb', 'outsideWinterDp', 'roomWinterDp',
  // Monsoon
  'outsideMonsoonDb', 'roomMonsoonDb', 'outsideMonsoonWb', 'roomMonsoonWb', 'outsideMonsoonDp', 'roomMonsoonDp',
  // ADP
  'selected', 'indicated',
]

/** Grain fields stored in gr/lb, displayed in g/kg (SI) or gr/lb (Imperial) */
const GRAIN_FIELDS = [
  'outsideGr', 'roomGr',
  'outsideWinterGr', 'roomWinterGr',
  'outsideMonsoonGr', 'roomMonsoonGr',
]

// ── Main conversion: storage (Imperial) → display ────────────────────────────

/**
 * Convert an HVAC form data object from Imperial storage format to display format.
 * If unitSystem is Imperial, returns a copy with no changes.
 */
export function convertHvacFromStorage(data: any, unitSystem: UnitSystem): any {
  if (!data) return data
  if (unitSystem === UnitSystem.IMPERIAL) return { ...data }

  const result = { ...data }

  for (const key of LENGTH_FIELDS) {
    if (result[key] !== undefined && result[key] !== null) {
      result[key] = safeConv(result[key], (v) =>
        convertStoredLengthToDisplay(v, unitSystem, 4)
      )
    }
  }
  for (const key of AREA_FIELDS) {
    if (result[key] !== undefined && result[key] !== null) {
      result[key] = safeConv(result[key], (v) =>
        convertStoredAreaToDisplay(v, unitSystem, 4)
      )
    }
  }
  for (const key of VOLUME_FIELDS) {
    if (result[key] !== undefined && result[key] !== null) {
      result[key] = safeConv(result[key], (v) =>
        convertStoredVolumeToDisplay(v, unitSystem, 4)
      )
    }
  }
  for (const key of TEMP_FIELDS) {
    if (result[key] !== undefined && result[key] !== null) {
      result[key] = safeConv(result[key], fahrenheitToCelsius)
    }
  }
  for (const key of GRAIN_FIELDS) {
    if (result[key] !== undefined && result[key] !== null) {
      result[key] = safeConv(result[key], grainLbToGKg)
    }
  }

  return result
}

// ── Main conversion: display → storage (Imperial) ────────────────────────────

/**
 * Convert an HVAC form data object from display format back to Imperial storage format.
 * If unitSystem is Imperial, returns a copy with no changes.
 */
export function convertHvacToStorage(data: any, unitSystem: UnitSystem): any {
  if (!data) return data
  if (unitSystem === UnitSystem.IMPERIAL) return { ...data }

  const result = { ...data }

  for (const key of LENGTH_FIELDS) {
    if (result[key] !== undefined && result[key] !== null) {
      result[key] = safeConv(result[key], (v) =>
        convertDisplayLengthToStorage(v, unitSystem)
      )
    }
  }
  for (const key of AREA_FIELDS) {
    if (result[key] !== undefined && result[key] !== null) {
      result[key] = safeConv(result[key], (v) =>
        convertDisplayAreaToStorage(v, unitSystem)
      )
    }
  }
  for (const key of VOLUME_FIELDS) {
    if (result[key] !== undefined && result[key] !== null) {
      result[key] = safeConv(result[key], (v) =>
        convertDisplayVolumeToStorage(v, unitSystem)
      )
    }
  }
  for (const key of TEMP_FIELDS) {
    if (result[key] !== undefined && result[key] !== null) {
      result[key] = safeConv(result[key], celsiusToFahrenheit)
    }
  }
  for (const key of GRAIN_FIELDS) {
    if (result[key] !== undefined && result[key] !== null) {
      result[key] = safeConv(result[key], grainGKgToLb)
    }
  }

  return result
}
