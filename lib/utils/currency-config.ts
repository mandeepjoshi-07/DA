import { prisma } from "@/lib/db"

export interface CurrencyConfig {
  currency: string
  currencySymbol: string
  currencyName: string
  decimalPlaces: number
  thousandSeparator: string
  decimalSeparator: string
  symbolPosition: 'before' | 'after'
}

export const DEFAULT_CURRENCY_CONFIG: CurrencyConfig = {
  currency: 'INR',
  currencySymbol: '₹',
  currencyName: 'Indian Rupee',
  decimalPlaces: 2,
  thousandSeparator: ',',
  decimalSeparator: '.',
  symbolPosition: 'before'
}

export const SUPPORTED_CURRENCIES = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', decimalPlaces: 2 },
  { code: 'USD', symbol: '$', name: 'US Dollar', decimalPlaces: 2 },
  { code: 'EUR', symbol: '€', name: 'Euro', decimalPlaces: 2 },
  { code: 'GBP', symbol: '£', name: 'British Pound', decimalPlaces: 2 },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', decimalPlaces: 0 },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', decimalPlaces: 2 },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', decimalPlaces: 2 },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', decimalPlaces: 2 },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', decimalPlaces: 2 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', decimalPlaces: 2 },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', decimalPlaces: 2 },
  { code: 'SAR', symbol: '﷼', name: 'Saudi Riyal', decimalPlaces: 2 },
  { code: 'QAR', symbol: '﷼', name: 'Qatari Riyal', decimalPlaces: 2 },
  { code: 'KWD', symbol: 'د.ك', name: 'Kuwaiti Dinar', decimalPlaces: 3 },
  { code: 'BHD', symbol: 'د.ب', name: 'Bahraini Dinar', decimalPlaces: 3 },
  { code: 'OMR', symbol: '﷼', name: 'Omani Rial', decimalPlaces: 3 },
]

/**
 * Get currency configuration for a company
 * @param companyId - The company ID
 * @returns Currency configuration or default if not found
 */
export async function getCompanyCurrencyConfig(companyId: string): Promise<CurrencyConfig> {
  try {
    const settings = await prisma.companyCurrencySettings.findUnique({
      where: { companyId }
    })

    if (settings) {
      return {
        currency: settings.currency,
        currencySymbol: settings.currencySymbol,
        currencyName: settings.currencyName,
        decimalPlaces: settings.decimalPlaces,
        thousandSeparator: settings.thousandSeparator,
        decimalSeparator: settings.decimalSeparator,
        symbolPosition: settings.symbolPosition as 'before' | 'after'
      }
    }

    // Fallback to company model currency if settings not found
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { currency: true }
    })

    const currencyCode = company?.currency || DEFAULT_CURRENCY_CONFIG.currency
    const currencyInfo = SUPPORTED_CURRENCIES.find(c => c.code === currencyCode)

    if (currencyInfo) {
      return {
        ...DEFAULT_CURRENCY_CONFIG,
        currency: currencyInfo.code,
        currencySymbol: currencyInfo.symbol,
        currencyName: currencyInfo.name,
        decimalPlaces: currencyInfo.decimalPlaces,
      }
    }

    return DEFAULT_CURRENCY_CONFIG
  } catch (error) {
    console.error('Error fetching company currency config:', error)
    return DEFAULT_CURRENCY_CONFIG
  }
}

/**
 * Update currency configuration for a company
 * @param companyId - The company ID
 * @param config - The currency configuration to update
 * @returns Updated currency configuration
 */
export async function updateCompanyCurrencyConfig(
  companyId: string, 
  config: Partial<CurrencyConfig>
): Promise<CurrencyConfig> {
  try {
    const updatedSettings = await prisma.companyCurrencySettings.upsert({
      where: { companyId },
      update: {
        currency: config.currency,
        currencySymbol: config.currencySymbol,
        currencyName: config.currencyName,
        decimalPlaces: config.decimalPlaces,
        thousandSeparator: config.thousandSeparator,
        decimalSeparator: config.decimalSeparator,
        symbolPosition: config.symbolPosition,
        updatedAt: new Date()
      },
      create: {
        companyId,
        currency: config.currency || DEFAULT_CURRENCY_CONFIG.currency,
        currencySymbol: config.currencySymbol || DEFAULT_CURRENCY_CONFIG.currencySymbol,
        currencyName: config.currencyName || DEFAULT_CURRENCY_CONFIG.currencyName,
        decimalPlaces: config.decimalPlaces || DEFAULT_CURRENCY_CONFIG.decimalPlaces,
        thousandSeparator: config.thousandSeparator || DEFAULT_CURRENCY_CONFIG.thousandSeparator,
        decimalSeparator: config.decimalSeparator || DEFAULT_CURRENCY_CONFIG.decimalSeparator,
        symbolPosition: config.symbolPosition || DEFAULT_CURRENCY_CONFIG.symbolPosition
      }
    })

    return {
      currency: updatedSettings.currency,
      currencySymbol: updatedSettings.currencySymbol,
      currencyName: updatedSettings.currencyName,
      decimalPlaces: updatedSettings.decimalPlaces,
      thousandSeparator: updatedSettings.thousandSeparator,
      decimalSeparator: updatedSettings.decimalSeparator,
      symbolPosition: updatedSettings.symbolPosition as 'before' | 'after'
    }
  } catch (error) {
    console.error('Error updating company currency config:', error)
    throw error
  }
}

/**
 * Format a number as currency using company configuration
 * @param amount - The amount to format
 * @param config - The currency configuration
 * @returns Formatted currency string
 */
export function formatCurrency(amount: number | string, config: CurrencyConfig): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount
  
  if (isNaN(num)) {
    return `${config.currencySymbol}0${config.decimalSeparator}${'0'.repeat(config.decimalPlaces)}`
  }

  // Format the number with proper decimal places
  const formattedNumber = num.toFixed(config.decimalPlaces)
  
  // Split into integer and decimal parts
  const [integerPart, decimalPart] = formattedNumber.split('.')
  
  // Add thousand separators to integer part
  const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, config.thousandSeparator)
  
  // Combine parts
  const fullNumber = decimalPart ? `${formattedInteger}${config.decimalSeparator}${decimalPart}` : formattedInteger
  
  // Add currency symbol
  return config.symbolPosition === 'before' 
    ? `${config.currencySymbol}${fullNumber}`
    : `${fullNumber} ${config.currencySymbol}`
}

/**
 * Format currency with specific decimal places
 * @param amount - The amount to format
 * @param config - The currency configuration
 * @param decimals - Override decimal places
 * @returns Formatted currency string
 */
export function formatCurrencyWithDecimals(
  amount: number | string, 
  config: CurrencyConfig, 
  decimals?: number
): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount
  
  if (isNaN(num)) {
    const decimalPlaces = decimals ?? config.decimalPlaces
    return `${config.currencySymbol}0${config.decimalSeparator}${'0'.repeat(decimalPlaces)}`
  }

  const decimalPlaces = decimals ?? config.decimalPlaces
  const formattedNumber = num.toFixed(decimalPlaces)
  
  const [integerPart, decimalPart] = formattedNumber.split('.')
  const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, config.thousandSeparator)
  const fullNumber = decimalPart ? `${formattedInteger}${config.decimalSeparator}${decimalPart}` : formattedInteger
  
  return config.symbolPosition === 'before' 
    ? `${config.currencySymbol}${fullNumber}`
    : `${fullNumber} ${config.currencySymbol}`
}

/**
 * Get currency configuration for a user's company
 * @param userId - The user ID
 * @returns Currency configuration for the user's company
 */
export async function getUserCompanyCurrencyConfig(userId: string): Promise<CurrencyConfig> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { companyId: true }
    })

    if (!user?.companyId) {
      return DEFAULT_CURRENCY_CONFIG
    }

    return await getCompanyCurrencyConfig(user.companyId)
  } catch (error) {
    console.error('Error fetching user company currency config:', error)
    return DEFAULT_CURRENCY_CONFIG
  }
}

/**
 * Initialize default currency settings for a company
 * @param companyId - The company ID
 * @returns Created currency configuration
 */
export async function initializeCompanyCurrencySettings(companyId: string): Promise<CurrencyConfig> {
  try {
    const settings = await prisma.companyCurrencySettings.create({
      data: {
        companyId,
        ...DEFAULT_CURRENCY_CONFIG
      }
    })

    return {
      currency: settings.currency,
      currencySymbol: settings.currencySymbol,
      currencyName: settings.currencyName,
      decimalPlaces: settings.decimalPlaces,
      thousandSeparator: settings.thousandSeparator,
      decimalSeparator: settings.decimalSeparator,
      symbolPosition: settings.symbolPosition as 'before' | 'after'
    }
  } catch (error) {
    console.error('Error initializing company currency settings:', error)
    throw error
  }
}
/**
 * Get currency configuration for a specific currency code, merging with company-wide separator preferences
 * @param companyId - The company ID for separator preferences
 * @param currencyCode - The specific currency code (e.g., 'USD', 'EUR')
 * @returns Merged currency configuration
 */
export async function getCurrencyConfigForCode(companyId: string, currencyCode: string): Promise<CurrencyConfig> {
  const companyConfig = await getCompanyCurrencyConfig(companyId)
  const currencyInfo = SUPPORTED_CURRENCIES.find(c => c.code === currencyCode)
  
  if (!currencyInfo) {
    return companyConfig
  }

  return {
    ...companyConfig,
    currency: currencyInfo.code,
    currencySymbol: currencyInfo.symbol,
    currencyName: currencyInfo.name,
    decimalPlaces: currencyInfo.decimalPlaces,
  }
}
