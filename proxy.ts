import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

const MAINTENANCE_MODE = process.env.MAINTENANCE_MODE === "true"

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Maintenance mode — rewrite everything to /under-maintenance
  if (MAINTENANCE_MODE && !pathname.startsWith("/under-maintenance") && !pathname.startsWith("/_next") && !pathname.includes(".") && !pathname.startsWith("/api/health")) {
    const url = request.nextUrl.clone()
    url.pathname = "/under-maintenance"
    return NextResponse.rewrite(url)
  }

  // Create response with security headers
  const response = NextResponse.next()

  // Add security headers to all responses
  response.headers.set('X-DNS-Prefetch-Control', 'off')
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.headers.set('X-XSS-Protection', '1; mode=block')
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self), payment=(), usb=(), magnetometer=(), gyroscope=()')

  // Add Content-Type headers for static assets that might be missing them
  if (pathname.endsWith('.webp')) {
    response.headers.set('Content-Type', 'image/webp')
  }
  if (pathname.endsWith('.woff2')) {
    response.headers.set('Content-Type', 'font/woff2')
  }
  if (pathname.endsWith('.css')) {
    response.headers.set('Content-Type', 'text/css')
  }
  if (pathname.endsWith('.js')) {
    response.headers.set('Content-Type', 'application/javascript')
  }
  if (pathname.endsWith('.ico')) {
    response.headers.set('Content-Type', 'image/x-icon')
  }
  if (pathname.includes('site.webmanifest')) {
    response.headers.set('Content-Type', 'application/manifest+json')
  }

  // Add HSTS in production
  if (process.env.NODE_ENV === 'production') {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload')
  }

  // Remove server information
  response.headers.delete('Server')
  response.headers.delete('X-Powered-By')

  // Skip proxy for API routes, static files, error pages, and other non-page routes
  if (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/favicon.ico') ||
    pathname.includes('.') ||
    pathname === '/access-denied' ||
    pathname === '/not-found' ||
    pathname === '/error'
  ) {
    return response
  }

  // Public routes that are accessible to everyone
  const publicRoutes = [
    '/',
    '/about',
    '/blog',
    '/careers',
    '/community',
    '/contact',
    '/docs',
    '/help',
    '/faq',
    '/privacy',
    '/terms',
    '/status',
    '/free-hvac-duct-size-calculator',
    '/free-hvac-duct-size-calculator'
  ]

  // Auth routes that are accessible to everyone
  const authRoutes = [
    '/auth/login',
    '/auth/register',
    '/auth/forgot-password',
    '/auth/reset-password',
    '/auth/verify-email',
    '/auth/verify-otp',
    '/auth/auto-login' // Allow auto-login page for impersonation
  ]



  // Check if current route is public, auth route, payment route, or onboarding route
  if (publicRoutes.includes(pathname) || authRoutes.some(route => pathname.startsWith(route))
    //  || pathname === onboardingRoute
  ) {
    // Special handling for root path - redirect authenticated users to their dashboard
    if (pathname === '/') {
      let token = request.cookies.get('authToken')?.value

      // Fallback to Authorization header if no cookie
      if (!token) {
        token = request.headers.get('authorization')?.replace('Bearer ', '')
      }

      if (token) {
        const getRoleFromToken = (jwt?: string): string | null => {
          if (!jwt) return null
          try {
            const base64Url = jwt.split('.')?.[1]
            if (!base64Url) return null
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
            const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
            const binary = atob(padded)
            const bytes = Uint8Array.from(binary, c => c.charCodeAt(0))
            const json = new TextDecoder().decode(bytes)
            const payload = JSON.parse(json)
            return payload?.role ?? null
          } catch {
            return null
          }
        }

        const role = getRoleFromToken(token)

        // Redirect based on role (normalize to lowercase)
        const normalizedRole = role?.toLowerCase() || ''
        if (normalizedRole === 'super-admin' || normalizedRole === 'super_admin') {
          return NextResponse.redirect(new URL('/super-admin/dashboard', request.url))
        } else if (normalizedRole === 'blogger') {
          return NextResponse.redirect(new URL('/blogger/blogs', request.url))
        } else if (normalizedRole === 'worker') {
          return NextResponse.redirect(new URL('/workers/dashboard', request.url))
        } else if (role) {
          return NextResponse.redirect(new URL('/dashboard', request.url))
        }
      }
    }

    return response
  }

  // For page navigation, primarily use cookies (set by client)
  // For API calls, use Authorization header
  let token = request.cookies.get('authToken')?.value

  // Fallback to Authorization header if no cookie (for API calls)
  if (!token) {
    token = request.headers.get('authorization')?.replace('Bearer ', '')
  }

  const isSuperAdminRoute = pathname.startsWith('/super-admin')
  const isBloggerRoute = pathname.startsWith('/blogger')
  const isDashboardRoute = pathname.startsWith('/dashboard')

  // Lightweight decode of JWT payload (no signature verification) for UI-only redirects
  // API routes must continue to enforce auth/roles server-side
  const getRoleFromToken = (jwt?: string): string | null => {
    if (!jwt) return null
    try {
      const base64Url = jwt.split('.')?.[1]
      if (!base64Url) return null
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
      const binary = atob(padded)
      const bytes = Uint8Array.from(binary, c => c.charCodeAt(0))
      const json = new TextDecoder().decode(bytes)
      const payload = JSON.parse(json)
      return payload?.role ?? null
    } catch {
      return null
    }
  }

  const role = getRoleFromToken(token)

  // If no token and trying to access protected routes, redirect to login
  if (!token && (isSuperAdminRoute || isBloggerRoute || isDashboardRoute)) {
    return NextResponse.redirect(new URL('/auth/login', request.url))
  }

  // Role-based access control
  if (token) {
    const normalizedRole = role?.toLowerCase() || ''

    // Super admin routes - only accessible to super-admin users
    if (isSuperAdminRoute && normalizedRole !== 'super-admin' && normalizedRole !== 'super_admin') {
      return NextResponse.redirect(new URL('/access-denied', request.url))
    }

    // Blogger routes - only accessible to blogger users
    if (isBloggerRoute && normalizedRole !== 'blogger') {
      return NextResponse.redirect(new URL('/access-denied', request.url))
    }

    // Dashboard routes - block workers and redirect them to workers dashboard
    if (isDashboardRoute && normalizedRole === 'worker') {
      return NextResponse.redirect(new URL('/workers/dashboard', request.url))
    }

    // Dashboard routes - accessible to all authenticated users (non-super-admin, non-blogger, non-worker)
    if (isDashboardRoute && (normalizedRole === 'super-admin' || normalizedRole === 'super_admin' || normalizedRole === 'blogger')) {
      if (normalizedRole === 'blogger') {
        return NextResponse.redirect(new URL('/blogger/blogs', request.url))
      }
      return NextResponse.redirect(new URL('/super-admin/dashboard', request.url))
    }

    // Payment status check for dashboard routes (non-super-admin users only)
    if (isDashboardRoute && role !== 'super-admin' && role !== 'super_admin') {
      // Check if user has pending payment by looking for pendingPayment flag in localStorage
      // Note: We'll handle this on client side through a component since proxy
      // should not make database calls for performance reasons

      // We'll add a header to indicate this is a protected route that needs payment check
      const response = NextResponse.next()
      response.headers.set('x-requires-payment-check', 'true')
      response.headers.set('x-requires-onboarding-check', 'true')

      // Continue to route - client-side component will handle payment checking
    }

    // If authenticated user tries to access auth pages (except logout), redirect to appropriate dashboard
    if (pathname.startsWith('/auth/') && pathname !== '/auth/logout') {
      const normalizedRole = role?.toLowerCase() || ''
      if (normalizedRole === 'super-admin' || normalizedRole === 'super_admin') {
        return NextResponse.redirect(new URL('/super-admin/dashboard', request.url))
      } else if (normalizedRole === 'blogger') {
        return NextResponse.redirect(new URL('/blogger/blogs', request.url))
      } else if (normalizedRole === 'worker') {
        return NextResponse.redirect(new URL('/workers/dashboard', request.url))
      } else {
        return NextResponse.redirect(new URL('/dashboard', request.url))
      }
    }
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - files with extensions (images, css, js, etc.)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',

    // Alternative: If you prefer to disable proxy for page navigation,
    // uncomment the line below and comment out the line above:
    // '/((?!api|_next/static|_next/image|favicon.ico|dashboard|super-admin).*)',
  ],
}
