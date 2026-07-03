'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Trash2, RefreshCw, CheckCircle, XCircle, Info } from 'lucide-react';
import { useCacheCleaner } from '@/hooks/use-cache-cleaner';

interface CacheCleanerProps {
  showDetails?: boolean;
  showAvailability?: boolean;
  onClearComplete?: (success: boolean, message: string) => void;
}

export const CacheCleaner: React.FC<CacheCleanerProps> = ({
  showDetails = true,
  showAvailability = true,
  onClearComplete
}) => {
  const {
    isLoading,
    lastResult,
    clearAll,
    clearCachesOnly,
    unregisterServiceWorkersOnly,
    checkAvailability,
    clearAndReload
  } = useCacheCleaner();

  const [availability, setAvailability] = useState<{
    cachesAvailable: boolean;
    serviceWorkersAvailable: boolean;
    hasCaches: boolean;
    hasServiceWorkers: boolean;
  } | null>(null);

  // Check availability on component mount
  useEffect(() => {
    const checkAvail = async () => {
      const avail = await checkAvailability();
      setAvailability(avail);
    };
    checkAvail();
  }, [checkAvailability]);

  const handleClearAll = async () => {
    const result = await clearAll();
    onClearComplete?.(result.success, result.message);
  };

  const handleClearCachesOnly = async () => {
    const result = await clearCachesOnly();
    onClearComplete?.(result.success, result.message);
  };

  const handleUnregisterServiceWorkersOnly = async () => {
    const result = await unregisterServiceWorkersOnly();
    onClearComplete?.(result.success, result.message);
  };

  const handleClearAndReload = async () => {
    await clearAndReload();
  };

  const getStatusIcon = (success: boolean) => {
    return success ? (
      <CheckCircle className="h-4 w-4 text-green-500" />
    ) : (
      <XCircle className="h-4 w-4 text-red-500" />
    );
  };

  const getStatusBadge = (success: boolean) => {
    return (
      <Badge variant={success ? "default" : "destructive"}>
        {success ? "Success" : "Failed"}
      </Badge>
    );
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Trash2 className="h-5 w-5" />
          Cache & Service Worker Cleaner
        </CardTitle>
        <CardDescription>
          Clear browser caches and unregister service workers to resolve caching issues. 
          User data (localStorage/sessionStorage) and Firebase push notification tokens are preserved.
        </CardDescription>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Availability Status */}
        {showAvailability && availability && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium flex items-center gap-2">
              <Info className="h-4 w-4" />
              Browser Support Status
            </h4>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="flex items-center justify-between">
                <span>Cache API:</span>
                <Badge variant={availability.cachesAvailable ? "default" : "secondary"}>
                  {availability.cachesAvailable ? "Available" : "Not Available"}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>Service Workers:</span>
                <Badge variant={availability.serviceWorkersAvailable ? "default" : "secondary"}>
                  {availability.serviceWorkersAvailable ? "Available" : "Not Available"}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>Has Caches:</span>
                <Badge variant={availability.hasCaches ? "destructive" : "secondary"}>
                  {availability.hasCaches ? "Yes" : "No"}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>Has Service Workers:</span>
                <Badge variant={availability.hasServiceWorkers ? "destructive" : "secondary"}>
                  {availability.hasServiceWorkers ? "Yes" : "No"}
                </Badge>
              </div>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Button
            onClick={handleClearAll}
            disabled={isLoading}
            className="w-full"
            variant="destructive"
          >
            {isLoading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="mr-2 h-4 w-4" />
            )}
            Clear All
          </Button>
          
          <Button
            onClick={handleClearAndReload}
            disabled={isLoading}
            className="w-full"
            variant="outline"
          >
            {isLoading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-2 h-4 w-4" />
            )}
            Clear & Reload
          </Button>
        </div>

        {/* Individual Clear Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Button
            onClick={handleClearCachesOnly}
            disabled={isLoading || !availability?.cachesAvailable}
            variant="outline"
            size="sm"
          >
            Clear Caches Only
          </Button>
          
          <Button
            onClick={handleUnregisterServiceWorkersOnly}
            disabled={isLoading || !availability?.serviceWorkersAvailable}
            variant="outline"
            size="sm"
          >
            Unregister SW Only
          </Button>
        </div>

        {/* Results */}
        {showDetails && lastResult && (
          <Alert className={lastResult.success ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}>
            <div className="flex items-start gap-2">
              {getStatusIcon(lastResult.success)}
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className="font-medium">Clear Operation Result</span>
                  {getStatusBadge(lastResult.success)}
                </div>
                <AlertDescription className="text-sm">
                  {lastResult.message}
                </AlertDescription>
                
                {lastResult.details && (
                  <div className="mt-2 space-y-1 text-xs">
                    <div className="flex items-center gap-2">
                      <span>Caches Cleared:</span>
                      <Badge variant={lastResult.details.cachesCleared ? "default" : "secondary"}>
                        {lastResult.details.cachesCleared ? "Yes" : "No"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>Service Workers Unregistered:</span>
                      <Badge variant={lastResult.details.serviceWorkersUnregistered ? "default" : "secondary"}>
                        {lastResult.details.serviceWorkersUnregistered ? "Yes" : "No"}
                      </Badge>
                    </div>
                    
                    {lastResult.details.errors.length > 0 && (
                      <div className="mt-2">
                        <span className="font-medium text-red-600">Errors:</span>
                        <ul className="list-disc list-inside text-red-600">
                          {lastResult.details.errors.map((error, index) => (
                            <li key={index}>{error}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
};

export default CacheCleaner;
