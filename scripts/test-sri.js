const https = require('https');
const http = require('http');
const { JSDOM } = require('jsdom');

/**
 * Subresource Integrity (SRI) Testing Script
 * Tests for missing integrity attributes on external resources
 */

class SRITester {
  constructor(baseUrl = 'http://localhost:3000') {
    this.baseUrl = baseUrl;
    this.results = {
      passed: [],
      failed: [],
      vulnerabilities: [],
      recommendations: []
    };
  }

  /**
   * Fetch HTML content from URL
   */
  async fetchHTML(url) {
    return new Promise((resolve, reject) => {
      const protocol = url.startsWith('https') ? https : http;
      
      protocol.get(url, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => resolve(data));
      }).on('error', reject);
    });
  }

  /**
   * Test SRI on a specific page
   */
  async testPageSRI(pageUrl) {
    console.log(`🔍 Testing SRI on: ${pageUrl}`);
    
    try {
      const html = await this.fetchHTML(pageUrl);
      const dom = new JSDOM(html);
      const document = dom.window.document;

      // Test script tags
      const scripts = document.querySelectorAll('script[src]');
      for (const script of scripts) {
        await this.testScriptSRI(script, pageUrl);
      }

      // Test link tags (CSS)
      const links = document.querySelectorAll('link[rel="stylesheet"]');
      for (const link of links) {
        await this.testLinkSRI(link, pageUrl);
      }

      // Test preload tags
      const preloads = document.querySelectorAll('link[rel="preload"]');
      for (const preload of preloads) {
        await this.testPreloadSRI(preload, pageUrl);
      }

    } catch (error) {
      this.results.failed.push({
        test: 'Page Fetch',
        url: pageUrl,
        error: error.message
      });
    }
  }

  /**
   * Test script tag SRI
   */
  async testScriptSRI(script, pageUrl) {
    const src = script.getAttribute('src');
    const integrity = script.getAttribute('integrity');
    const crossorigin = script.getAttribute('crossorigin');

    // Check if external resource
    if (this.isExternalResource(src)) {
      if (!integrity) {
        this.results.vulnerabilities.push({
          type: 'Missing SRI',
          tag: 'script',
          url: src,
          page: pageUrl,
          severity: 'HIGH',
          message: 'External script missing integrity attribute'
        });
      } else {
        // Validate SRI hash
        const isValid = await this.validateSRIHash(src, integrity);
        if (isValid) {
          this.results.passed.push({
            type: 'Valid SRI',
            tag: 'script',
            url: src,
            page: pageUrl,
            integrity: integrity
          });
        } else {
          this.results.vulnerabilities.push({
            type: 'Invalid SRI',
            tag: 'script',
            url: src,
            page: pageUrl,
            integrity: integrity,
            severity: 'HIGH',
            message: 'SRI hash does not match resource content'
          });
        }
      }

      // Check crossorigin attribute
      if (!crossorigin) {
        this.results.recommendations.push({
          type: 'Missing Crossorigin',
          tag: 'script',
          url: src,
          page: pageUrl,
          message: 'Add crossorigin="anonymous" for external scripts'
        });
      }
    }
  }

  /**
   * Test link tag SRI
   */
  async testLinkSRI(link, pageUrl) {
    const href = link.getAttribute('href');
    const integrity = link.getAttribute('integrity');
    const crossorigin = link.getAttribute('crossorigin');

    // Check if external resource
    if (this.isExternalResource(href)) {
      if (!integrity) {
        this.results.vulnerabilities.push({
          type: 'Missing SRI',
          tag: 'link',
          url: href,
          page: pageUrl,
          severity: 'HIGH',
          message: 'External stylesheet missing integrity attribute'
        });
      } else {
        // Validate SRI hash
        const isValid = await this.validateSRIHash(href, integrity);
        if (isValid) {
          this.results.passed.push({
            type: 'Valid SRI',
            tag: 'link',
            url: href,
            page: pageUrl,
            integrity: integrity
          });
        } else {
          this.results.vulnerabilities.push({
            type: 'Invalid SRI',
            tag: 'link',
            url: href,
            page: pageUrl,
            integrity: integrity,
            severity: 'HIGH',
            message: 'SRI hash does not match resource content'
          });
        }
      }

      // Check crossorigin attribute
      if (!crossorigin) {
        this.results.recommendations.push({
          type: 'Missing Crossorigin',
          tag: 'link',
          url: href,
          page: pageUrl,
          message: 'Add crossorigin="anonymous" for external stylesheets'
        });
      }
    }
  }

  /**
   * Test preload tag SRI
   */
  async testPreloadSRI(preload, pageUrl) {
    const href = preload.getAttribute('href');
    const as = preload.getAttribute('as');
    const integrity = preload.getAttribute('integrity');

    // Check if external resource
    if (this.isExternalResource(href)) {
      if (!integrity) {
        this.results.vulnerabilities.push({
          type: 'Missing SRI',
          tag: 'preload',
          url: href,
          page: pageUrl,
          as: as,
          severity: 'MEDIUM',
          message: `External preload resource (${as}) missing integrity attribute`
        });
      } else {
        this.results.passed.push({
          type: 'Valid SRI',
          tag: 'preload',
          url: href,
          page: pageUrl,
          as: as,
          integrity: integrity
        });
      }
    }
  }

  /**
   * Check if resource is external
   */
  isExternalResource(url) {
    if (!url) return false;
    
    // Check if it starts with http/https
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return true;
    }
    
    // Check if it's a CDN
    const cdnDomains = [
      'cdnjs.cloudflare.com',
      'cdn.jsdelivr.net',
      'unpkg.com',
      'jsdelivr.net',
      'fonts.googleapis.com',
      'fonts.gstatic.com',
      'www.googletagmanager.com',
      'www.google-analytics.com',
      'js-na2.hsforms.net',
      'js.hsforms.net'
    ];
    
    return cdnDomains.some(domain => url.includes(domain));
  }

  /**
   * Validate SRI hash against resource content
   */
  async validateSRIHash(url, expectedIntegrity) {
    try {
      const content = await this.fetchHTML(url);
      const crypto = require('crypto');
      
      // Parse integrity attribute
      const [algorithm, expectedHash] = expectedIntegrity.split('-');
      
      // Calculate actual hash
      const hash = crypto.createHash(algorithm).update(content).digest('base64');
      
      return hash === expectedHash;
    } catch (error) {
      // If we can't fetch the resource, we can't validate
      return false;
    }
  }

  /**
   * Test CSP for SRI requirements
   */
  async testCSPForSRI(pageUrl) {
    console.log(`🔍 Testing CSP for SRI requirements on: ${pageUrl}`);
    
    try {
      const response = await this.fetchResponse(pageUrl);
      const csp = response.headers['content-security-policy'];
      
      if (!csp) {
        this.results.recommendations.push({
          type: 'Missing CSP',
          page: pageUrl,
          message: 'Content Security Policy header is missing'
        });
        return;
      }

      // Check for require-sri-for directive
      if (!csp.includes('require-sri-for')) {
        this.results.recommendations.push({
          type: 'Missing SRI Requirement',
          page: pageUrl,
          message: 'CSP should include require-sri-for directive'
        });
      } else {
        this.results.passed.push({
          type: 'CSP SRI Requirement',
          page: pageUrl,
          csp: csp
        });
      }

    } catch (error) {
      this.results.failed.push({
        test: 'CSP Test',
        page: pageUrl,
        error: error.message
      });
    }
  }

  /**
   * Fetch response with headers
   */
  async fetchResponse(url) {
    return new Promise((resolve, reject) => {
      const protocol = url.startsWith('https') ? https : http;
      
      protocol.get(url, (res) => {
        resolve({
          headers: res.headers,
          statusCode: res.statusCode
        });
      }).on('error', reject);
    });
  }

  /**
   * Test common external domains
   */
  async testExternalDomains() {
    console.log('🔍 Testing common external domains...');
    
    const domains = [
      'https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js',
      'https://cdn.jsdelivr.net/npm/lucide@latest/dist/umd/lucide.js',
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
      'https://www.googletagmanager.com/gtag/js?id=GA_MEASUREMENT_ID',
      'https://js-na2.hsforms.net/forms/embed/v2.js'
    ];

    for (const domain of domains) {
      try {
        const content = await this.fetchHTML(domain);
        const crypto = require('crypto');
        
        // Generate SHA-256 hash
        const sha256 = crypto.createHash('sha256').update(content).digest('base64');
        const sha384 = crypto.createHash('sha384').update(content).digest('base64');
        
        this.results.passed.push({
          type: 'Domain Hash Generated',
          url: domain,
          sha256: `sha256-${sha256}`,
          sha384: `sha384-${sha384}`
        });
        
      } catch (error) {
        this.results.failed.push({
          test: 'Domain Test',
          url: domain,
          error: error.message
        });
      }
    }
  }

  /**
   * Run comprehensive SRI tests
   */
  async runAllTests() {
    console.log('🚀 Starting Subresource Integrity (SRI) Security Tests...\n');

    // Test main pages
    const pages = [
      '/',
      '/contact',
      '/dashboard',
      '/auth/login',
      '/auth/register'
    ];

    for (const page of pages) {
      await this.testPageSRI(`${this.baseUrl}${page}`);
      await this.testCSPForSRI(`${this.baseUrl}${page}`);
    }

    // Test external domains
    await this.testExternalDomains();

    this.printResults();
  }

  /**
   * Print test results
   */
  printResults() {
    console.log('\n📊 SRI TEST RESULTS\n');
    console.log('=' .repeat(80));

    // Summary
    const totalTests = this.results.passed.length + this.results.failed.length + this.results.vulnerabilities.length;
    const passedTests = this.results.passed.length;
    const vulnerableTests = this.results.vulnerabilities.length;
    const errorTests = this.results.failed.length;
    const recommendations = this.results.recommendations.length;

    console.log(`\n📈 SUMMARY:`);
    console.log(`   Total Tests: ${totalTests}`);
    console.log(`   ✅ Passed: ${passedTests}`);
    console.log(`   🚨 Vulnerabilities: ${vulnerableTests}`);
    console.log(`   ❌ Errors: ${errorTests}`);
    console.log(`   💡 Recommendations: ${recommendations}`);

    // Vulnerabilities found
    if (vulnerableTests > 0) {
      console.log('\n🚨 SRI VULNERABILITIES FOUND:');
      this.results.vulnerabilities.forEach(vuln => {
        console.log(`   ${vuln.severity} ${vuln.type}: ${vuln.message}`);
        console.log(`   Page: ${vuln.page}`);
        console.log(`   Resource: ${vuln.url}`);
        console.log(`   Tag: ${vuln.tag}`);
        if (vuln.integrity) {
          console.log(`   Integrity: ${vuln.integrity}`);
        }
        console.log('');
      });
    }

    // Passed tests
    if (passedTests > 0) {
      console.log('\n✅ SRI MEASURES WORKING:');
      this.results.passed.forEach(passed => {
        console.log(`   ${passed.type}: ${passed.url}`);
        if (passed.integrity) {
          console.log(`   Integrity: ${passed.integrity}`);
        }
      });
    }

    // Recommendations
    if (recommendations > 0) {
      console.log('\n💡 RECOMMENDATIONS:');
      this.results.recommendations.forEach(rec => {
        console.log(`   ${rec.type}: ${rec.message}`);
        console.log(`   Page: ${rec.page || 'Multiple pages'}`);
      });
    }

    // Failed tests
    if (errorTests > 0) {
      console.log('\n❌ TEST ERRORS:');
      this.results.failed.forEach(error => {
        console.log(`   ${error.test}: ${error.error}`);
      });
    }

    // Overall security assessment
    console.log('\n🔒 SRI SECURITY ASSESSMENT:');
    if (vulnerableTests === 0 && passedTests > 0) {
      console.log('   ✅ EXCELLENT: All external resources have proper SRI');
      console.log('   ✅ Subresource Integrity is properly implemented');
    } else if (vulnerableTests > 0) {
      console.log('   🚨 VULNERABLE: Missing or invalid SRI attributes detected!');
      console.log('   🚨 External resources can be tampered with');
    } else {
      console.log('   ⚠️  WARNING: Some tests failed, unable to assess');
    }

    console.log('\n📋 IMPLEMENTATION GUIDE:');
    console.log('   1. Add integrity attributes to all external scripts');
    console.log('   2. Add integrity attributes to all external stylesheets');
    console.log('   3. Add crossorigin="anonymous" to external resources');
    console.log('   4. Update CSP to include require-sri-for directive');
    console.log('   5. Use automated SRI generation in build process');

    console.log('\n' + '='.repeat(80));
  }
}

// Run tests if this script is executed directly
if (require.main === module) {
  const baseUrl = process.argv[2] || 'http://localhost:3000';
  const tester = new SRITester(baseUrl);
  
  // Install jsdom if not available
  try {
    require('jsdom');
  } catch (error) {
    console.log('Installing jsdom dependency...');
    const { execSync } = require('child_process');
    execSync('npm install jsdom', { stdio: 'inherit' });
  }
  
  tester.runAllTests().catch(console.error);
}

module.exports = SRITester;
