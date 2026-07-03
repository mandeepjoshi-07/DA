/**
 * Duct sizing formatting utilities
 * Ensures consistent decimal precision for duct sizing calculations
 */
import { 
  CalculationType, 
  formatToPrecision, 
  formatToPrecisionNumber, 
  formatObjectToPrecision, 
  formatCalculationResults 
} from '@/lib/constants/decimal-precision'

/**
 * Format a number to duct sizing decimal places
 * @param value - The number to format
 * @returns Formatted number as string with duct sizing decimal places
 */
export function formatDuctValue(value: number): string {
  return formatToPrecision(value, CalculationType.DUCT_SIZING);
}

/**
 * Format a number to duct sizing decimal places and return as number
 * @param value - The number to format
 * @returns Formatted number with duct sizing decimal places
 */
export function formatDuctValueNumber(value: number): number {
  return formatToPrecisionNumber(value, CalculationType.DUCT_SIZING);
}

/**
 * Recursively format all numeric values in an object to duct sizing decimal places
 * @param obj - The object to format
 * @returns Object with all numeric values formatted to duct sizing decimal places
 */
export function formatDuctObject(obj: any): any {
  return formatObjectToPrecision(obj, CalculationType.DUCT_SIZING);
}

/**
 * Format duct sizing calculation results
 * @param results - The calculation results object
 * @returns Formatted results with duct sizing decimal precision
 */
export function formatDuctCalculationResults(results: any): any {
  return formatCalculationResults(results, CalculationType.DUCT_SIZING);
}
