/**
 * React hook for unit conversion with automatic unit system detection
 * 
 * Provides convenient conversion functions that automatically use the user's
 * unit system preference from the preferences context.
 */

import { usePreferences } from '@/lib/contexts/preferences-context';
import { UnitSystem } from '@/lib/constants/preferences';
import {
  convertStoredAreaToDisplay,
  convertStoredVolumeToDisplay,
  convertStoredLengthToDisplay,
  convertDisplayAreaToStorage,
  convertDisplayVolumeToStorage,
  convertDisplayLengthToStorage,
} from '@/lib/utils/unit-conversion-helpers';

/**
 * Hook return type for unit conversion functions
 */
export interface UseUnitConversionReturn {
  /** Converts stored area (sqft) to display format */
  convertArea: (value: number) => number;
  /** Converts stored volume (cuft) to display format */
  convertVolume: (value: number) => number;
  /** Converts stored length (ft) to display format */
  convertLength: (value: number) => number;
  /** Converts display area to storage format (sqft) */
  convertAreaToStorage: (value: number) => number;
  /** Converts display volume to storage format (cuft) */
  convertVolumeToStorage: (value: number) => number;
  /** Converts display length to storage format (ft) */
  convertLengthToStorage: (value: number) => number;
  /** Current unit system from preferences */
  unitSystem: UnitSystem;
}

/**
 * React hook that provides unit conversion functions with automatic unit system detection
 * 
 * @returns Object containing conversion functions and current unit system
 * 
 * @example
 * ```tsx
 * const { convertArea, convertVolume, unitSystem } = useUnitConversion();
 * const displayArea = convertArea(storedArea); // Auto-converts based on user preference
 * ```
 */
export function useUnitConversion(): UseUnitConversionReturn {
  const { preferences } = usePreferences();
  const unitSystem = preferences?.unitSystem || UnitSystem.IMPERIAL;

  /**
   * Converts stored area value to display format
   */
  const convertArea = (value: number): number => {
    return convertStoredAreaToDisplay(value, unitSystem);
  };

  /**
   * Converts stored volume value to display format
   */
  const convertVolume = (value: number): number => {
    return convertStoredVolumeToDisplay(value, unitSystem);
  };

  /**
   * Converts stored length value to display format
   */
  const convertLength = (value: number): number => {
    return convertStoredLengthToDisplay(value, unitSystem);
  };

  /**
   * Converts display area value back to storage format
   */
  const convertAreaToStorage = (value: number): number => {
    return convertDisplayAreaToStorage(value, unitSystem);
  };

  /**
   * Converts display volume value back to storage format
   */
  const convertVolumeToStorage = (value: number): number => {
    return convertDisplayVolumeToStorage(value, unitSystem);
  };

  /**
   * Converts display length value back to storage format
   */
  const convertLengthToStorage = (value: number): number => {
    return convertDisplayLengthToStorage(value, unitSystem);
  };

  return {
    convertArea,
    convertVolume,
    convertLength,
    convertAreaToStorage,
    convertVolumeToStorage,
    convertLengthToStorage,
    unitSystem,
  };
}

