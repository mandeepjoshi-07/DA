/**
 * Unit conversion utilities for area, volume, and length measurements
 * Supports conversion between Imperial (sqft, cuft, ft) and SI (sqm, cum, m)
 */

import { UnitSystem } from '@/lib/constants/preferences';
import { CountrySettings, getCountryByCode } from '@/lib/country-utils';

// Conversion factors
const SQFT_TO_SQM = 0.092903; // 1 sqft = 0.092903 sqm
const SQM_TO_SQFT = 1 / SQFT_TO_SQM; // 1 sqm = 10.7639 sqft
const CUFT_TO_CUM = 0.0283168; // 1 cuft = 0.0283168 cum
const CUM_TO_CUFT = 1 / CUFT_TO_CUM; // 1 cum = 35.3147 cuft
const FT_TO_M = 0.3048; // 1 ft = 0.3048 m
const M_TO_FT = 1 / FT_TO_M; // 1 m = 3.28084 ft

// Country code to unit system mapping
const COUNTRY_UNIT_MAP: Record<string, UnitSystem> = {
  // India uses Imperial (sqft)
  'IN': UnitSystem.IMPERIAL,
  
  // Gulf countries use SI (sqm)
  'AE': UnitSystem.SI, // UAE
  'SA': UnitSystem.SI, // Saudi Arabia
  'BH': UnitSystem.SI, // Bahrain
  'KW': UnitSystem.SI, // Kuwait
  'QA': UnitSystem.SI, // Qatar
  'OM': UnitSystem.SI, // Oman
  
  // US, UK use Imperial
  'US': UnitSystem.IMPERIAL,
  'GB': UnitSystem.IMPERIAL,
  
  // Most other countries use SI
  'DE': UnitSystem.SI,
  'FR': UnitSystem.SI,
  'CN': UnitSystem.SI,
  'JP': UnitSystem.SI,
  'AU': UnitSystem.SI,
  'BR': UnitSystem.SI,
  'RU': UnitSystem.SI,
  'ZA': UnitSystem.SI,
  'MX': UnitSystem.SI,
  'IT': UnitSystem.SI,
  'ES': UnitSystem.SI,
  'NL': UnitSystem.SI,
  'SE': UnitSystem.SI,
  'NO': UnitSystem.SI,
  'DK': UnitSystem.SI,
  'FI': UnitSystem.SI,
};

/**
 * Get unit system for a country code
 */
export function getUnitSystemForCountry(countryCode: string): UnitSystem {
  return COUNTRY_UNIT_MAP[countryCode] || UnitSystem.SI; // Default to SI
}

/**
 * Get unit system from country settings
 */
export function getUnitSystemFromCountry(countrySettings: CountrySettings | null): UnitSystem {
  if (!countrySettings) return UnitSystem.SI;
  return getUnitSystemForCountry(countrySettings.countryCode);
}

/**
 * Convert area from sqft to sqm
 */
export function sqftToSqm(sqft: number): number {
  return sqft * SQFT_TO_SQM;
}

/**
 * Convert area from sqm to sqft
 */
export function sqmToSqft(sqm: number): number {
  return sqm * SQM_TO_SQFT;
}

/**
 * Convert volume from cuft to cum
 */
export function cuftToCum(cuft: number): number {
  return cuft * CUFT_TO_CUM;
}

/**
 * Convert volume from cum to cuft
 */
export function cumToCuft(cum: number): number {
  return cum * CUM_TO_CUFT;
}

/**
 * Convert length from ft to m
 */
export function ftToM(ft: number): number {
  return ft * FT_TO_M;
}

/**
 * Convert length from m to ft
 */
export function mToFt(m: number): number {
  return m * M_TO_FT;
}

/**
 * Convert area based on unit system
 */
export function convertArea(value: number, from: UnitSystem, to: UnitSystem): number {
  if (from === to) return value;
  
  if (from === UnitSystem.IMPERIAL && to === UnitSystem.SI) {
    return sqftToSqm(value);
  } else if (from === UnitSystem.SI && to === UnitSystem.IMPERIAL) {
    return sqmToSqft(value);
  }
  
  return value;
}

/**
 * Convert volume based on unit system
 */
export function convertVolume(value: number, from: UnitSystem, to: UnitSystem): number {
  if (from === to) return value;
  
  if (from === UnitSystem.IMPERIAL && to === UnitSystem.SI) {
    return cuftToCum(value);
  } else if (from === UnitSystem.SI && to === UnitSystem.IMPERIAL) {
    return cumToCuft(value);
  }
  
  return value;
}

/**
 * Convert length based on unit system
 */
export function convertLength(value: number, from: UnitSystem, to: UnitSystem): number {
  if (from === to) return value;
  
  if (from === UnitSystem.IMPERIAL && to === UnitSystem.SI) {
    return ftToM(value);
  } else if (from === UnitSystem.SI && to === UnitSystem.IMPERIAL) {
    return mToFt(value);
  }
  
  return value;
}

/**
 * Get area unit label based on unit system
 */
export function getAreaUnitLabel(unitSystem: UnitSystem): string {
  return unitSystem === UnitSystem.IMPERIAL ? 'sq ft' : 'sqm';
}

/**
 * Get volume unit label based on unit system
 */
export function getVolumeUnitLabel(unitSystem: UnitSystem): string {
  return unitSystem === UnitSystem.IMPERIAL ? 'cu ft' : 'cum';
}

/**
 * Get length unit label based on unit system
 */
export function getLengthUnitLabel(unitSystem: UnitSystem): string {
  return unitSystem === UnitSystem.IMPERIAL ? 'ft' : 'm';
}

/**
 * Get full area unit label (with formatting)
 */
export function getAreaUnitLabelFull(unitSystem: UnitSystem): string {
  return unitSystem === UnitSystem.IMPERIAL ? 'sq ft' : 'sqm';
}

/**
 * Get full volume unit label (with formatting)
 */
export function getVolumeUnitLabelFull(unitSystem: UnitSystem): string {
  return unitSystem === UnitSystem.IMPERIAL ? 'cu ft' : 'cum';
}

/**
 * Format area value with unit label
 */
export function formatArea(value: number, unitSystem: UnitSystem, decimals: number = 2): string {
  const unit = getAreaUnitLabel(unitSystem);
  return `${value.toFixed(decimals)} ${unit}`;
}

/**
 * Format volume value with unit label
 */
export function formatVolume(value: number, unitSystem: UnitSystem, decimals: number = 2): string {
  const unit = getVolumeUnitLabel(unitSystem);
  return `${value.toFixed(decimals)} ${unit}`;
}

/**
 * Format length value with unit label
 */
export function formatLength(value: number, unitSystem: UnitSystem, decimals: number = 2): string {
  const unit = getLengthUnitLabel(unitSystem);
  return `${value.toFixed(decimals)} ${unit}`;
}

/**
 * Get unit system from company preferences or country
 */
export function getUnitSystem(
  companyUnitSystem?: string | null,
  countryCode?: string | null
): UnitSystem {
  // Priority 1: Company unit system preference
  if (companyUnitSystem) {
    return companyUnitSystem === UnitSystem.SI ? UnitSystem.SI : UnitSystem.IMPERIAL;
  }
  
  // Priority 2: Country-based unit system
  if (countryCode) {
    return getUnitSystemForCountry(countryCode);
  }
  
  // Default to SI
  return UnitSystem.SI;
}

