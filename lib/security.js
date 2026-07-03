const helmet = require('helmet');
const SRIHelper = require('./sri-helper');

/**
 * Security middleware configuration for Next.js application
 * Implements comprehensive security headers and protections with SRI support
 */

const securityMiddleware = helmet({
  // Enhanced Content Security Policy with SRI support
  contentSecurityPolicy: {
    directives: SRIHelper.getEnhancedCSP()
  },

  // Cross-Origin Embedder Policy - Disabled to allow 3rd party scripts (Razorpay, YouTube)
  crossOriginEmbedderPolicy: false,
  // crossOriginEmbedderPolicy: {
  //     policy: "require-corp"
  //   },
  // Cross-Origin Opener Policy - Prevents Spectre attacks
  crossOriginOpenerPolicy: {
    policy: "same-origin"
  },

  // Cross-Origin Resource Policy - Prevents Spectre attacks
  crossOriginResourcePolicy: {
    policy: "cross-origin"
  },

  // DNS Prefetch Control
  dnsPrefetchControl: { allow: false },

  // Frame Options
  frameguard: { action: 'deny' },

  // Hide Powered-By Header
  hidePoweredBy: true,

  // HSTS (HTTP Strict Transport Security)
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true
  },

  // IE Compatibility (Open as Chrome Frame)
  ieNoOpen: true,

  // No Sniff MIME Types
  noSniff: true,

  // Origin Policy
  originAgentCluster: true,

  // Permit Cross-Site Scripts
  permittedCrossDomainPolicies: false,

  // Referrer Policy
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },

  // X-Content-Type-Options
  xssFilter: true
});

/**
 * Custom security middleware wrapper for Next.js
 * Applies security headers while maintaining compatibility
 */
const applySecurityHeaders = (req, res, next) => {
  // Explicitly remove information disclosure headers
  res.removeHeader('X-Powered-By');
  res.setHeader('X-Powered-By', '');

  // Remove other information disclosure headers
  res.removeHeader('Server');
  res.removeHeader('X-AspNet-Version');
  res.removeHeader('X-AspNetMvc-Version');
  res.setHeader('Server', '');

  // Set custom minimal server header to obscure version information
  res.setHeader('Server', 'WebServer');

  // Skip security headers for API routes that need special handling
  if (req.url.startsWith('/api/')) {
    // Apply basic security headers to API routes
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.removeHeader('X-Powered-By');
    res.removeHeader('Server');
    res.setHeader('Server', 'WebServer');
    res.setHeader('X-Powered-By', '');
    return next();
  }

  // Apply full security middleware to other routes
  securityMiddleware(req, res, (err) => {
    if (err) {
      console.error('Security middleware error:', err);
      return next(err);
    }

    // Double-check information disclosure headers are removed
    res.removeHeader('X-Powered-By');
    res.removeHeader('Server');
    res.removeHeader('X-AspNet-Version');
    res.removeHeader('X-AspNetMvc-Version');

    // Set custom minimal server header
    res.setHeader('Server', 'WebServer');

    next();
  });
};

module.exports = {
  securityMiddleware,
  applySecurityHeaders
};
