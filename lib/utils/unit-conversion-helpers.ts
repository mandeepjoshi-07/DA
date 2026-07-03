/**
 * Generic unit conversion helpers for converting between storage format (Imperial) and display format (user preference)
 * 
 * Storage format: Always Imperial (sqft, cuft, ft)
 * Display format: Based on user's unit system preference (Imperial or SI)
 */

import { UnitSystem } from '@/lib/constants/preferences';
import { convertArea, convertVolume, convertLength } from './unit-utils';

/**
 * Convert stored area value (sqft) to display format based on unit system
 * @param value - Area value in sqft (storage format)
 * @param unitSystem - Target unit system for display
 * @param roundToDecimals - Optional: Number of decimal places to round to (default: no rounding)
 * @returns Converted area value in display format (sqft or sqm)
 */
export function convertStoredAreaToDisplay(value: number, unitSystem: UnitSystem, roundToDecimals?: number): number {
  const converted = convertArea(value, UnitSystem.IMPERIAL, unitSystem);
  if (roundToDecimals !== undefined) {
    const factor = Math.pow(10, roundToDecimals);
    return Math.round(converted * factor) / factor;
  }
  return converted;
}

/**
 * Convert stored volume value (cuft) to display format based on unit system
 * @param value - Volume value in cuft (storage format)
 * @param unitSystem - Target unit system for display
 * @param roundToInteger - Optional: Whether to round to nearest integer (default: false)
 * @returns Converted volume value in display format (cuft or cum)
 */
export function convertStoredVolumeToDisplay(value: number, unitSystem: UnitSystem, roundToInteger?: boolean): number {
  const converted = convertVolume(value, UnitSystem.IMPERIAL, unitSystem);
  if (roundToInteger) {
    return Math.round(converted);
  }
  return converted;
}

/**
 * Convert stored length value (ft) to display format based on unit system
 * @param value - Length value in ft (storage format)
 * @param unitSystem - Target unit system for display
 * @param roundToDecimals - Optional: Number of decimal places to round to (default: no rounding)
 * @returns Converted length value in display format (ft or m)
 */
export function convertStoredLengthToDisplay(value: number, unitSystem: UnitSystem, roundToDecimals?: number): number {
  const converted = convertLength(value, UnitSystem.IMPERIAL, unitSystem);
  if (roundToDecimals !== undefined) {
    const factor = Math.pow(10, roundToDecimals);
    return Math.round(converted * factor) / factor;
  }
  return converted;
}

/**
 * Convert display area value back to storage format (sqft)
 * @param value - Area value in display format (sqft or sqm)
 * @param unitSystem - Source unit system of the display value
 * @returns Converted area value in sqft (storage format), rounded to 2 decimal places
 */
export function convertDisplayAreaToStorage(value: number, unitSystem: UnitSystem): number {
  const converted = convertArea(value, unitSystem, UnitSystem.IMPERIAL);
  // Round to 2 decimal places for validation (backend expects max 2 decimal places)
  return Math.round(converted * 100) / 100;
}

/**
 * Convert display volume value back to storage format (cuft)
 * @param value - Volume value in display format (cuft or cum)
 * @param unitSystem - Source unit system of the display value
 * @returns Converted volume value in cuft (storage format), rounded to integer
 */
export function convertDisplayVolumeToStorage(value: number, unitSystem: UnitSystem): number {
  const converted = convertVolume(value, unitSystem, UnitSystem.IMPERIAL);
  // Round to integer for validation (backend expects integer for volume)
  return Math.round(converted);
}

/**
 * Convert display length value back to storage format (ft)
 * @param value - Length value in display format (ft or m)
 * @param unitSystem - Source unit system of the display value
 * @returns Converted length value in ft (storage format), rounded to 2 decimal places
 */
export function convertDisplayLengthToStorage(value: number, unitSystem: UnitSystem): number {
  const converted = convertLength(value, unitSystem, UnitSystem.IMPERIAL);
  // Round to 2 decimal places for validation (backend expects max 2 decimal places)
  return Math.round(converted * 100) / 100;
}

