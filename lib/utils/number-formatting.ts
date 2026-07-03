/**
 * Number formatting utilities for HVAC calculations
 * Ensures consistent decimal precision across all calculation results
 */
import { 
  CalculationType, 
  formatToPrecision, 
  formatToPrecisionNumber, 
  formatObjectToPrecision, 
  formatCalculationResults as formatCalculationResultsGeneric,
  getDecimalPrecision 
} from '@/lib/constants/decimal-precision'
import { HVAC_DECIMAL_PRECISION } from '@/lib/constants/hvac-constants'

/**
 * Format a number to HVAC decimal places
 * @param value - The number to format
 * @returns Formatted number as string with HVAC decimal places
 */
export function formatToFourDecimals(value: number): string {
  return formatToPrecision(value, CalculationType.HVAC);
}

/**
 * Format a number to HVAC decimal places and return as number
 * @param value - The number to format
 * @returns Formatted number with HVAC decimal places
 */
export function formatToFourDecimalsNumber(value: number): number {
  return formatToPrecisionNumber(value, CalculationType.HVAC);
}

/**
 * Recursively format all numeric values in an object to HVAC decimal places
 * @param obj - The object to format
 * @returns Object with all numeric values formatted to HVAC decimal places
 */
export function formatObjectToFourDecimals(obj: any): any {
  return formatObjectToPrecision(obj, CalculationType.HVAC);
}

/**
 * Format calculation results to ensure HVAC decimal precision
 * @param results - The calculation results object
 * @returns Formatted results with HVAC decimal precision
 */
export function formatCalculationResults(results: any): any {
  return formatCalculationResultsGeneric(results, CalculationType.HVAC);
}

/**
 * Format a number to specified calculation type decimal places
 * @param value - The number to format
 * @param type - The calculation type
 * @returns Formatted number as string with specified decimal places
 */
export function formatToCalculationPrecision(value: number, type: CalculationType): string {
  return formatToPrecision(value, type);
}

/**
 * Format a number to specified calculation type decimal places and return as number
 * @param value - The number to format
 * @param type - The calculation type
 * @returns Formatted number with specified decimal places
 */
export function formatToCalculationPrecisionNumber(value: number, type: CalculationType): number {
  return formatToPrecisionNumber(value, type);
}

/**
 * Format calculation results based on calculation type
 * @param results - The calculation results object
 * @param type - The calculation type
 * @returns Formatted results with appropriate decimal precision
 */
export function formatCalculationResultsByType(results: any, type: CalculationType): any {
  return formatCalculationResultsGeneric(results, type);
}
