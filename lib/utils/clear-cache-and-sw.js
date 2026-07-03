/**
 * Clear Cache and Service Workers Utility
 * 
 * This utility removes all caches and unregisters all service workers
 * from the client browser. It only runs if caches and service workers are available.
 */

class CacheAndServiceWorkerCleaner {
  /**
   * Clear all caches and unregister all service workers
   * @returns {Promise<{success: boolean, message: string, details: any}>}
   */
  static async clearAll() {
    const result = {
      success: false,
      message: '',
      details: {
        cachesCleared: false,
        serviceWorkersUnregistered: false,
        errors: []
      }
    };

    try {
      // Check if caches API is available
      if ('caches' in window) {
        console.log('🗑️ Clearing all caches...');
        const cacheNames = await caches.keys();

        if (cacheNames.length > 0) {
          await Promise.all(
            cacheNames.map(cacheName => {
              console.log(`🗑️ Deleting cache: ${cacheName}`);
              return caches.delete(cacheName);
            })
          );
          result.details.cachesCleared = true;
          console.log(`✅ Cleared ${cacheNames.length} caches`);
        } else {
          console.log('ℹ️ No caches found to clear');
        }
      } else {
        console.log('ℹ️ Cache API not available');
      }

      // Check if service workers are available
      if ('serviceWorker' in navigator) {
        console.log('🗑️ Unregistering all service workers...');

        // Get all service worker registrations
        const registrations = await navigator.serviceWorker.getRegistrations();

        if (registrations.length > 0) {
          await Promise.all(
            registrations.map(async (registration) => {
              console.log(`🗑️ Unregistering service worker: ${registration.scope}`);
              return registration.unregister();
            })
          );
          result.details.serviceWorkersUnregistered = true;
          console.log(`✅ Unregistered ${registrations.length} service workers`);
        } else {
          console.log('ℹ️ No service workers found to unregister');
        }
      } else {
        console.log('ℹ️ Service Worker API not available');
      }

      // Note: localStorage and sessionStorage are NOT cleared to preserve user data
      // This includes Firebase push notification tokens and user preferences
      console.log('ℹ️ Preserving localStorage and sessionStorage (user data, Firebase tokens, etc.)');



      // Clear IndexedDB if available
      if ('indexedDB' in window) {
        try {
          // Get all databases and delete them
          const databases = await indexedDB.databases();
          await Promise.all(
            databases.map(db => {
              return new Promise((resolve, reject) => {
                const deleteReq = indexedDB.deleteDatabase(db.name);
                deleteReq.onsuccess = () => resolve();
                deleteReq.onerror = () => reject(deleteReq.error);
              });
            })
          );
          console.log('✅ Cleared IndexedDB');
        } catch (error) {
          console.warn('⚠️ Could not clear IndexedDB:', error);
          result.details.errors.push(`IndexedDB clear error: ${error.message}`);
        }
      }

      result.success = true;
      result.message = 'Cache and service workers cleared successfully';

    } catch (error) {
      console.error('❌ Error clearing cache and service workers:', error);
      result.details.errors.push(`Main error: ${error.message}`);
      result.message = 'Error occurred while clearing cache and service workers';
    }

    return result;
  }

  /**
   * Clear only caches (not service workers)
   * @returns {Promise<{success: boolean, message: string, details: any}>}
   */
  static async clearCachesOnly() {
    const result = {
      success: false,
      message: '',
      details: {
        cachesCleared: false,
        errors: []
      }
    };

    try {
      if ('caches' in window) {
        const cacheNames = await caches.keys();

        if (cacheNames.length > 0) {
          await Promise.all(
            cacheNames.map(cacheName => caches.delete(cacheName))
          );
          result.details.cachesCleared = true;
          result.success = true;
          result.message = `Cleared ${cacheNames.length} caches`;
        } else {
          result.success = true;
          result.message = 'No caches found to clear';
        }
      } else {
        result.message = 'Cache API not available';
      }
    } catch (error) {
      result.details.errors.push(error.message);
      result.message = 'Error clearing caches';
    }

    return result;
  }

  /**
   * Unregister only service workers (not caches)
   * @returns {Promise<{success: boolean, message: string, details: any}>}
   */
  static async unregisterServiceWorkersOnly() {
    const result = {
      success: false,
      message: '',
      details: {
        serviceWorkersUnregistered: false,
        errors: []
      }
    };

    try {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();

        if (registrations.length > 0) {
          await Promise.all(
            registrations.map(registration => registration.unregister())
          );
          result.details.serviceWorkersUnregistered = true;
          result.success = true;
          result.message = `Unregistered ${registrations.length} service workers`;
        } else {
          result.success = true;
          result.message = 'No service workers found to unregister';
        }
      } else {
        result.message = 'Service Worker API not available';
      }
    } catch (error) {
      result.details.errors.push(error.message);
      result.message = 'Error unregistering service workers';
    }

    return result;
  }

  /**
   * Check if caches or service workers are available
   * @returns {Promise<{cachesAvailable: boolean, serviceWorkersAvailable: boolean, hasCaches: boolean, hasServiceWorkers: boolean}>}
   */
  static async checkAvailability() {
    const result = {
      cachesAvailable: 'caches' in window,
      serviceWorkersAvailable: 'serviceWorker' in navigator,
      hasCaches: false,
      hasServiceWorkers: false
    };

    try {
      if (result.cachesAvailable) {
        const cacheNames = await caches.keys();
        result.hasCaches = cacheNames.length > 0;
      }

      if (result.serviceWorkersAvailable) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        result.hasServiceWorkers = registrations.length > 0;
      }
    } catch (error) {
      console.warn('Error checking availability:', error);
    }

    return result;
  }

  /**
   * Force reload the page after clearing cache and service workers
   * @param {number} delay - Delay in milliseconds before reload (default: 1000)
   */
  static async clearAndReload(delay = 1000) {
    const result = await this.clearAll();

    if (result.success) {
      console.log('✅ Cache and service workers cleared. Reloading page...');
      setTimeout(() => {
        window.location.reload();
      }, delay);
    } else {
      console.error('❌ Failed to clear cache and service workers:', result.message);
    }
  }
}

// Export for use in modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CacheAndServiceWorkerCleaner;
}

// Make available globally
if (typeof window !== 'undefined') {
  window.CacheAndServiceWorkerCleaner = CacheAndServiceWorkerCleaner;
}

// Auto-clear function that can be called directly
window.clearAllCacheAndSW = async function () {
  console.log('🚀 Starting cache and service worker cleanup...');
  const result = await CacheAndServiceWorkerCleaner.clearAll();

  if (result.success) {
    console.log('✅ Cleanup completed successfully:', result.message);
    console.log('📊 Details:', result.details);
  } else {
    console.error('❌ Cleanup failed:', result.message);
    console.error('📊 Details:', result.details);
  }

  return result;
};

// Quick clear and reload function
window.clearCacheAndReload = function () {
  CacheAndServiceWorkerCleaner.clearAndReload();
};
