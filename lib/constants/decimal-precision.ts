/**
 * Decimal Precision Constants
 * Centralized management of decimal precision for different calculation types
 */

export enum CalculationType {
  HVAC = 'hvac',
  DUCT_SIZING = 'duct_sizing',
  INVOICE = 'invoice',
  GENERAL = 'general',
  CURRENCY = 'currency',
  PERCENTAGE = 'percentage',
  TEMPERATURE = 'temperature',
  AREA = 'area',
  VOLUME = 'volume',
  PRESSURE = 'pressure',
  FLOW_RATE = 'flow_rate',
  POWER = 'power',
  ENERGY = 'energy'
}

/**
 * Decimal precision configuration for different calculation types
 */
export const DECIMAL_PRECISION = {
  [CalculationType.HVAC]: 2,           // HVAC calculations require high precision
  [CalculationType.DUCT_SIZING]: 3,    // Duct sizing calculations
  [CalculationType.INVOICE]: 2,        // Financial calculations (currency)
  [CalculationType.GENERAL]: 2,        // General calculations
  [CalculationType.CURRENCY]: 2,       // Currency values
  [CalculationType.PERCENTAGE]: 2,     // Percentage values
  [CalculationType.TEMPERATURE]: 1,    // Temperature values
  [CalculationType.AREA]: 2,           // Area measurements
  [CalculationType.VOLUME]: 2,         // Volume measurements
  [CalculationType.PRESSURE]: 3,       // Pressure measurements
  [CalculationType.FLOW_RATE]: 2,      // Flow rate measurements
  [CalculationType.POWER]: 2,          // Power measurements
  [CalculationType.ENERGY]: 2,         // Energy measurements
} as const;

/**
 * Default decimal precision for unknown types
 */
export const DEFAULT_DECIMAL_PRECISION = 2;

/**
 * Get decimal precision for a specific calculation type
 * @param type - The calculation type
 * @returns Number of decimal places
 */
export function getDecimalPrecision(type: CalculationType): number {
  return DECIMAL_PRECISION[type] || DEFAULT_DECIMAL_PRECISION;
}

/**
 * Format a number to the specified decimal precision
 * @param value - The number to format
 * @param type - The calculation type
 * @returns Formatted number as string
 */
export function formatToPrecision(value: number, type: CalculationType): string {
  if (typeof value !== 'number' || isNaN(value)) {
    return '0.' + '0'.repeat(getDecimalPrecision(type));
  }
  return value.toFixed(getDecimalPrecision(type));
}

/**
 * Format a number to the specified decimal precision and return as number
 * @param value - The number to format
 * @param type - The calculation type
 * @returns Formatted number
 */
export function formatToPrecisionNumber(value: number, type: CalculationType): number {
  if (typeof value !== 'number' || isNaN(value)) {
    return 0;
  }
  return parseFloat(value.toFixed(getDecimalPrecision(type)));
}

/**
 * Format a number to the specified decimal precision with custom precision
 * @param value - The number to format
 * @param precision - Number of decimal places
 * @returns Formatted number as string
 */
export function formatToCustomPrecision(value: number, precision: number): string {
  if (typeof value !== 'number' || isNaN(value)) {
    return '0.' + '0'.repeat(precision);
  }
  return value.toFixed(precision);
}

/**
 * Format a number to the specified decimal precision with custom precision and return as number
 * @param value - The number to format
 * @param precision - Number of decimal places
 * @returns Formatted number
 */
export function formatToCustomPrecisionNumber(value: number, precision: number): number {
  if (typeof value !== 'number' || isNaN(value)) {
    return 0;
  }
  return parseFloat(value.toFixed(precision));
}

/**
 * Recursively format all numeric values in an object to specified precision
 * @param obj - The object to format
 * @param type - The calculation type
 * @returns Object with all numeric values formatted to specified precision
 */
export function formatObjectToPrecision(obj: any, type: CalculationType): any {
  if (obj === null || obj === undefined) {
    return obj;
  }

  if (typeof obj === 'number') {
    return formatToPrecisionNumber(obj, type);
  }

  if (Array.isArray(obj)) {
    return obj.map(item => formatObjectToPrecision(item, type));
  }

  if (typeof obj === 'object') {
    const formatted: any = {};
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        formatted[key] = formatObjectToPrecision(obj[key], type);
      }
    }
    return formatted;
  }

  return obj;
}

/**
 * Format calculation results based on calculation type
 * @param results - The calculation results object
 * @param type - The calculation type
 * @returns Formatted results with appropriate decimal precision
 */
export function formatCalculationResults(results: any, type: CalculationType): any {
  return formatObjectToPrecision(results, type);
}

/**
 * Legacy function for backward compatibility
 * @param value - The number to format
 * @returns Formatted number as string with 4 decimal places
 * @deprecated Use formatToPrecision with CalculationType.HVAC instead
 */
export function formatToFourDecimals(value: number): string {
  return formatToPrecision(value, CalculationType.HVAC);
}

/**
 * Legacy function for backward compatibility
 * @param value - The number to format
 * @returns Formatted number with 4 decimal places
 * @deprecated Use formatToPrecisionNumber with CalculationType.HVAC instead
 */
export function formatToFourDecimalsNumber(value: number): number {
  return formatToPrecisionNumber(value, CalculationType.HVAC);
}

/**
 * Legacy function for backward compatibility
 * @param obj - The object to format
 * @returns Object with all numeric values formatted to 4 decimal places
 * @deprecated Use formatObjectToPrecision with CalculationType.HVAC instead
 */
export function formatObjectToFourDecimals(obj: any): any {
  return formatObjectToPrecision(obj, CalculationType.HVAC);
}
