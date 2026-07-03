import { clearRazorpayCache } from './razorpay-cache-cleaner'

class RazorpayScriptLoader {
  private static instance: RazorpayScriptLoader
  private scriptLoaded = false
  private scriptLoading = false
  private loadPromise: Promise<boolean> | null = null

  private constructor() {}

  static getInstance(): RazorpayScriptLoader {
    if (!RazorpayScriptLoader.instance) {
      RazorpayScriptLoader.instance = new RazorpayScriptLoader()
    }
    return RazorpayScriptLoader.instance
  }

  async loadScript(forceReload: boolean = false): Promise<boolean> {
    if (forceReload) {
      clearRazorpayCache()
      this.scriptLoaded = false
      this.scriptLoading = false
      this.loadPromise = null
    }

    // While a load is in progress, return the existing promise to prevent duplicate script tags
    if (this.loadPromise && this.scriptLoading) {
      return this.loadPromise
    }

    // Script was previously loaded — but verify window.Razorpay is still present.
    // The cache cleaner can delete window.Razorpay, so we must re-check here.
    if (this.scriptLoaded && !forceReload) {
      if (typeof window !== 'undefined' && (window as any).Razorpay) {
        return true
      }
      // window.Razorpay was cleared externally — reset and fall through to reload
      this.scriptLoaded = false
      this.loadPromise = null
    }

    // Check if the script tag is already in the DOM (e.g. added by another module)
    if (
      !forceReload &&
      typeof document !== 'undefined' &&
      document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]')
    ) {
      this.scriptLoaded = true
      return true
    }

    this.loadPromise = new Promise((resolve) => {
      this.scriptLoading = true

      const script = document.createElement('script')
      script.src = forceReload
        ? `https://checkout.razorpay.com/v1/checkout.js?t=${Date.now()}`
        : 'https://checkout.razorpay.com/v1/checkout.js'
      script.async = true

      script.onload = () => {
        this.scriptLoaded = true
        this.scriptLoading = false
        this.loadPromise = null // allow future calls to use the fast path
        resolve(true)
      }

      script.onerror = () => {
        this.scriptLoading = false
        this.scriptLoaded = false
        this.loadPromise = null // allow retry on next call
        console.error('Failed to load Razorpay checkout script')
        resolve(false)
      }

      document.head.appendChild(script)
    })

    return this.loadPromise
  }

  isLoaded(): boolean {
    return this.scriptLoaded && typeof window !== 'undefined' && !!(window as any).Razorpay
  }

  isLoading(): boolean {
    return this.scriptLoading
  }

  getRazorpay(): any {
    if (typeof window !== 'undefined' && (window as any).Razorpay) {
      return (window as any).Razorpay
    }
    // window.Razorpay gone — reset so next loadScript() reloads properly
    this.scriptLoaded = false
    this.loadPromise = null
    return null
  }
}

export const razorpayScriptLoader = RazorpayScriptLoader.getInstance()

export const loadRazorpayScript = (forceReload = false) => razorpayScriptLoader.loadScript(forceReload)
export const isRazorpayLoaded = () => razorpayScriptLoader.isLoaded()
export const getRazorpay = () => razorpayScriptLoader.getRazorpay()

export { clearRazorpayCache, clearRazorpayStorage, reloadRazorpayScript } from './razorpay-cache-cleaner'
