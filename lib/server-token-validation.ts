import { NextRequest, NextResponse } from "next/server"
import jwt from "jsonwebtoken"
import { clearAuthCookies } from "./cookie-utils"

/**
 * Server-side token validation middleware
 * Automatically clears cookies when tokens are invalid or expired
 */

interface TokenValidationResult {
  isValid: boolean;
  isExpired: boolean;
  isInvalid: boolean;
  error?: string;
  payload?: any;
}

interface ServerAuthMiddlewareOptions {
  secretKey?: string;
  algorithms?: string[];
  skipPaths?: string[];
  cookieNames?: string[];
}

/**
 * Validate JWT token on server side
 */
export function validateServerToken(token: string, options: ServerAuthMiddlewareOptions = {}): TokenValidationResult {
  const {
    secretKey = process.env.JWT_SECRET || options.secretKey || 'your-secret-key',
    algorithms = options.algorithms || ['HS256']
  } = options;

  try {
    if (!token) {
      return {
        isValid: false,
        isExpired: false,
        isInvalid: true,
        error: 'No token provided'
      };
    }

    // Decode token without verification first
    const decoded = jwt.decode(token) as any;
    
    if (!decoded || typeof decoded !== 'object') {
      return {
        isValid: false,
        isExpired: false,
        isInvalid: true,
        error: 'Invalid token structure'
      };
    }

    // Check if token is expired
    const now = Math.floor(Date.now() / 1000);
    const isExpired = decoded.exp < now;

    if (isExpired) {
      return {
        isValid: false,
        isExpired: true,
        isInvalid: false,
        error: 'Token has expired',
        payload: decoded
      };
    }

    // Verify token signature
    const verified = jwt.verify(token, secretKey, { algorithms }) as any;
    
    if (!verified || typeof verified !== 'object') {
      return {
        isValid: false,
        isExpired: false,
        isInvalid: true,
        error: 'Invalid token signature',
        payload: decoded
      };
    }

    // Additional validation checks
    const checks = {
      hasId: !!verified.id,
      hasEmail: !!verified.email,
      hasRole: !!verified.role,
      hasCompanyId: !!verified.companyId,
      validIat: !!verified.iat && verified.iat <= now,
      validExp: !!verified.exp && verified.exp > now,
      nonExpired: verified.exp > now
    };

    const hasRequiredFields = Object.values(checks).every(Boolean);

    if (!hasRequiredFields) {
      return {
        isValid: false,
        isExpired: false,
        isInvalid: true,
        error: 'Token missing required fields',
        payload: verified
      };
    }

    return {
      isValid: true,
      isExpired: false,
      isInvalid: false,
      payload: verified
    };

  } catch (error: any) {
    console.error('Server token validation error:', error);
    
    if (error.name === 'TokenExpiredError') {
      return {
        isValid: false,
        isExpired: true,
        isInvalid: false,
        error: 'Token has expired'
      };
    }

    if (error.name === 'JsonWebTokenError') {
      return {
        isValid: false,
        isExpired: false,
        isInvalid: true,
        error: 'Invalid token format'
      };
    }

    return {
      isValid: false,
      isExpired: false,
      isInvalid: true,
      error: 'Token validation failed',
      payload: null
    };
  }
}

/**
 * Create server-side token validation middleware
 */
export function createServerTokenValidationMiddleware(options: ServerAuthMiddlewareOptions = {}) {
  return async (request: NextRequest, next: any) => {
    const { skipPaths = [], cookieNames = [] } = options;
    
    // Skip validation for specified paths
    if (skipPaths.some(path => request.nextUrl.pathname.startsWith(path))) {
      return next(request);
    }

    // Extract token from Authorization header
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');

    if (!token) {
      // No token provided, continue to next middleware
      return next(request);
    }

    // Validate token
    const validation = validateServerToken(token, options);
    
    if (!validation.isValid) {
      console.warn('🚨 Server-side token validation failed:', {
        error: validation.error,
        isExpired: validation.isExpired,
        isInvalid: validation.isInvalid,
        ip: getClientIP(request),
        userAgent: request.headers.get('user-agent'),
        path: request.nextUrl.pathname
      });
      
      // Create error response with automatic cookie clearing
      const response = NextResponse.json({
        success: false,
        error: validation.error || 'Invalid token',
        tokenExpired: validation.isExpired,
        tokenInvalid: validation.isInvalid,
        requiresReauth: true
      }, {
        status: validation.isExpired ? 401 : 403,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      });

      // Clear all authentication cookies
      clearAuthCookies(response, cookieNames);
      
      return response;
    }

    // Token is valid, continue to next middleware
    return next(request);
  };
}

/**
 * Get client IP address
 */
export function getClientIP(request: NextRequest): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-client-ip') ||
    'unknown'
  );
}

/**
 * Middleware for API routes with token validation
 */
export function withServerTokenValidation(options: ServerAuthMiddlewareOptions = {}) {
  return (handler: (request: NextRequest, ...args: any[]) => Promise<NextResponse>) => {
    return async (request: NextRequest, ...args: any[]) => {
      const { skipPaths = [] } = options;
      
      // Skip validation for specified paths
      if (skipPaths.some(path => request.nextUrl.pathname.startsWith(path))) {
        return handler(request, ...args);
      }

      // Extract and validate token
      const authHeader = request.headers.get('authorization');
      const token = authHeader?.replace('Bearer ', '');

      if (!token) {
        // No token provided, continue to handler
        return handler(request, ...args);
      }

      // Validate token
      const validation = validateServerToken(token, options);
      
      if (!validation.isValid) {
        console.warn('🚨 API route token validation failed:', {
          error: validation.error,
          isExpired: validation.isExpired,
          isInvalid: validation.isInvalid,
          ip: getClientIP(request),
          userAgent: request.headers.get('user-agent'),
          path: request.nextUrl.pathname
        });
        
        // Create error response with automatic cookie clearing
        const response = NextResponse.json({
          success: false,
          error: validation.error || 'Invalid token',
          tokenExpired: validation.isExpired,
          tokenInvalid: validation.isInvalid,
          requiresReauth: true
        }, {
          status: validation.isExpired ? 401 : 403,
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache'
          }
        });

        // Clear all authentication cookies
        clearAuthCookies(response, options.cookieNames);
        
        return response;
      }

      // Token is valid, continue to handler
      return handler(request, ...args);
    };
  };
}

/**
 * Enhanced error response with automatic cookie clearing
 */
export function createServerErrorResponse(
  status: number,
  message: string,
  validation?: TokenValidationResult,
  additionalData: Record<string, any> = {},
  cookieNames?: string[]
): NextResponse {
  const response = NextResponse.json({
    success: false,
    error: message,
    tokenExpired: validation?.isExpired || false,
    tokenInvalid: validation?.isInvalid || false,
    requiresReauth: validation?.isExpired || validation?.isInvalid,
    ...additionalData
  }, {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache'
    }
  });

  // Clear cookies if token validation failed
  if (validation && (validation.isExpired || validation.isInvalid)) {
    clearAuthCookies(response, cookieNames);
  }

  return response;
}

/**
 * Token validation for specific routes
 */
export function validateTokenForRoute(
  request: NextRequest,
  options: ServerAuthMiddlewareOptions = {}
): { isValid: boolean; error?: string; shouldClearCookies: boolean } {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');

  if (!token) {
    return {
      isValid: false,
      error: 'No token provided',
      shouldClearCookies: false
    };
  }

  const validation = validateServerToken(token, options);
  
  return {
    isValid: validation.isValid,
    error: validation.error,
    shouldClearCookies: !validation.isValid
  };
}

/**
 * Security event logging for server-side validation
 */
export function logServerTokenValidationFailure(
  type: 'expired' | 'invalid' | 'missing' | 'structure' | 'signature',
  details: any,
  request: NextRequest
) {
  const securityEvent = {
    timestamp: new Date().toISOString(),
    type: 'SERVER_TOKEN_VALIDATION_FAILURE',
    failureType: type,
    details,
    ip: getClientIP(request),
    userAgent: request.headers.get('user-agent'),
    path: request.nextUrl.pathname,
    method: request.method,
    severity: type === 'expired' ? 'medium' : 'high'
  };
  
  console.warn('🚨 SERVER TOKEN SECURITY EVENT:', JSON.stringify(securityEvent, null, 2));
  
  // In production, send to security monitoring service
  if (process.env.NODE_ENV === 'production') {
    // TODO: Send to your security monitoring service
    // securityService.logEvent(securityEvent);
  }
}

/**
 * Middleware to validate tokens and clear cookies on API routes
 */
export function apiTokenValidationMiddleware(options: ServerAuthMiddlewareOptions = {}) {
  return async (request: NextRequest, response: NextResponse, next: any) => {
    const { skipPaths = [] } = options;
    
    // Skip validation for specified paths
    if (skipPaths.some(path => request.nextUrl.pathname.startsWith(path))) {
      return next();
    }

    // Extract token from Authorization header
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');

    if (!token) {
      // No token provided, continue to next middleware
      return next();
    }

    // Validate token
    const validation = validateServerToken(token, options);
    
    if (!validation.isValid) {
      console.warn('🚨 API token validation failed:', {
        error: validation.error,
        isExpired: validation.isExpired,
        isInvalid: validation.isInvalid,
        ip: getClientIP(request),
        userAgent: request.headers.get('user-agent'),
        path: request.nextUrl.pathname
      });
      
      // Log security event
      logServerTokenValidationFailure(
        validation.isExpired ? 'expired' : 'invalid',
        validation,
        request
      );
      
      // Create error response with automatic cookie clearing
      const errorResponse = createServerErrorResponse(
        validation.isExpired ? 401 : 403,
        validation.error || 'Invalid token',
        validation,
        { 
          timestamp: new Date().toISOString(),
          ip: getClientIP(request),
          userAgent: request.headers.get('user-agent')
        },
        options.cookieNames
      );
      
      return errorResponse;
    }

    // Token is valid, continue to next middleware
    return next();
  };
}
