// Razorpay cache and storage cleaner
export class RazorpayCacheCleaner {
  private static instance: RazorpayCacheCleaner
  private static readonly RAZORPAY_PREFIXES = [
    'razorpay',
    'rzp',
    'payment',
    'checkout',
    'order',
    'session'
  ]

  private constructor() { }

  static getInstance(): RazorpayCacheCleaner {
    if (!RazorpayCacheCleaner.instance) {
      RazorpayCacheCleaner.instance = new RazorpayCacheCleaner()
    }
    return RazorpayCacheCleaner.instance
  }


  // Clear Razorpay-related cookies
  clearCookies(): void {
    try {
      const cookies = document.cookie.split(';')
      const razorpayCookies: string[] = []

      cookies.forEach(cookie => {
        const cookieName = cookie.split('=')[0].trim()
        if (this.isRazorpayRelated(cookieName)) {
          razorpayCookies.push(cookieName)
        }
      })

      razorpayCookies.forEach(cookieName => {
        // Clear cookie by setting it to expire in the past
        document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`
        document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${window.location.hostname};`
        document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.${window.location.hostname};`
      })

    } catch (error) {
      console.error('Error clearing cookies:', error)
    }
  }

  // Clear Razorpay-related localStorage and sessionStorage keys
  clearStorage(): void {
    try {
      const lsKeys: string[] = []
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)
        if (key && this.isRazorpayRelated(key)) lsKeys.push(key)
      }
      lsKeys.forEach(k => localStorage.removeItem(k))

      const ssKeys: string[] = []
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i)
        if (key && this.isRazorpayRelated(key)) ssKeys.push(key)
      }
      ssKeys.forEach(k => sessionStorage.removeItem(k))
    } catch (error) {
      console.error('Error clearing storage:', error)
    }
  }

  // Clear browser cache for Razorpay-related resources
  clearCache(): void {
    try {
      // Clear service worker cache if available
      if ('caches' in window) {
        caches.keys().then(cacheNames => {
          cacheNames.forEach(cacheName => {
            if (this.isRazorpayRelated(cacheName)) {
              caches.delete(cacheName).then(() => {
                console.log(`Cleared cache: ${cacheName}`)
              })
            }
          })
        })
      }

      // Clear any cached Razorpay scripts
      const scripts = document.querySelectorAll('script[src*="razorpay"], script[src*="checkout"]')
      scripts.forEach(script => {
        if (script.parentNode) {
          script.parentNode.removeChild(script)
        }
      })
    } catch (error) {
      console.error('Error clearing cache:', error)
    }
  }

  // Clear all Razorpay-related data
  clearAll(): void {
    this.clearStorage()
    this.clearCookies()
    this.clearCache()

    // Clear any global Razorpay variables
    if (typeof window !== 'undefined') {
      try {
        delete (window as any).Razorpay
      } catch (error) {
        console.error('Error clearing global Razorpay variable:', error)
      }
    }
  }

  // Check if a key is Razorpay-related
  private isRazorpayRelated(key: string): boolean {
    const lowerKey = key.toLowerCase()
    return RazorpayCacheCleaner.RAZORPAY_PREFIXES.some(prefix =>
      lowerKey.includes(prefix)
    )
  }

  // Force reload Razorpay script
  async reloadRazorpayScript(): Promise<boolean> {
    try {
      // Clear existing script
      const existingScript = document.querySelector('script[src*="razorpay"]')
      if (existingScript && existingScript.parentNode) {
        existingScript.parentNode.removeChild(existingScript)
      }

      // Clear global Razorpay variable
      if (typeof window !== 'undefined') {
        delete (window as any).Razorpay
      }

      // Load fresh script
      return new Promise((resolve) => {
        const script = document.createElement('script')
        script.src = 'https://checkout.razorpay.com/v1/checkout.js'
        script.async = true
        script.defer = true

        script.onload = () => {
          console.log('🔄 Razorpay script reloaded successfully')
          resolve(true)
        }

        script.onerror = () => {
          console.error('❌ Failed to reload Razorpay script')
          resolve(false)
        }

        document.head.appendChild(script)
      })
    } catch (error) {
      console.error('Error reloading Razorpay script:', error)
      return false
    }
  }
}

// Export singleton instance and convenience functions
export const razorpayCacheCleaner = RazorpayCacheCleaner.getInstance()

export const clearRazorpayCache = () => razorpayCacheCleaner.clearAll()
export const clearRazorpayStorage = () => razorpayCacheCleaner.clearStorage()
export const reloadRazorpayScript = () => razorpayCacheCleaner.reloadRazorpayScript()
