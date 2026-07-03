"use client"

import { useState, useEffect, useCallback } from "react"
import { CurrencyConfig, DEFAULT_CURRENCY_CONFIG, formatCurrency, formatCurrencyWithDecimals } from "@/lib/utils/currency-config"

interface UseCurrencyReturn {
  currencyConfig: CurrencyConfig
  formatCurrency: (amount: number | string) => string
  formatCurrencyWithDecimals: (amount: number | string, decimals?: number) => string
  isLoading: boolean
  error: string | null
  refreshConfig: () => Promise<void>
}

export function useCurrency(): UseCurrencyReturn {
  const [currencyConfig, setCurrencyConfig] = useState<CurrencyConfig>(DEFAULT_CURRENCY_CONFIG)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchCurrencyConfig = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)

      const response = await fetch("/api/currency-settings", {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch currency settings")
      }

      if (data.success && data.data?.currencyConfig) {
        setCurrencyConfig(data.data.currencyConfig)
      }
    } catch (err) {
      console.error("Error fetching currency config:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch currency settings")
      // Fallback to default config
      setCurrencyConfig(DEFAULT_CURRENCY_CONFIG)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const refreshConfig = useCallback(async () => {
    await fetchCurrencyConfig()
  }, [fetchCurrencyConfig])

  useEffect(() => {
    fetchCurrencyConfig()
  }, [fetchCurrencyConfig])

  const formatCurrencyAmount = useCallback(
    (amount: number | string) => {
      return formatCurrency(amount, currencyConfig)
    },
    [currencyConfig]
  )

  const formatCurrencyAmountWithDecimals = useCallback(
    (amount: number | string, decimals?: number) => {
      return formatCurrencyWithDecimals(amount, currencyConfig, decimals)
    },
    [currencyConfig]
  )

  return {
    currencyConfig,
    formatCurrency: formatCurrencyAmount,
    formatCurrencyWithDecimals: formatCurrencyAmountWithDecimals,
    isLoading,
    error,
    refreshConfig,
  }
}
