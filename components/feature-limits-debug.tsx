"use client"

import { useFeatureLimits } from "@/hooks/use-feature-limits"
import { FeatureModule } from "@/lib/enums/feature-module"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function FeatureLimitsDebug() {
  const { 
    featureLimits, 
    loading, 
    error, 
    canCreate, 
    getCurrentCount, 
    getLimit 
  } = useFeatureLimits()

  if (loading) {
    return <div>Loading feature limits...</div>
  }

  if (error) {
    return <div className="text-red-500">Error: {error}</div>
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Feature Limits Debug</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <h3 className="font-semibold">Raw Limits:</h3>
          <pre className="text-xs bg-gray-100 p-2 rounded">
            {JSON.stringify(featureLimits, null, 2)}
          </pre>
        </div>
        
        <div>
          <h3 className="font-semibold">Projects:</h3>
          <p>Can Create: {canCreate(FeatureModule.PROJECTS) ? 'Yes' : 'No'}</p>
          <p>Current: {getCurrentCount(FeatureModule.PROJECTS)}</p>
          <p>Limit: {getLimit(FeatureModule.PROJECTS) ?? 'No limit'}</p>
        </div>
        
        <div>
          <h3 className="font-semibold">Users:</h3>
          <p>Can Create: {canCreate(FeatureModule.USERS) ? 'Yes' : 'No'}</p>
          <p>Current: {getCurrentCount(FeatureModule.USERS)}</p>
          <p>Limit: {getLimit(FeatureModule.USERS) ?? 'No limit'}</p>
        </div>
      </CardContent>
    </Card>
  )
}
