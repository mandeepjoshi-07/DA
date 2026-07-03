import { useState, useCallback } from 'react';

interface CacheCleanerResult {
  success: boolean;
  message: string;
  details: {
    cachesCleared: boolean;
    serviceWorkersUnregistered: boolean;
    errors: string[];
  };
}

interface AvailabilityCheck {
  cachesAvailable: boolean;
  serviceWorkersAvailable: boolean;
  hasCaches: boolean;
  hasServiceWorkers: boolean;
}

export const useCacheCleaner = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [lastResult, setLastResult] = useState<CacheCleanerResult | null>(null);

  const clearAll = useCallback(async (): Promise<CacheCleanerResult> => {
    setIsLoading(true);
    setLastResult(null);

    try {
      // Import the cleaner dynamically
      const module: any = await import('@/lib/utils/clear-cache-and-sw');
      const CacheAndServiceWorkerCleaner = module.default || module.CacheAndServiceWorkerCleaner;
      
      const result = await CacheAndServiceWorkerCleaner.clearAll();
      setLastResult(result);
      return result;
    } catch (error) {
      const errorResult: CacheCleanerResult = {
        success: false,
        message: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        details: {
          cachesCleared: false,
          serviceWorkersUnregistered: false,
          errors: [error instanceof Error ? error.message : 'Unknown error']
        }
      };
      setLastResult(errorResult);
      return errorResult;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearCachesOnly = useCallback(async (): Promise<CacheCleanerResult> => {
    setIsLoading(true);
    setLastResult(null);

    try {
      const module: any = await import('@/lib/utils/clear-cache-and-sw');
      const CacheAndServiceWorkerCleaner = module.default || module.CacheAndServiceWorkerCleaner;
      
      const result = await CacheAndServiceWorkerCleaner.clearCachesOnly();
      setLastResult(result);
      return result;
    } catch (error) {
      const errorResult: CacheCleanerResult = {
        success: false,
        message: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        details: {
          cachesCleared: false,
          serviceWorkersUnregistered: false,
          errors: [error instanceof Error ? error.message : 'Unknown error']
        }
      };
      setLastResult(errorResult);
      return errorResult;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const unregisterServiceWorkersOnly = useCallback(async (): Promise<CacheCleanerResult> => {
    setIsLoading(true);
    setLastResult(null);

    try {
      const module: any = await import('@/lib/utils/clear-cache-and-sw');
      const CacheAndServiceWorkerCleaner = module.default || module.CacheAndServiceWorkerCleaner;
      
      const result = await CacheAndServiceWorkerCleaner.unregisterServiceWorkersOnly();
      setLastResult(result);
      return result;
    } catch (error) {
      const errorResult: CacheCleanerResult = {
        success: false,
        message: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        details: {
          cachesCleared: false,
          serviceWorkersUnregistered: false,
          errors: [error instanceof Error ? error.message : 'Unknown error']
        }
      };
      setLastResult(errorResult);
      return errorResult;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const checkAvailability = useCallback(async (): Promise<AvailabilityCheck> => {
    try {
      const module: any = await import('@/lib/utils/clear-cache-and-sw');
      const CacheAndServiceWorkerCleaner = module.default || module.CacheAndServiceWorkerCleaner;
      return await CacheAndServiceWorkerCleaner.checkAvailability();
    } catch (error) {
      console.error('Error checking availability:', error);
      return {
        cachesAvailable: false,
        serviceWorkersAvailable: false,
        hasCaches: false,
        hasServiceWorkers: false
      };
    }
  }, []);

  const clearAndReload = useCallback(async (delay = 1000): Promise<void> => {
    try {
      const module: any = await import('@/lib/utils/clear-cache-and-sw');
      const CacheAndServiceWorkerCleaner = module.default || module.CacheAndServiceWorkerCleaner;
      await CacheAndServiceWorkerCleaner.clearAndReload(delay);
    } catch (error) {
      console.error('Error clearing and reloading:', error);
    }
  }, []);

  return {
    isLoading,
    lastResult,
    clearAll,
    clearCachesOnly,
    unregisterServiceWorkersOnly,
    checkAvailability,
    clearAndReload
  };
};
