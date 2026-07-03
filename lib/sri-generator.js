const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

/**
 * Subresource Integrity (SRI) Generator for Next.js
 * Generates SHA-256 and SHA-384 hashes for external scripts and styles
 */

class SRIGenerator {
  /**
   * Generate SRI hash for a given content
   * @param {string} content - File content or URL response
   * @param {string} algorithm - 'sha256' or 'sha384'
   * @returns {string} - Base64 encoded hash
   */
  static generateHash(content, algorithm = 'sha256') {
    const hash = crypto.createHash(algorithm);
    hash.update(content);
    return `${algorithm}-${hash.digest('base64')}`;
  }

  /**
   * Generate SRI hash for a local file
   * @param {string} filePath - Path to the file
   * @param {string} algorithm - 'sha256' or 'sha384'
   * @returns {string|null} - SRI hash or null if file doesn't exist
   */
  static generateFileHash(filePath, algorithm = 'sha256') {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      return this.generateHash(content, algorithm);
    } catch (error) {
      console.warn(`Failed to generate SRI for ${filePath}:`, error.message);
      return null;
    }
  }

  /**
   * Generate SRI hash for a remote URL (async)
   * @param {string} url - Remote URL
   * @param {string} algorithm - 'sha256' or 'sha384'
   * @returns {Promise<string|null>} - SRI hash or null if request fails
   */
  static async generateURLHash(url, algorithm = 'sha256') {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      const content = await response.text();
      return this.generateHash(content, algorithm);
    } catch (error) {
      console.warn(`Failed to generate SRI for ${url}:`, error.message);
      return null;
    }
  }

  /**
   * Generate SRI hashes for common external dependencies
   * @returns {Promise<Object>} - Object with SRI hashes
   */
  static async generateCommonSRI() {
    const commonScripts = {
      // Google Analytics
      'https://www.googletagmanager.com/gtag/js?id=GA_MEASUREMENT_ID': 'sha256',
      'https://www.google-analytics.com/analytics.js': 'sha256',
      
      // HubSpot
      'https://js-na2.hsforms.net/forms/embed/v2.js': 'sha256',
      'https://js.hsforms.net/forms/embed/v2.js': 'sha256',
      
      // Firebase
      'https://www.gstatic.com/firebasejs/9.6.1/firebase-app.js': 'sha384',
      'https://www.gstatic.com/firebasejs/9.6.1/firebase-analytics.js': 'sha384',
      
      // CDN
      'https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js': 'sha384',
      'https://cdn.jsdelivr.net/npm/lucide@latest/dist/umd/lucide.js': 'sha256'
    };

    const sriHashes = {};
    
    for (const [url, algorithm] of Object.entries(commonScripts)) {
      console.log(`Generating SRI for ${url}...`);
      const hash = await this.generateURLHash(url, algorithm);
      if (hash) {
        sriHashes[url] = hash;
      }
    }

    return sriHashes;
  }

  /**
   * Generate script tag with SRI attribute
   * @param {string} src - Script source
   * @param {string} integrity - SRI hash
   * @param {boolean} async - Whether to add async attribute
   * @param {boolean} defer - Whether to add defer attribute
   * @returns {string} - HTML script tag with SRI
   */
  static generateScriptTag(src, integrity, async = false, defer = false) {
    let tag = `<script src="${src}" integrity="${integrity}" crossorigin="anonymous"`;
    if (async) tag += ' async';
    if (defer) tag += ' defer';
    tag += '></script>';
    return tag;
  }

  /**
   * Generate link tag with SRI attribute for CSS
   * @param {string} href - CSS source
   * @param {string} integrity - SRI hash
   * @returns {string} - HTML link tag with SRI
   */
  static generateLinkTag(href, integrity) {
    return `<link rel="stylesheet" href="${href}" integrity="${integrity}" crossorigin="anonymous">`;
  }

  /**
   * Scan public directory and generate SRI for static assets
   * @param {string} publicDir - Path to public directory
   * @returns {Object} - SRI hashes for static files
   */
  static scanPublicDirectory(publicDir = './public') {
    const sriHashes = {};
    
    if (!fs.existsSync(publicDir)) {
      console.warn(`Public directory ${publicDir} does not exist`);
      return sriHashes;
    }

    const files = fs.readdirSync(publicDir, { withFileTypes: true });
    
    for (const file of files) {
      if (file.isFile()) {
        const filePath = path.join(publicDir, file.name);
        const ext = path.extname(file.name).toLowerCase();
        
        // Generate SRI for JS and CSS files
        if (['.js', '.css'].includes(ext)) {
          const hash = this.generateFileHash(filePath, 'sha256');
          if (hash) {
            sriHashes[`/${file.name}`] = hash;
          }
        }
      }
    }

    return sriHashes;
  }
}

module.exports = SRIGenerator;
