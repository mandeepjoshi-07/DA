import { useRouter } from "next/navigation"
import { useCallback } from "react"

interface ApiError {
  response?: {
    status?: number
    data?: any
  }
  message?: string
}

export const useApiErrorHandler = () => {
  const router = useRouter()

  const handleError = useCallback((error: ApiError) => {
    const status = error.response?.status

    switch (status) {
      case 401:
        // Unauthorized - redirect to login
        localStorage.removeItem('authToken')
        router.push('/auth/login')
        break
        
      case 403:
        // Forbidden - redirect to access denied page
        router.push('/access-denied')
        break
        
      case 404:
        // Not found - redirect to 404 page
        router.push('/not-found')
        break
        
      case 500:
      case 502:
      case 503:
      case 504:
        // Server errors - could redirect to error page or show toast
        console.error('Server error:', error)
        break
        
      default:
        // Other errors - log and continue
        console.error('API error:', error)
        break
    }
  }, [router])

  return { handleError }
}
