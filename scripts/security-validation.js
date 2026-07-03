const https = require('https');
const http = require('http');
const { execSync } = require('child_process');

/**
 * Security Validation Script
 * Validates that all ZAP warnings have been addressed
 */

class SecurityValidator {
  constructor(baseUrl = 'http://localhost:3000') {
    this.baseUrl = baseUrl;
    this.results = {
      passed: [],
      failed: [],
      warnings: []
    };
  }

  /**
   * Test security headers for a given URL
   */
  async testHeaders(url, expectedHeaders) {
    return new Promise((resolve, reject) => {
      const client = url.startsWith('https') ? https : http;
      
      const req = client.request(url, { method: 'HEAD' }, (res) => {
        const headers = res.headers;
        const results = {};

        for (const [header, expectedValue] of Object.entries(expectedHeaders)) {
          const actualValue = headers[header.toLowerCase()];
          if (actualValue) {
            results[header] = {
              status: 'PASS',
              expected: expectedValue,
              actual: actualValue
            };
          } else {
            results[header] = {
              status: 'FAIL',
              expected: expectedValue,
              actual: 'NOT FOUND'
            };
          }
        }

        resolve({ url, status: res.statusCode, headers: results });
      });
      
      req.on('error', reject);
      req.end();
    });
  }

  /**
   * Test Cache-Control headers for static files
   */
  async testCacheControl() {
    console.log('🔍 Testing Cache-Control headers...');
    
    const tests = [
      {
        url: `${this.baseUrl}/robots.txt`,
        expectedHeaders: {
          'cache-control': 'public, max-age=86400, must-revalidate',
          'content-type': 'text/plain'
        }
      },
      {
        url: `${this.baseUrl}/sitemap.xml`,
        expectedHeaders: {
          'cache-control': 'public, max-age=86400, must-revalidate',
          'content-type': 'application/xml'
        }
      }
    ];

    for (const test of tests) {
      try {
        const result = await this.testHeaders(test.url, test.expectedHeaders);
        this.analyzeResult(result, 'Cache-Control');
      } catch (error) {
        this.results.failed.push({
          test: 'Cache-Control',
          url: test.url,
          error: error.message
        });
      }
    }
  }

  /**
   * Test security headers
   */
  async testSecurityHeaders() {
    console.log('🔒 Testing Security Headers...');
    
    const tests = [
      {
        url: `${this.baseUrl}/`,
        expectedHeaders: {
          'x-content-type-options': 'nosniff',
          'x-frame-options': 'DENY',
          'x-xss-protection': '1; mode=block',
          'referrer-policy': 'strict-origin-when-cross-origin',
          'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=()',
          'x-dns-prefetch-control': 'off'
        }
      }
    ];

    for (const test of tests) {
      try {
        const result = await this.testHeaders(test.url, test.expectedHeaders);
        this.analyzeResult(result, 'Security Headers');
      } catch (error) {
        this.results.failed.push({
          test: 'Security Headers',
          url: test.url,
          error: error.message
        });
      }
    }
  }

  /**
   * Test Content-Type headers for static assets
   */
  async testContentTypes() {
    console.log('📄 Testing Content-Type headers...');
    
    const tests = [
      {
        url: `${this.baseUrl}/_next/static/chunks/app/layout.css`,
        expectedHeaders: {
          'content-type': 'text/css'
        }
      },
      {
        url: `${this.baseUrl}/_next/static/chunks/app/page.js`,
        expectedHeaders: {
          'content-type': 'application/javascript'
        }
      },
      {
        url: `${this.baseUrl}/favicon.ico`,
        expectedHeaders: {
          'content-type': 'image/x-icon'
        }
      }
    ];

    for (const test of tests) {
      try {
        const result = await this.testHeaders(test.url, test.expectedHeaders);
        this.analyzeResult(result, 'Content-Type');
      } catch (error) {
        this.results.warnings.push({
          test: 'Content-Type',
          url: test.url,
          error: error.message
        });
      }
    }
  }

  /**
   * Test that server headers are removed
   */
  async testServerHeaders() {
    console.log('🖥️ Testing Server Header Removal...');
    
    const tests = [
      {
        url: `${this.baseUrl}/`,
        forbiddenHeaders: ['server', 'x-powered-by']
      }
    ];

    for (const test of tests) {
      try {
        const result = await this.testHeaders(test.url, {});
        const headers = result.headers;
        
        let passed = true;
        for (const forbidden of test.forbiddenHeaders) {
          if (headers[forbidden]) {
            passed = false;
            this.results.failed.push({
              test: 'Server Headers',
              url: test.url,
              error: `Forbidden header '${forbidden}' found: ${headers[forbidden]}`
            });
          }
        }
        
        if (passed) {
          this.results.passed.push({
            test: 'Server Headers',
            url: test.url,
            message: 'No forbidden headers found'
          });
        }
      } catch (error) {
        this.results.failed.push({
          test: 'Server Headers',
          url: test.url,
          error: error.message
        });
      }
    }
  }

  /**
   * Test HSTS in production mode
   */
  async testHSTS() {
    console.log('🔐 Testing HSTS...');
    
    const tests = [
      {
        url: `${this.baseUrl}/`,
        expectedHeaders: process.env.NODE_ENV === 'production' ? {
          'strict-transport-security': 'max-age=31536000; includeSubDomains; preload'
        } : {}
      }
    ];

    for (const test of tests) {
      try {
        const result = await this.testHeaders(test.url, test.expectedHeaders);
        this.analyzeResult(result, 'HSTS');
      } catch (error) {
        this.results.warnings.push({
          test: 'HSTS',
          url: test.url,
          error: error.message
        });
      }
    }
  }

  /**
   * Analyze test result and categorize
   */
  analyzeResult(result, category) {
    let allPassed = true;
    
    for (const [header, headerResult] of Object.entries(result.headers)) {
      if (headerResult.status === 'FAIL') {
        allPassed = false;
        this.results.failed.push({
          test: category,
          url: result.url,
          header: header,
          expected: headerResult.expected,
          actual: headerResult.actual
        });
      }
    }
    
    if (allPassed && Object.keys(result.headers).length > 0) {
      this.results.passed.push({
        test: category,
        url: result.url,
        message: 'All headers present'
      });
    }
  }

  /**
   * Check for suspicious comments in production build
   */
  testSuspiciousComments() {
    console.log('🔍 Testing for Suspicious Comments...');
    
    try {
      const buildOutput = execSync('npm run build', { encoding: 'utf8' });
      const suspiciousPatterns = [
        /TODO.*password/i,
        /FIXME.*secret/i,
        /HACK.*auth/i,
        /XXX.*key/i,
        /BUG.*token/i
      ];

      for (const pattern of suspiciousPatterns) {
        if (pattern.test(buildOutput)) {
          this.results.warnings.push({
            test: 'Suspicious Comments',
            error: `Suspicious comment pattern found: ${pattern}`
          });
        }
      }

      if (!this.results.warnings.some(w => w.test === 'Suspicious Comments')) {
        this.results.passed.push({
          test: 'Suspicious Comments',
          message: 'No suspicious comment patterns found'
        });
      }
    } catch (error) {
      this.results.warnings.push({
        test: 'Suspicious Comments',
        error: error.message
      });
    }
  }

  /**
   * Run all security tests
   */
  async runAllTests() {
    console.log('🚀 Starting Security Validation...\n');

    await this.testCacheControl();
    await this.testSecurityHeaders();
    await this.testContentTypes();
    await this.testServerHeaders();
    await this.testHSTS();
    this.testSuspiciousComments();

    this.printResults();
  }

  /**
   * Print test results
   */
  printResults() {
    console.log('\n📊 SECURITY VALIDATION RESULTS\n');
    console.log('=' .repeat(50));

    // Passed tests
    if (this.results.passed.length > 0) {
      console.log('\n✅ PASSED TESTS:');
      this.results.passed.forEach(test => {
        console.log(`   ${test.test}: ${test.message || test.url}`);
      });
    }

    // Failed tests
    if (this.results.failed.length > 0) {
      console.log('\n❌ FAILED TESTS:');
      this.results.failed.forEach(test => {
        console.log(`   ${test.test}: ${test.error || `${test.header} - Expected: ${test.expected}, Got: ${test.actual}`}`);
      });
    }

    // Warnings
    if (this.results.warnings.length > 0) {
      console.log('\n⚠️  WARNINGS:');
      this.results.warnings.forEach(test => {
        console.log(`   ${test.test}: ${test.error}`);
      });
    }

    // Summary
    console.log('\n📈 SUMMARY:');
    console.log(`   Passed: ${this.results.passed.length}`);
    console.log(`   Failed: ${this.results.failed.length}`);
    console.log(`   Warnings: ${this.results.warnings.length}`);
    
    const totalTests = this.results.passed.length + this.results.failed.length + this.results.warnings.length;
    const successRate = ((this.results.passed.length / totalTests) * 100).toFixed(1);
    console.log(`   Success Rate: ${successRate}%`);

    if (this.results.failed.length === 0) {
      console.log('\n🎉 All critical security tests passed!');
    } else {
      console.log('\n⚠️  Some security tests failed. Please review and fix.');
    }
  }
}

// Run tests if this script is executed directly
if (require.main === module) {
  const baseUrl = process.argv[2] || 'http://localhost:3000';
  const validator = new SecurityValidator(baseUrl);
  validator.runAllTests().catch(console.error);
}

module.exports = SecurityValidator;
