// Legacy currency constants - use dynamic currency system instead
export const CURRENCY_SYMBOL = "₹"
export const CURRENCY_CODE = "INR"
export const CURRENCY_NAME = "Indian Rupee"

// test our new currency system

// Legacy currency formatting helpers - use useCurrency hook or currency-config utils instead
export const formatCurrency = (amount: number): string => {
  return `${CURRENCY_SYMBOL}${amount.toLocaleString()}`
}

// Legacy currency formatting with decimals - use useCurrency hook or currency-config utils instead
export const formatCurrencyWithDecimals = (amount: number, decimals: number = 2): string => {
  return `${CURRENCY_SYMBOL}${amount.toLocaleString(undefined, { 
    minimumFractionDigits: decimals, 
    maximumFractionDigits: decimals 
  })}`
}
