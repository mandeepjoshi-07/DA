import { NextResponse } from "next/server"

/**
 * Cookie utility functions for secure cookie management
 */

/**
 * Clear all authentication-related cookies from a response
 * @param response - NextResponse object to modify
 * @param additionalCookies - Additional cookie names to clear
 */
export function clearAuthCookies(response: NextResponse, additionalCookies: string[] = []) {
  // Standard authentication cookies that should be cleared
  const authCookieNames = [
    'auth-token',
    'user-session', 
    'refresh-token',
    'access-token',
    'id-token',
    'session-token',
    'csrf-token',
    'jwt-token',
    ...additionalCookies
  ]

  // Clear each cookie with secure settings
  authCookieNames.forEach(name => {
    response.cookies.set(name, '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 0, // Immediately expire
      path: '/',
      // Set expires in the past for additional compatibility
      expires: new Date(0)
    })
  })

  // Log cookie clearing for security monitoring
  if (process.env.NODE_ENV === 'development') {
    console.log('🍪 Cleared authentication cookies:', authCookieNames)
  }
}

/**
 * Set secure authentication cookie
 * @param response - NextResponse object to modify
 * @param name - Cookie name
 * @param value - Cookie value
 * @param options - Additional cookie options
 */
export function setSecureCookie(
  response: NextResponse,
  name: string,
  value: string,
  options: {
    maxAge?: number
    path?: string
    domain?: string
  } = {}
) {
  response.cookies.set(name, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: options.maxAge || 60 * 60 * 24 * 7, // 7 days default
    ...options
  })
}

/**
 * Get cookie value from request
 * @param request - NextRequest object
 * @param name - Cookie name
 * @returns Cookie value or undefined
 */
export function getCookie(request: Request, name: string): string | undefined {
  const cookies = request.headers.get('cookie')
  if (!cookies) return undefined

  const cookieArray = cookies.split(';').map(cookie => cookie.trim())
  const foundCookie = cookieArray.find(cookie => cookie.startsWith(`${name}=`))
  
  return foundCookie ? foundCookie.split('=')[1] : undefined
}

/**
 * Check if user has valid authentication cookies
 * @param request - NextRequest object
 * @returns True if auth cookies are present
 */
export function hasAuthCookies(request: Request): boolean {
  const authCookieNames = ['auth-token', 'user-session', 'jwt-token']
  const cookies = request.headers.get('cookie') || ''
  
  return authCookieNames.some(name => cookies.includes(`${name}=`))
}

/**
 * Create a response with cleared cookies and error message
 * @param status - HTTP status code
 * @param message - Error message
 * @param additionalData - Additional response data
 * @returns NextResponse with cleared cookies
 */
export function createAuthErrorResponse(
  status: number,
  message: string,
  additionalData: Record<string, any> = {}
): NextResponse {
  const response = NextResponse.json({
    success: false,
    error: message,
    clearAuth: true,
    ...additionalData
  }, { status })

  // Clear authentication cookies
  clearAuthCookies(response)

  return response
}
