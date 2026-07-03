import { CURRENCIES } from '@/lib/constants/preferences'
import { DollarSign, IndianRupee, Euro, PoundSterling, Coins, CircleDollarSign, LucideIcon } from 'lucide-react'

/**
 * Get currency icon component based on currency code
 * @param currencyCode - The currency code (e.g., 'USD', 'EUR', 'INR')
 * @returns The currency icon component
 */
export function getCurrencyIcon(currencyCode: string): LucideIcon {
  // Map currency codes to their icons
  const currencyIconMap: Record<string, LucideIcon> = {
    'USD': DollarSign,
    'CAD': DollarSign,
    'AUD': DollarSign,
    'NZD': DollarSign,
    'SGD': DollarSign,
    'HKD': DollarSign,
    'MXN': DollarSign,
    'INR': IndianRupee,
    'EUR': Euro,
    'GBP': PoundSterling,
    'JPY': Coins,
    'CNY': Coins,
    'CHF': CircleDollarSign,
    'BRL': DollarSign,
    'SEK': Coins,
    'NOK': Coins,
    'DKK': Coins,
    'PLN': CircleDollarSign,
    'CZK': CircleDollarSign,
    'HUF': CircleDollarSign,
    'RUB': CircleDollarSign,
    'ZAR': Coins,
    'KRW': Coins,
    'TRY': Coins,
    'THB': Coins,
    'MYR': Coins,
    'PHP': Coins,
    'IDR': Coins,
    'VND': Coins,
    'AED': CircleDollarSign,
    'SAR': CircleDollarSign,
  }
  
  return currencyIconMap[currencyCode] || DollarSign
}

/**
 * Get currency symbol from currency code
 * @param currencyCode - The currency code (e.g., 'USD', 'EUR', 'INR')
 * @returns The currency symbol (e.g., '$', '€', '₹')
 */
export function getCurrencySymbol(currencyCode: string): string {
  const currency = CURRENCIES.find(c => c.value === currencyCode)
  return currency?.symbol || '$'
}

/**
 * Get currency info from currency code
 * @param currencyCode - The currency code (e.g., 'USD', 'EUR', 'INR')
 * @returns Currency object with symbol, label, and code
 */
export function getCurrencyInfo(currencyCode: string) {
  const currency = CURRENCIES.find(c => c.value === currencyCode)
  return currency || { value: 'USD', label: 'US Dollar', symbol: '$', code: 'USD' }
}

/**
 * Format amount with currency symbol
 * @param amount - The amount to format
 * @param currencyCode - The currency code
 * @param options - Additional formatting options
 * @returns Formatted currency string
 */
export function formatCurrencyAmount(
  amount: number, 
  currencyCode: string, 
  options?: {
    showSymbol?: boolean
    showCode?: boolean
    decimals?: number
  }
): string {
  const { showSymbol = true, showCode = false, decimals = 2 } = options || {}
  const currency = getCurrencyInfo(currencyCode)
  
  const formattedAmount = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount)
  
  if (showSymbol && showCode) {
    return `${currency.symbol} ${formattedAmount} ${currency.code}`
  } else if (showSymbol) {
    return `${currency.symbol} ${formattedAmount}`
  } else if (showCode) {
    return `${formattedAmount} ${currency.code}`
  } else {
    return formattedAmount
  }
}

/**
 * Parse currency amount from string (removes currency symbols)
 * @param amountString - String containing currency amount
 * @returns Parsed number
 */
export function parseCurrencyAmount(amountString: string): number {
  // Remove all currency symbols and non-numeric characters except decimal point
  const cleaned = amountString.replace(/[^\d.-]/g, '')
  return parseFloat(cleaned) || 0
}

/**
 * Get all available currencies
 * @returns Array of currency objects
 */
export function getAllCurrencies() {
  return CURRENCIES
}

/**
 * Check if a currency code is valid
 * @param currencyCode - The currency code to validate
 * @returns True if valid, false otherwise
 */
export function isValidCurrencyCode(currencyCode: string): boolean {
  return CURRENCIES.some(c => c.value === currencyCode)
}
