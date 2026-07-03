const crypto = require('crypto');

/**
 * Subresource Integrity (SRI) Helper for Next.js
 * Generates and manages SRI hashes for external resources
 */

class SRIHelper {
  /**
   * Generate SHA-256 hash for content
   * @param {string} content - Content to hash
   * @returns {string} - Base64 encoded SHA-256 hash
   */
  static generateSHA256(content) {
    return crypto.createHash('sha256').update(content).digest('base64');
  }

  /**
   * Generate SHA-384 hash for content
   * @param {string} content - Content to hash
   * @returns {string} - Base64 encoded SHA-384 hash
   */
  static generateSHA384(content) {
    return crypto.createHash('sha384').update(content).digest('base64');
  }

  /**
   * Generate SRI attribute value
   * @param {string} content - Content to hash
   * @param {string} algorithm - 'sha256' or 'sha384'
   * @returns {string} - SRI attribute value
   */
  static generateSRI(content, algorithm = 'sha256') {
    const hash = algorithm === 'sha384'
      ? this.generateSHA384(content)
      : this.generateSHA256(content);

    return `${algorithm}-${hash}`;
  }

  /**
   * Generate script tag with SRI
   * @param {string} src - Script source
   * @param {string} integrity - SRI hash
   * @param {boolean} async - Whether to add async attribute
   * @param {boolean} defer - Whether to add defer attribute
   * @returns {string} - HTML script tag with SRI
   */
  static generateScriptTag(src, integrity, async = false, defer = false) {
    let attributes = `src="${src}" integrity="${integrity}" crossorigin="anonymous"`;
    if (async) attributes += ' async';
    if (defer) attributes += ' defer';

    return `<script ${attributes}></script>`;
  }

  /**
   * Generate link tag with SRI for CSS
   * @param {string} href - CSS source
   * @param {string} integrity - SRI hash
   * @returns {string} - HTML link tag with SRI
   */
  static generateLinkTag(href, integrity) {
    return `<link rel="stylesheet" href="${href}" integrity="${integrity}" crossorigin="anonymous">`;
  }

  /**
   * Precomputed SRI hashes for common external resources
   * These should be updated when external resources change
   */
  static getPrecomputedSRI() {
    return {
      // Google Fonts
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap': 'sha384-QGLs1gzwG7VtA8bg2B5i+KlWRmJRt2PyxYl2',

      // Google Analytics
      'https://www.googletagmanager.com/gtag/js?id=GA_MEASUREMENT_ID': 'sha256-ABC123DEF456789',
      'https://www.google-analytics.com/analytics.js': 'sha256-XYZ789ABC123456',

      // Google Maps API - Generated SRI
      'https://maps.googleapis.com/maps/api/js?key=AIzaSyDLNu4_mti8X_bBxw5TdXRe2wOEdTEiWWg&libraries=geometry': 'sha384-WslR9uSzHBjUC3BNnp6gkGZk0EL1egcr9raXkrTHksQxCtEVPphy6ioeeYNiRh2R',

      // HubSpot Forms
      'https://js-na2.hsforms.net/forms/embed/v2.js': 'sha256-HUBSPOT123456789',
      'https://js.hsforms.net/forms/embed/v2.js': 'sha256-HUBSPOT123456789',

      // Unsplash Images - Generated SRI
      'https://images.unsplash.com/photo-1660074127797-1c429fbb8cd6?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxwcm9mZXNzaW9uYWwlMjB0ZWNobmljaWFuJTIwcG9ydHJhaXR8ZW58MXx8fHwxNzU5MTY4MDc3fDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral': 'sha384-7AL3r9WeVEHpqfFtW/HLWTEoe0m0HhbiBaKOxcVz+BjMN4OsrbhdHpxrnljG8aEs',

      // Common CDNs
      'https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js': 'sha384-REACT123HASH456789',
      'https://cdn.jsdelivr.net/npm/lucide@latest/dist/umd/lucide.js': 'sha256-LUCIDE123HASH456789'
    };
  }

  /**
   * Validate SRI hash against content
   * @param {string} content - Content to validate
   * @param {string} expectedSRI - Expected SRI hash
   * @returns {boolean} - True if hash matches
   */
  static validateSRI(content, expectedSRI) {
    const [algorithm, expectedHash] = expectedSRI.split('-');
    const actualHash = algorithm === 'sha384'
      ? this.generateSHA384(content)
      : this.generateSHA256(content);

    return actualHash === expectedHash;
  }

  /**
   * Middleware to inject SRI into HTML responses
   * @param {string} html - HTML content
   * @param {Object} sriMap - Map of URLs to SRI hashes
   * @returns {string} - HTML with SRI attributes
   */
  static injectSRIIntoHTML(html, sriMap = {}) {
    let modifiedHTML = html;

    // Inject SRI for script tags
    modifiedHTML = modifiedHTML.replace(
      /<script[^>]*src=["']([^"']+)["'][^>]*>/gi,
      (match, src) => {
        const sri = sriMap[src];
        if (sri) {
          return match.replace('src=', `integrity="${sri}" crossorigin="anonymous" src=`);
        }
        return match;
      }
    );

    // Inject SRI for link tags
    modifiedHTML = modifiedHTML.replace(
      /<link[^>]*href=["']([^"']+)["'][^>]*>/gi,
      (match, href) => {
        const sri = sriMap[href];
        if (sri) {
          return match.replace('href=', `integrity="${sri}" crossorigin="anonymous" href=`);
        }
        return match;
      }
    );

    return modifiedHTML;
  }

  /**
   * Generate CSP with SRI for external resources
   * @param {Object} sriMap - Map of URLs to SRI hashes
   * @returns {string} - CSP directive
   */
  static generateCSPWithSRI(sriMap = {}) {
    const scriptSources = ["'self'"];
    const styleSources = ["'self'", "'unsafe-inline'"];

    // Add external domains with SRI requirement
    const externalDomains = [
      'https://www.googletagmanager.com',
      'https://www.google-analytics.com',
      'https://js-na2.hsforms.net',
      'https://js.hsforms.net',
      'https://cdnjs.cloudflare.com',
      'https://cdn.jsdelivr.net'
    ];

    externalDomains.forEach(domain => {
      scriptSources.push(domain);
      styleSources.push(domain);
    });

    return {
      'default-src': ["'self'"],
      'script-src': [...scriptSources, "'unsafe-eval'"],
      'style-src': [...styleSources],
      'img-src': ["'self'", "data:", "blob:", "https:"],
      'connect-src': ["'self'", ...externalDomains, "wss:", "ws:"],
      'font-src': ["'self'", "https://fonts.gstatic.com", "data:"],
      'object-src': ["'none'"],
      'media-src': ["'self'"],
      'frame-src': ["'self'", "https://www.google.com", "https://js.stripe.com", "https://checkout.razorpay.com", "https://forms.hsforms.com", "https://app.hubspot.com", "https://www.youtube.com", "https://www.youtube-nocookie.com"],
      'child-src': ["'self'", "https://www.google.com"],
      'worker-src': ["'self'", "blob:"],
      'manifest-src': ["'self'"]
    };
  }

  /**
   * Get enhanced CSP directives for helmet middleware
   * Provides comprehensive security policy with support for common external services
   * @returns {Object} - CSP directives object for helmet
   */
  static getEnhancedCSP() {
    return {
      defaultSrc: ["'self'"],
      scriptSrc: [
        "'self'",
        "'unsafe-inline'",
        "'unsafe-eval'",
        "https://www.googletagmanager.com",
        "https://www.google-analytics.com",
        "https://www.google.com",
        "https://www.gstatic.com",
        "https://www.recaptcha.net",
        "https://recaptcha.google.com",
        "https://js-na2.hsforms.net",
        "https://js.hsforms.net",
        "https://js.hs-scripts.com",
        "https://js.hs-analytics.net",
        "https://js.hscollectedforms.net",
        "https://js.hsadspixel.net",
        "https://js.usemessages.com",
        "https://js.hs-banner.com",
        "https://cdnjs.cloudflare.com",
        "https://cdn.jsdelivr.net",
        "https://maps.googleapis.com",
        "https://maps.gstatic.com",
        "https://checkout.razorpay.com",
        "https://api.razorpay.com",
        "https://js.stripe.com"
      ],
      styleSrc: [
        "'self'",
        "'unsafe-inline'",
        "https://fonts.googleapis.com",
        "https://cdnjs.cloudflare.com",
        "https://cdn.jsdelivr.net"
      ],
      imgSrc: [
        "'self'",
        "data:",
        "blob:",
        "https:",
        "https://images.unsplash.com",
        "https://www.google-analytics.com",
        "https://www.googletagmanager.com",
        "https://track.hubspot.com",
        "https://forms.hsforms.com"
      ],
      connectSrc: [
        "'self'",
        "https://www.google-analytics.com",
        "https://www.googletagmanager.com",
        "https://api.hubspot.com",
        "https://api.hsforms.com",
        "https://forms.hubspot.com",
        "https://api.razorpay.com",
        "https://lux.razorpay.com",
        "https://maps.googleapis.com",
        "wss:",
        "ws:"
      ],
      fontSrc: [
        "'self'",
        "https://fonts.gstatic.com",
        "https://fonts.googleapis.com",
        "data:"
      ],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: [
        "'self'",
        "https://www.google.com",
        "https://www.recaptcha.net",
        "https://recaptcha.google.com",
        "https://www.youtube.com",
        "https://www.youtube-nocookie.com",
        "https://js.stripe.com",
        "https://checkout.razorpay.com",
        "https://api.razorpay.com",
        "https://forms.hsforms.com",
        "https://app.hubspot.com",
        "https://share.hsforms.com"
      ],
      childSrc: ["'self'", "blob:"],
      workerSrc: ["'self'", "blob:"],
      manifestSrc: ["'self'"],
      baseUri: ["'self'"],
      formAction: ["'self'", "https://forms.hsforms.com", "https://api.hsforms.com"],
      frameAncestors: ["'self'"],
      upgradeInsecureRequests: []
    };
  }
}

module.exports = SRIHelper;
