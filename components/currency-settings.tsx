"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Loader2, Save, RefreshCw } from "lucide-react"
import { toast } from "sonner"
import { CurrencyConfig, SUPPORTED_CURRENCIES } from "@/lib/utils/currency-config"
import { useFormatting } from "@/lib/hooks/use-formatting"

interface CurrencySettingsProps {
  onConfigChange?: (config: CurrencyConfig) => void
}

export function CurrencySettings({ onConfigChange }: CurrencySettingsProps) {
  const { getCurrencySymbol, getCurrencyInfo } = useFormatting()
  const [config, setConfig] = useState<CurrencyConfig>({
    currency: 'INR',
    currencySymbol: getCurrencySymbol(),
    currencyName: 'Indian Rupee',
    decimalPlaces: 2,
    thousandSeparator: ',',
    decimalSeparator: '.',
    symbolPosition: 'before'
  })
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [supportedCurrencies, setSupportedCurrencies] = useState(SUPPORTED_CURRENCIES)

  useEffect(() => {
    fetchCurrencyConfig()
  }, [])

  const fetchCurrencyConfig = async () => {
    try {
      setIsLoading(true)
      const response = await fetch("/api/currency-settings")
      const data = await response.json()

      if (data.success && data.data?.currencyConfig) {
        setConfig(data.data.currencyConfig)
        setSupportedCurrencies(data.data.supportedCurrencies || SUPPORTED_CURRENCIES)
        onConfigChange?.(data.data.currencyConfig)
      }
    } catch (error) {
      console.error("Error fetching currency config:", error)
      toast.error("Failed to load currency settings")
    } finally {
      setIsLoading(false)
    }
  }

  const handleSave = async () => {
    try {
      setIsSaving(true)
      const response = await fetch("/api/currency-settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(config),
      })

      const data = await response.json()

      if (data.success) {
        toast.success("Currency settings updated successfully")
        onConfigChange?.(config)
      } else {
        throw new Error(data.error || "Failed to update currency settings")
      }
    } catch (error) {
      console.error("Error saving currency config:", error)
      toast.error(error instanceof Error ? error.message : "Failed to save currency settings")
    } finally {
      setIsSaving(false)
    }
  }

  const handleCurrencyChange = (currencyCode: string) => {
    const selectedCurrency = supportedCurrencies.find(c => c.code === currencyCode)
    if (selectedCurrency) {
      setConfig(prev => ({
        ...prev,
        currency: selectedCurrency.code,
        currencySymbol: selectedCurrency.symbol,
        currencyName: selectedCurrency.name,
        decimalPlaces: selectedCurrency.decimalPlaces
      }))
    }
  }

  const handleCustomChange = (field: keyof CurrencyConfig, value: string | number) => {
    setConfig(prev => ({
      ...prev,
      [field]: value
    }))
  }

  const previewAmount = 1234567.89
  const previewFormatted = config.symbolPosition === 'before' 
    ? `${config.currencySymbol}${previewAmount.toFixed(config.decimalPlaces).replace(/\B(?=(\d{3})+(?!\d))/g, config.thousandSeparator)}`
    : `${previewAmount.toFixed(config.decimalPlaces).replace(/\B(?=(\d{3})+(?!\d))/g, config.thousandSeparator)} ${config.currencySymbol}`

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Currency Settings</CardTitle>
          <CardDescription>Loading currency configuration...</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Currency Settings</CardTitle>
            <CardDescription>
              Configure how currency values are displayed throughout the application
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchCurrencyConfig}
            disabled={isLoading}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Currency Selection */}
        <div className="space-y-2">
          <Label htmlFor="currency">Currency</Label>
          <select 
            value={config.currency} 
            onChange={(e) => handleCurrencyChange(e.target.value)}  
            className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="" disabled>Select currency</option>
            {supportedCurrencies.map((currency) => (
              <option key={currency.code} value={currency.code}>
                {currency.symbol} {currency.name} ({currency.code})
              </option>
            ))}
          </select>
        </div>

        <Separator />

        {/* Currency Details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="currencySymbol">Currency Symbol</Label>
            <Input
              id="currencySymbol"
              value={config.currencySymbol}
              onChange={(e) => handleCustomChange('currencySymbol', e.target.value)}
              placeholder="e.g., ₹, $, €"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="currencyName">Currency Name</Label>
            <Input
              id="currencyName"
              value={config.currencyName}
              onChange={(e) => handleCustomChange('currencyName', e.target.value)}
              placeholder="e.g., Indian Rupee"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="decimalPlaces">Decimal Places</Label>
            <Input
              id="decimalPlaces"
              type="number"
              min="0"
              max="4"
              value={config.decimalPlaces}
              onChange={(e) => handleCustomChange('decimalPlaces', parseInt(e.target.value) || 0)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="thousandSeparator">Thousand Separator</Label>
            <Input
              id="thousandSeparator"
              value={config.thousandSeparator}
              onChange={(e) => handleCustomChange('thousandSeparator', e.target.value)}
              placeholder="e.g., ,"
              maxLength={1}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="decimalSeparator">Decimal Separator</Label>
            <Input
              id="decimalSeparator"
              value={config.decimalSeparator}
              onChange={(e) => handleCustomChange('decimalSeparator', e.target.value)}
              placeholder="e.g., ."
              maxLength={1}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="symbolPosition">Symbol Position</Label>
            <select 
              value={config.symbolPosition} 
              onChange={(e) => handleCustomChange('symbolPosition', e.target.value as 'before' | 'after')}
              className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="before">Before amount ({getCurrencySymbol()}1,234.56)</option>
              <option value="after">After amount (1,234.56 {getCurrencySymbol()})</option>
            </select>
          </div>
        </div>

        <Separator />

        {/* Preview */}
        <div className="space-y-2">
          <Label>Preview</Label>
          <div className="p-4 bg-gray-50 rounded-lg border">
            <div className="text-2xl font-mono font-bold text-gray-900">
              {previewFormatted}
            </div>
            <div className="text-sm text-gray-600 mt-1">
              Example: {previewAmount.toLocaleString()} formatted with your settings
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Save Settings
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
