// Google Analytics 4 Configuration and Utilities
export const GA4_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID
export const GA4_STREAM_ID = process.env.NEXT_PUBLIC_GA4_STREAM_ID

// Check if GA4 is enabled
export const isGA4Enabled = () => {
  return typeof window !== 'undefined' && GA4_MEASUREMENT_ID && GA4_MEASUREMENT_ID !== ''
}

// GA4 Event Types
export interface GA4Event {
  event_name: string
  event_category?: string
  event_label?: string
  value?: number
  custom_parameters?: Record<string, any>
}

// GA4 Page View Event
export interface GA4PageView {
  page_title: string
  page_location: string
  page_path?: string
  content_group1?: string // Section
  content_group2?: string // Category
  custom_parameters?: Record<string, any>
}

// GA4 E-commerce Events
export interface GA4PurchaseEvent {
  transaction_id: string
  value: number
  currency: string
  items: Array<{
    item_id: string
    item_name: string
    category: string
    quantity: number
    price: number
  }>
}

export interface GA4AddToCartEvent {
  currency: string
  value: number
  items: Array<{
    item_id: string
    item_name: string
    category: string
    quantity: number
    price: number
  }>
}

// GA4 User Properties
export interface GA4UserProperties {
  user_type?: string
  subscription_plan?: string
  company_size?: string
  industry?: string
  [key: string]: any
}

// Initialize GA4
export const initializeGA4 = () => {
  if (!isGA4Enabled()) {
    console.warn('GA4 is not enabled or measurement ID is missing')
    return false
  }

  // Load gtag script
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA4_MEASUREMENT_ID}`
  document.head.appendChild(script)

  // Initialize gtag
  window.dataLayer = window.dataLayer || []
  function gtag(...args: any[]) {
    window.dataLayer.push(args)
  }
  window.gtag = gtag

  gtag('js', new Date())
  gtag('config', GA4_MEASUREMENT_ID, {
    page_title: document.title,
    page_location: window.location.href,
    send_page_view: false, // We'll handle page views manually
  })

  return true
}

// Track Page View
export const trackPageView = (pageData: GA4PageView) => {
  if (!isGA4Enabled() || !window.gtag) return

  window.gtag('event', 'page_view', {
    page_title: pageData.page_title,
    page_location: pageData.page_location,
    page_path: pageData.page_path || window.location.pathname,
    content_group1: pageData.content_group1,
    content_group2: pageData.content_group2,
    ...pageData.custom_parameters,
  })
}

// Track Custom Event
export const trackEvent = (event: GA4Event) => {
  if (!isGA4Enabled() || !window.gtag) return

  window.gtag('event', event.event_name, {
    event_category: event.event_category,
    event_label: event.event_label,
    value: event.value,
    ...event.custom_parameters,
  })
}

// Track E-commerce Events
export const trackPurchase = (purchaseData: GA4PurchaseEvent) => {
  if (!isGA4Enabled() || !window.gtag) return

  window.gtag('event', 'purchase', {
    transaction_id: purchaseData.transaction_id,
    value: purchaseData.value,
    currency: purchaseData.currency,
    items: purchaseData.items,
  })
}

export const trackAddToCart = (cartData: GA4AddToCartEvent) => {
  if (!isGA4Enabled() || !window.gtag) return

  window.gtag('event', 'add_to_cart', {
    currency: cartData.currency,
    value: cartData.value,
    items: cartData.items,
  })
}

export const trackRemoveFromCart = (cartData: GA4AddToCartEvent) => {
  if (!isGA4Enabled() || !window.gtag) return

  window.gtag('event', 'remove_from_cart', {
    currency: cartData.currency,
    value: cartData.value,
    items: cartData.items,
  })
}

// Track User Engagement
export const trackButtonClick = (buttonName: string, location?: string) => {
  trackEvent({
    event_name: 'button_click',
    event_category: 'engagement',
    event_label: buttonName,
    custom_parameters: {
      button_location: location || 'unknown',
    },
  })
}

export const trackFormSubmit = (formName: string, success: boolean = true) => {
  trackEvent({
    event_name: 'form_submit',
    event_category: 'engagement',
    event_label: formName,
    custom_parameters: {
      form_success: success,
    },
  })
}

export const trackSearch = (searchTerm: string, resultsCount?: number) => {
  trackEvent({
    event_name: 'search',
    event_category: 'engagement',
    event_label: searchTerm,
    custom_parameters: {
      search_term: searchTerm,
      results_count: resultsCount,
    },
  })
}

// Track User Properties
export const setUserProperties = (properties: GA4UserProperties) => {
  if (!isGA4Enabled() || !window.gtag) return

  window.gtag('config', GA4_MEASUREMENT_ID, {
    user_properties: properties,
  })
}

// Track User ID
export const setUserId = (userId: string) => {
  if (!isGA4Enabled() || !window.gtag) return

  window.gtag('config', GA4_MEASUREMENT_ID, {
    user_id: userId,
  })
}

// Track Conversion Events
export const trackSignUp = (method: string = 'email') => {
  trackEvent({
    event_name: 'sign_up',
    event_category: 'engagement',
    custom_parameters: {
      method,
    },
  })
}

export const trackLogin = (method: string = 'email') => {
  trackEvent({
    event_name: 'login',
    event_category: 'engagement',
    custom_parameters: {
      method,
    },
  })
}

export const trackSubscription = (planName: string, value: number, currency: string = 'USD') => {
  trackEvent({
    event_name: 'subscribe',
    event_category: 'ecommerce',
    value,
    custom_parameters: {
      plan_name: planName,
      currency,
    },
  })
}

// Track Error Events
export const trackError = (errorMessage: string, errorLocation: string, fatal: boolean = false) => {
  trackEvent({
    event_name: 'exception',
    event_category: 'error',
    custom_parameters: {
      description: errorMessage,
      fatal,
      error_location: errorLocation,
    },
  })
}

// Track Performance
export const trackTiming = (name: string, value: number, category: string = 'performance') => {
  trackEvent({
    event_name: 'timing_complete',
    event_category: category,
    event_label: name,
    value,
  })
}

// Utility function to get current page data
export const getCurrentPageData = (): GA4PageView => {
  return {
    page_title: document.title,
    page_location: window.location.href,
    page_path: window.location.pathname,
  }
}

// Declare global gtag function
declare global {
  interface Window {
    dataLayer: any[]
    gtag: (...args: any[]) => void
  }
}
