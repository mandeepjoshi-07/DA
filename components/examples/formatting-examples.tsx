"use client"

import React from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { 
  FormattedDate, 
  FormattedDateTime, 
  FormattedCurrency, 
  FormattedPercentage,
  FormattedNumber,
  FormattedTime,
  FormattedRelativeTime,
  FormattedDuration,
  FormattedFileSize
} from '@/components/common/formatted-display'
import { useFormatting } from '@/lib/hooks/use-formatting'

/**
 * Example component demonstrating how to use the formatting utilities
 * This shows how the global preferences affect all formatting across the app
 */
export function FormattingExamples() {
  const { preferences } = useFormatting()
  
  // Sample data
  const sampleDate = new Date('2024-12-31T15:30:00Z')
  const sampleAmount = 1234567.89
  const samplePercentage = 85.67
  const sampleNumber = 1234567
  const sampleFileSize = 2048576 // 2MB in bytes
  const sampleDuration = 150 // 2.5 hours in minutes

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Formatting Examples</CardTitle>
          <CardDescription>
            These examples show how data is formatted using your current preferences:
            <br />
            <strong>Timezone:</strong> {preferences.timezone} | 
            <strong> Date Format:</strong> {preferences.dateFormat} | 
            <strong> Currency:</strong> {preferences.currency} | 
            <strong> Language:</strong> {preferences.language}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <h4 className="font-medium">Date & Time Formatting</h4>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Date only:</span>
                  <FormattedDate value={sampleDate} className="font-mono" />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Date & Time:</span>
                  <FormattedDateTime value={sampleDate} className="font-mono" />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Time only:</span>
                  <FormattedTime value={sampleDate} className="font-mono" />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Relative time:</span>
                  <FormattedRelativeTime value={sampleDate} className="font-mono" />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-medium">Number & Currency Formatting</h4>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Currency:</span>
                  <FormattedCurrency value={sampleAmount} className="font-mono" />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Large currency:</span>
                  <FormattedCurrency value={sampleAmount * 100} className="font-mono" />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Percentage:</span>
                  <FormattedPercentage value={samplePercentage} className="font-mono" />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Number with commas:</span>
                  <FormattedNumber value={sampleNumber} className="font-mono" />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-medium">Utility Formatting</h4>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Duration:</span>
                  <FormattedDuration value={sampleDuration} className="font-mono" />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">File size:</span>
                  <FormattedFileSize value={sampleFileSize} className="font-mono" />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Number (2 decimals):</span>
                  <FormattedNumber 
                    value={sampleAmount} 
                    options={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                    className="font-mono" 
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-medium">Real-world Examples</h4>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Project created:</span>
                  <FormattedDate value={new Date()} className="font-mono" />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Invoice amount:</span>
                  <FormattedCurrency value={2500.00} className="font-mono" />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Completion rate:</span>
                  <FormattedPercentage value={75.5} className="font-mono" />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Last updated:</span>
                  <FormattedRelativeTime value={new Date(Date.now() - 2 * 60 * 60 * 1000)} className="font-mono" />
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
