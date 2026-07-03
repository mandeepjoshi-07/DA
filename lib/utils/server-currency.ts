import { prisma } from '@/lib/db'
import { getCurrencySymbol, getCurrencyInfo } from './currency-utils'

/**
 * Get currency symbol for a company
 * @param companyId - The company ID
 * @returns Currency symbol
 */
export async function getCompanyCurrencySymbol(companyId: string): Promise<string> {
  try {
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { currency: true }
    })
    
    return getCurrencySymbol(company?.currency || 'USD')
  } catch (error) {
    console.error('Error getting company currency:', error)
    return '$' // Default fallback
  }
}

/**
 * Get currency info for a company
 * @param companyId - The company ID
 * @returns Currency info object
 */
export async function getCompanyCurrencyInfo(companyId: string) {
  try {
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { currency: true }
    })
    
    return getCurrencyInfo(company?.currency || 'USD')
  } catch (error) {
    console.error('Error getting company currency info:', error)
    return getCurrencyInfo('USD') // Default fallback
  }
}

/**
 * Format amount with company currency
 * @param amount - The amount to format
 * @param companyId - The company ID
 * @param options - Additional formatting options
 * @returns Formatted currency string
 */
export async function formatCompanyCurrency(
  amount: number,
  companyId: string,
  options?: {
    showSymbol?: boolean
    showCode?: boolean
    decimals?: number
  }
): Promise<string> {
  const currencyInfo = await getCompanyCurrencyInfo(companyId)
  const { showSymbol = true, showCode = false, decimals = 2 } = options || {}
  
  const formattedAmount = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount)
  
  if (showSymbol && showCode) {
    return `${currencyInfo.symbol}${formattedAmount} ${currencyInfo.code}`
  } else if (showSymbol) {
    return `${currencyInfo.symbol}${formattedAmount}`
  } else if (showCode) {
    return `${formattedAmount} ${currencyInfo.code}`
  } else {
    return formattedAmount
  }
}
