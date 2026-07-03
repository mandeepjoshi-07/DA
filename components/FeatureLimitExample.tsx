"use client"

import React, { useState, useEffect } from 'react'
import { FeatureModule } from '@/lib/enums/feature-module'
import { useFeatureLimits } from '@/hooks/use-feature-limits'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertTriangle, CheckCircle, XCircle } from 'lucide-react'

interface FeatureLimitExampleProps {
  module: FeatureModule
  currentCount: number
  onIncrement?: () => void
  onDecrement?: () => void
}

export function FeatureLimitExample({ 
  module, 
  currentCount, 
  onIncrement, 
  onDecrement 
}: FeatureLimitExampleProps) {
  const {
    canCreateWithCurrentCount,
    canCreateNow,
    getRemainingCountWithCurrent,
    getUsagePercentage,
    isApproachingLimit,
    isAtLimit,
    getLimit,
    loading
  } = useFeatureLimits()

  const limit = getLimit(module)
  const canCreate = canCreateWithCurrentCount(module, currentCount)
  const remainingCount = getRemainingCountWithCurrent(module, currentCount)
  const usagePercentage = getUsagePercentage(module, currentCount)
  const approachingLimit = isApproachingLimit(module, currentCount)
  const atLimit = isAtLimit(module, currentCount)

  if (loading) {
    return <div>Loading feature limits...</div>
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {module}
          {canCreate ? (
            <CheckCircle className="h-5 w-5 text-green-500" />
          ) : (
            <XCircle className="h-5 w-5 text-red-500" />
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current Usage */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span>Current: {currentCount}</span>
            <span>Limit: {limit || 'Unlimited'}</span>
          </div>
          {limit && (
            <Progress 
              value={usagePercentage} 
              className="h-2"
            />
          )}
          <div className="text-xs text-muted-foreground">
            {usagePercentage.toFixed(1)}% used
          </div>
        </div>

        {/* Status Messages */}
        {atLimit && (
          <Alert variant="destructive">
            <XCircle className="h-4 w-4" />
            <AlertDescription>
              You've reached your limit of {limit} {module.toLowerCase()}.
            </AlertDescription>
          </Alert>
        )}

        {approachingLimit && !atLimit && (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              You're approaching your limit. {remainingCount} remaining.
            </AlertDescription>
          </Alert>
        )}

        {/* Action Buttons */}
        <div className="flex gap-2">
          <Button
            onClick={onIncrement}
            disabled={!canCreate}
            size="sm"
          >
            Add {module.slice(0, -1)}
          </Button>
          <Button
            onClick={onDecrement}
            disabled={currentCount <= 0}
            variant="outline"
            size="sm"
          >
            Remove
          </Button>
        </div>

        {/* Debug Info */}
        <div className="text-xs text-muted-foreground space-y-1">
          <div>Can create: {canCreate ? 'Yes' : 'No'}</div>
          <div>Remaining: {remainingCount}</div>
          <div>Usage: {usagePercentage.toFixed(1)}%</div>
        </div>
      </CardContent>
    </Card>
  )
}

// Example usage component
export function FeatureLimitsDemo() {
  const [userCount, setUserCount] = useState(4)
  const [projectCount, setProjectCount] = useState(16)

  return (
    <div className="space-y-6 p-6">
      <h2 className="text-2xl font-bold">Feature Limits Demo</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FeatureLimitExample
          module={FeatureModule.USERS}
          currentCount={userCount}
          onIncrement={() => setUserCount(prev => prev + 1)}
          onDecrement={() => setUserCount(prev => Math.max(0, prev - 1))}
        />
        
        <FeatureLimitExample
          module={FeatureModule.PROJECTS}
          currentCount={projectCount}
          onIncrement={() => setProjectCount(prev => prev + 1)}
          onDecrement={() => setProjectCount(prev => Math.max(0, prev - 1))}
        />
      </div>
    </div>
  )
}
