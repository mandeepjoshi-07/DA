"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CurrencySettings } from "@/components/currency-settings"
import { useCurrency } from "@/hooks/use-currency"

export default function CurrencySettingsPage() {
  const router = useRouter()
  const { currencyConfig, refreshConfig } = useCurrency()

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push("/settings")}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Settings
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Currency Settings</h1>
          <p className="text-muted-foreground">
            Configure how currency values are displayed throughout your dashboard
          </p>
        </div>
      </div>

      <CurrencySettings onConfigChange={refreshConfig} />
    </div>
  )
}
