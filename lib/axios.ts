import axios, { type AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios"
import { showErrorToast, showSuccessToast } from "@/lib/utils/toast"

// Enhanced error types
export interface EnhancedAxiosError extends AxiosError {
  errorType?: 'timeout' | 'validation' | 'authentication' | 'authorization' | 'not_found' | 'conflict' | 'server' | 'network' | 'unknown'
  userMessage?: string
  validationDetails?: Array<{ field: string; message: string; code?: string }>
  isTimeout?: boolean
}

// Utility functions for error handling
export const isAxiosError = (error: any): error is EnhancedAxiosError => {
  return error?.isAxiosError === true
}

export const getErrorType = (error: any): string => {
  return error?.errorType || 'unknown'
}

export const getUserMessage = (error: any): string => {
  return error?.userMessage || 'An unexpected error occurred'
}

export const isValidationError = (error: any): boolean => {
  return getErrorType(error) === 'validation' && error?.validationDetails
}

export const getValidationDetails = (error: any): Array<{ field: string; message: string; code?: string }> => {
  return error?.validationDetails || []
}

// Helper function to create requests with suppressed error toasts
export const createSilentRequest = (config: any) => {
  return {
    ...config,
    suppressErrorToast: true
  }
}

// Helper function to check if an error should be handled silently
export const shouldSuppressError = (error: any): boolean => {
  return error?.config?.suppressErrorToast === true
}

// Guard: only one 401 redirect fires across concurrent requests
let redirecting401 = false

// In browser: always use current origin so www vs non-www never causes CORS (same-origin).
// On server (SSR): use env so server-side requests can target the API host.
const getBaseURL = () =>
  typeof window !== "undefined" ? window.location.origin : (process.env.NEXT_PUBLIC_API_URL || "")

// Create axios instance with default config
const api = axios.create({
  baseURL: getBaseURL(),
  timeout: 30000, // Increased to 30 seconds for better user experience
  headers: {
    "Content-Type": "application/json",
  },
})

const actualBaseURL = getBaseURL()
// console.log("API Configuration:", {
//   baseURL: actualBaseURL,
//   envVar: process.env.NEXT_PUBLIC_API_URL || "Not set",
//   timeout: 30000,
//   isClient: typeof window !== 'undefined'
// })

// Request interceptor
// Allow callers to suppress global error toasts per-request and enable success toasts
declare module 'axios' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface InternalAxiosRequestConfig<D = any> {
    suppressErrorToast?: boolean
    showSuccessToast?: boolean // Opt-in to show success toasts from response interceptor
  }
}

api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Check if baseURL is configured
    if (!config.baseURL) {
      console.error("API baseURL is not configured. Please set NEXT_PUBLIC_API_URL environment variable.")
    }

    // If FormData is being sent, remove Content-Type header so axios can set it automatically with boundary
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type']
    }

    // Don't add Authorization header for logout requests
    if (config.url?.includes('/auth/logout')) {
      console.log("Logout request detected, skipping Authorization header")
      return config
    }

    // Get token from localStorage and add to Authorization header
    const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    console.error("Request interceptor error:", error)
    return Promise.reject(error)
  },
)

// Response interceptor
api.interceptors.response.use(
  (response: AxiosResponse) => {
    // Optionally show success toast if enabled and response has success message
    const config = response.config as InternalAxiosRequestConfig
    if (config?.showSuccessToast && response.data) {
      const data = response.data as { success?: boolean; message?: string }
      // Only show toast if explicitly successful and has a message
      if (data.success === true && data.message) {
        showSuccessToast(data.message)
      }
    }
    return response
  },
  async (error: any) => {
    // Silently pass through AbortController cancellations — they are intentional
    // (e.g. stale request cleanup) and should never log or show a toast.
    if (error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
      return Promise.reject(error)
    }

    const status = error?.response?.status as number | undefined
    const data = error?.response?.data as {
      message?: string;
      error?: string;
      details?: Array<{ field: string; message: string; code?: string }>;
      success?: boolean;
    } | undefined

    // Handle timeout errors specifically
    if (error.code === 'ECONNABORTED' || (typeof error.message === 'string' && error.message.includes('timeout'))) {
      error.isTimeout = true
    }

    // Enhanced error categorization
    let errorType = 'unknown'
    let message = ''
    let shouldShowToast = true

    // Determine error type and message
    if (error.isTimeout) {
      errorType = 'timeout'
      message = 'Request timed out. Please try again.'
    } else if (status === 400) {
      errorType = 'validation'
      if (data?.details && Array.isArray(data.details)) {
        // Validation errors - let components handle these
        message = data.message || 'Validation failed'
        shouldShowToast = false // Let components handle validation errors with field-specific messages
      } else {
        message = data?.message || data?.error || 'Bad request. Please check your input.'
      }
    } else if (status === 401) {
      errorType = 'authentication'
      message = 'Your session has expired. Please sign in again.'
    } else if (status === 403) {
      errorType = 'authorization'
      message = 'You do not have permission to perform this action.'
    } else if (status === 404) {
      errorType = 'not_found'
      message = 'Requested resource was not found.'
    } else if (status === 409) {
      errorType = 'conflict'
      message = data?.message || data?.error || 'Operation could not be completed due to a conflict.'
    } else if (status === 422) {
      errorType = 'validation'
      message = data?.message || 'Invalid data provided.'
    } else if (status && status >= 500) {
      errorType = 'server'
      message = 'A server error occurred. Please try again later.'
    } else if (error.request) {
      errorType = 'network'
      message = 'Network error. Please check your connection and try again.'
    } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
      errorType = 'network'
      message = 'Unable to connect to server. Please check your internet connection.'
    } else {
      errorType = 'unknown'
      message = data?.message || data?.error || error?.message || 'An unexpected error occurred.'
    }

    // Add error metadata to the error object
    error.errorType = errorType
    error.userMessage = message
    error.validationDetails = data?.details

    // Show toast unless suppressed or it's a validation error (handled by components)
    const config = error?.config as any
    const headerSuppressed = config?.headers?.['X-Suppress-Error-Toast'] === 'true'
    const shouldToast = !config?.suppressErrorToast && !config?.silent && !headerSuppressed && shouldShowToast

    // Additional check: Don't show toast for validation errors as they're handled by components
    const isValidationError = status === 400 && (errorType === 'validation' || errorType === 'client')
    const isFormValidationError = data?.details && Array.isArray(data.details) // Zod validation errors
    const shouldSuppressValidationToast = isValidationError || isFormValidationError

    if (shouldToast && !shouldSuppressValidationToast) {
      // Add context to error message
      const url = error?.config?.url || 'Unknown endpoint'
      const method = error?.config?.method?.toUpperCase() || 'REQUEST'
      const contextMessage = `${message}`

      // Use showErrorToast utility which automatically prevents duplicates
      showErrorToast(contextMessage, {
        duration: errorType === 'server' ? 8000 : 5000, // Longer duration for server errors
      })
    }

    // Handle specific error types
    // if (status === 401 && typeof window !== 'undefined') {
    //   // Don't redirect if this is a login request - let the component handle the error
    //   const isLoginRequest = error?.config?.url?.includes('/auth/login') || error?.config?.url?.includes('/workers/auth/login')

    //   if (!isLoginRequest) {
    //     localStorage.removeItem('authToken')
    //     // Redirect to login after a short delay to show the error message
    //     setTimeout(() => {
    //       window.location.href = '/auth/login'
    //     }, 2000)
    //   }
    // }

    if (status === 401 && typeof window !== 'undefined') {
      const isAuthEndpoint =
        error?.config?.url?.includes('/auth/login') ||
        error?.config?.url?.includes('/auth/adminlogin') ||
        error?.config?.url?.includes('/workers/auth/login')

      if (isAuthEndpoint) {
        // Login endpoints failed — let the component handle the error, don't redirect
        return Promise.reject(error)
      }

      // Any other 401 — clear all auth state and redirect to login
      localStorage.removeItem('authToken')
      localStorage.removeItem('user')
      if (!redirecting401) {
        redirecting401 = true
        setTimeout(() => {
          window.location.href = '/auth/login?logout=true'
          redirecting401 = false
        }, 500)
      }
      return Promise.reject(error)
    }

   

    // Log detailed error information for debugging
    console.error('Axios Error Details:', {
      url: error?.config?.url,
      method: error?.config?.method,
      status,
      errorType,
      message,
      data,
      originalError: error?.message,
      code: error?.code,
      request: error?.request ? 'Present' : 'Not present',
      response: error?.response ? 'Present' : 'Not present',
      timestamp: new Date().toISOString(),
      // Additional debugging info
      errorObject: error,
      errorString: String(error),
      errorKeys: error ? Object.keys(error) : []
    })

    return Promise.reject(error)
  },
)

export default api
