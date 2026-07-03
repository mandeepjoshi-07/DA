/**
 * Invoice and financial formatting utilities
 * Ensures consistent decimal precision for financial calculations
 */
import { 
  CalculationType, 
  formatToPrecision, 
  formatToPrecisionNumber, 
  formatObjectToPrecision, 
  formatCalculationResults 
} from '@/lib/constants/decimal-precision'

/**
 * Format a number to currency decimal places
 * @param value - The number to format
 * @returns Formatted number as string with currency decimal places
 */
export function formatCurrency(value: number): string {
  return formatToPrecision(value, CalculationType.CURRENCY);
}

/**
 * Format a number to currency decimal places and return as number
 * @param value - The number to format
 * @returns Formatted number with currency decimal places
 */
export function formatCurrencyNumber(value: number): number {
  return formatToPrecisionNumber(value, CalculationType.CURRENCY);
}

/**
 * Format a number to invoice decimal places
 * @param value - The number to format
 * @returns Formatted number as string with invoice decimal places
 */
export function formatInvoiceValue(value: number): string {
  return formatToPrecision(value, CalculationType.INVOICE);
}

/**
 * Format a number to invoice decimal places and return as number
 * @param value - The number to format
 * @returns Formatted number with invoice decimal places
 */
export function formatInvoiceValueNumber(value: number): number {
  return formatToPrecisionNumber(value, CalculationType.INVOICE);
}

/**
 * Recursively format all numeric values in an object to currency decimal places
 * @param obj - The object to format
 * @returns Object with all numeric values formatted to currency decimal places
 */
export function formatCurrencyObject(obj: any): any {
  return formatObjectToPrecision(obj, CalculationType.CURRENCY);
}

/**
 * Recursively format all numeric values in an object to invoice decimal places
 * @param obj - The object to format
 * @returns Object with all numeric values formatted to invoice decimal places
 */
export function formatInvoiceObject(obj: any): any {
  return formatObjectToPrecision(obj, CalculationType.INVOICE);
}

/**
 * Format invoice calculation results
 * @param results - The calculation results object
 * @returns Formatted results with invoice decimal precision
 */
export function formatInvoiceCalculationResults(results: any): any {
  return formatCalculationResults(results, CalculationType.INVOICE);
}

/**
 * Format currency calculation results
 * @param results - The calculation results object
 * @returns Formatted results with currency decimal precision
 */
export function formatCurrencyCalculationResults(results: any): any {
  return formatCalculationResults(results, CalculationType.CURRENCY);
}
