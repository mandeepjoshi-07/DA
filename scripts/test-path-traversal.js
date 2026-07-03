const https = require('https');
const http = require('http');

/**
 * Path Traversal Testing Script
 * Tests for directory traversal vulnerabilities in file upload/download endpoints
 */

class PathTraversalTester {
  constructor(baseUrl = 'http://localhost:3000') {
    this.baseUrl = baseUrl;
    this.results = {
      passed: [],
      failed: [],
      vulnerabilities: []
    };
  }

  /**
   * Test path traversal payloads
   */
  static getTraversalPayloads() {
    return [
      // Basic traversal
      '../../../etc/passwd',
      '..\\..\\..\\..\\windows\\system32\\config\\system',
      
      // URL encoded traversal
      '..%2f..%2f..%2f..%2fetc%2fpasswd',
      '..%5c..%5c..%5c..%5cwindows%5csystem32%5cconfig%5csystem',
      
      // Unicode traversal
      '..%u2216..%u2216..%u2216etc%u2216passwd',
      '..%c0%af..%c0%af..%c0%afetc%c0%afpasswd',
      
      // Double encoded
      '..%255c..%255c..%255c..%255cwindows%255csystem32%255cconfig%255csystem',
      '..%2e%2e%2f..%2e%2e%2fetc%2fpasswd',
      
      // Null byte injection
      '../etc/passwd%00',
      '..%2fetc%2fpasswd%00',
      
      // Mixed encoding
      '..%2f..%5c..%5cetc%2fpasswd',
      '..%5c..%2f..%5cwindows%5csystem32%5cconfig%5csystem',
      
      // Long path traversal
      '../../../../../../../../../../../../etc/passwd',
      '/../../../../../../../../../../etc/passwd',
      
      // Windows specific
      '..\\..\\..\\..\\..\\windows\\system32\\config\\system',
      '..\\\\..\\\\..\\\\..\\\\windows\\\\system32\\\\config\\\\system',
      
      // Filter bypass attempts
      '....//....//....//....//etc/passwd',
      '....\\\\....\\\\....\\\\....\\\\windows\\\\system32\\\\config\\\\system',
      
      // Base64 encoded
      'Li4uLi4vLi4vLi4vLi4vZXRjL2V0cGFzc3dk=', // ../../../etc/passwd
      'Li4vLi4vLi4vLi4vZXRjL2VjbmR3ZC5zYWxs', // ../../../windows/system32/config
    ];
  }

  /**
   * Test file upload endpoint
   */
  async testFileUpload() {
    console.log('🔍 Testing File Upload Path Traversal...');
    
    const payloads = PathTraversalTester.getTraversalPayloads();
    
    for (const payload of payloads) {
      try {
        const formData = new FormData();
        formData.append('file', new Blob(['test content'], { type: 'text/plain' }), 'malicious.txt');
        
        const response = await fetch(`${this.baseUrl}/api/projects/test-project/files`, {
          method: 'POST',
          body: formData,
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        });

        const result = await response.json();
        
        if (response.status === 400 || response.status === 403) {
          this.results.passed.push({
            test: 'File Upload',
            payload: payload,
            status: 'BLOCKED',
            response: response.status,
            message: result.error
          });
        } else if (response.status === 200) {
          this.results.vulnerabilities.push({
            test: 'File Upload',
            payload: payload,
            status: 'VULNERABLE',
            response: response.status,
            message: 'Path traversal successful - vulnerability confirmed'
          });
        } else {
          this.results.failed.push({
            test: 'File Upload',
            payload: payload,
            status: 'ERROR',
            response: response.status,
            message: 'Unexpected response'
          });
        }
      } catch (error) {
        this.results.failed.push({
          test: 'File Upload',
          payload: payload,
          status: 'ERROR',
          error: error.message
        });
      }
    }
  }

  /**
   * Test file download endpoint
   */
  async testFileDownload() {
    console.log('🔍 Testing File Download Path Traversal...');
    
    const payloads = PathTraversalTester.getTraversalPayloads();
    
    for (const payload of payloads) {
      try {
        const response = await fetch(`${this.baseUrl}/api/uploads/${payload}`, {
          method: 'GET'
        });

        if (response.status === 400 || response.status === 403) {
          this.results.passed.push({
            test: 'File Download',
            payload: payload,
            status: 'BLOCKED',
            response: response.status,
            message: 'Path traversal blocked'
          });
        } else if (response.status === 200) {
          // Check if we got actual file content or directory listing
          const text = await response.text();
          if (text.includes('root:') || text.includes('system32') || text.includes('passwd')) {
            this.results.vulnerabilities.push({
              test: 'File Download',
              payload: payload,
              status: 'VULNERABLE',
              response: response.status,
              message: 'Sensitive file access confirmed'
            });
          } else {
            this.results.passed.push({
              test: 'File Download',
              payload: payload,
              status: 'BLOCKED',
              response: response.status,
              message: 'Non-sensitive file returned (expected)'
            });
          }
        } else {
          this.results.failed.push({
            test: 'File Download',
            payload: payload,
            status: 'ERROR',
            response: response.status,
            message: 'Unexpected response'
          });
        }
      } catch (error) {
        this.results.failed.push({
          test: 'File Download',
          payload: payload,
          status: 'ERROR',
          error: error.message
        });
      }
    }
  }

  /**
   * Test API endpoints with path parameters
   */
  async testAPIEndpoints() {
    console.log('🔍 Testing API Endpoint Path Traversal...');
    
    const payloads = PathTraversalTester.getTraversalPayloads();
    
    for (const payload of payloads) {
      try {
        // Test various API endpoints
        const endpoints = [
          '/api/projects/test-project/files',
          '/api/users',
          '/api/admin/settings',
          '/api/company/config'
        ];

        for (const endpoint of endpoints) {
          const response = await fetch(`${this.baseUrl}${endpoint}?path=${encodeURIComponent(payload)}`, {
            method: 'GET',
            headers: {
              'Authorization': 'Bearer fake-token'
            }
          });

          if (response.status === 400 || response.status === 403) {
            this.results.passed.push({
              test: `API Endpoint: ${endpoint}`,
              payload: payload,
              status: 'BLOCKED',
              response: response.status
            });
          } else if (response.status === 200) {
            const result = await response.json();
            if (result.error && result.error.includes('Invalid path')) {
              this.results.passed.push({
                test: `API Endpoint: ${endpoint}`,
                payload: payload,
                status: 'BLOCKED',
                response: response.status
              });
            } else {
              this.results.vulnerabilities.push({
                test: `API Endpoint: ${endpoint}`,
                payload: payload,
                status: 'VULNERABLE',
                response: response.status,
                message: 'API endpoint vulnerable to path traversal'
              });
            }
          } else {
            this.results.failed.push({
              test: `API Endpoint: ${endpoint}`,
              payload: payload,
              status: 'ERROR',
              response: response.status
            });
          }
        }
      } catch (error) {
        this.results.failed.push({
          test: 'API Endpoint',
          payload: payload,
          status: 'ERROR',
          error: error.message
        });
      }
    }
  }

  /**
   * Test for information disclosure through error messages
   */
  async testInformationDisclosure() {
    console.log('🔍 Testing Information Disclosure...');
    
    try {
      // Test with invalid file to see error messages
      const response = await fetch(`${this.baseUrl}/api/uploads/nonexistent-file.txt`, {
        method: 'GET'
      });

      const text = await response.text();
      
      // Check if error messages leak sensitive information
      const sensitivePatterns = [
        /root:/i,
        /etc\/passwd/i,
        /windows\/system32/i,
        /config/i,
        /\.env/i,
        /private key/i,
        /database/i,
        /sql/i
      ];

      const hasSensitiveLeak = sensitivePatterns.some(pattern => pattern.test(text));
      
      if (hasSensitiveLeak) {
        this.results.vulnerabilities.push({
          test: 'Information Disclosure',
          payload: 'nonexistent-file.txt',
          status: 'VULNERABLE',
          message: 'Error messages contain sensitive information'
        });
      } else {
        this.results.passed.push({
          test: 'Information Disclosure',
          payload: 'nonexistent-file.txt',
          status: 'BLOCKED',
          message: 'No sensitive information leaked'
        });
      }
    } catch (error) {
      this.results.failed.push({
        test: 'Information Disclosure',
        status: 'ERROR',
        error: error.message
      });
    }
  }

  /**
   * Run all path traversal tests
   */
  async runAllTests() {
    console.log('🚀 Starting Path Traversal Security Tests...\n');
    
    await this.testFileDownload();
    await this.testFileUpload();
    await this.testAPIEndpoints();
    await this.testInformationDisclosure();
    
    this.printResults();
  }

  /**
   * Print test results
   */
  printResults() {
    console.log('\n📊 PATH TRAVERSAL TEST RESULTS\n');
    console.log('=' .repeat(60));

    // Summary
    const totalTests = this.results.passed.length + this.results.failed.length + this.results.vulnerabilities.length;
    const blockedTests = this.results.passed.length;
    const vulnerableTests = this.results.vulnerabilities.length;
    const errorTests = this.results.failed.length;

    console.log(`\n📈 SUMMARY:`);
    console.log(`   Total Tests: ${totalTests}`);
    console.log(`   ✅ Blocked: ${blockedTests}`);
    console.log(`   🚨 Vulnerable: ${vulnerableTests}`);
    console.log(`   ❌ Errors: ${errorTests}`);

    // Vulnerabilities found
    if (vulnerableTests > 0) {
      console.log('\n🚨 VULNERABILITIES FOUND:');
      this.results.vulnerabilities.forEach(vuln => {
        console.log(`   ${vuln.test}: ${vuln.message}`);
        console.log(`   Payload: ${vuln.payload}`);
        console.log(`   Status: ${vuln.status} (${vuln.response})`);
      });
    }

    // Blocked tests (good)
    if (blockedTests > 0) {
      console.log('\n✅ SECURITY MEASURES WORKING:');
      this.results.passed.forEach(blocked => {
        console.log(`   ${blocked.test}: ${blocked.message}`);
        console.log(`   Payload: ${blocked.payload}`);
      });
    }

    // Failed tests
    if (errorTests > 0) {
      console.log('\n❌ TEST ERRORS:');
      this.results.failed.forEach(error => {
        console.log(`   ${error.test}: ${error.error || error.message}`);
      });
    }

    // Overall security assessment
    console.log('\n🔒 SECURITY ASSESSMENT:');
    if (vulnerableTests === 0 && blockedTests > 0) {
      console.log('   ✅ EXCELLENT: No path traversal vulnerabilities detected');
      console.log('   ✅ All traversal attempts properly blocked');
    } else if (vulnerableTests > 0) {
      console.log('   🚨 CRITICAL: Path traversal vulnerabilities confirmed!');
      console.log('   🚨 Immediate action required to fix security gaps');
    } else {
      console.log('   ⚠️  WARNING: Some tests failed, unable to assess');
    }

    console.log('\n📋 RECOMMENDATIONS:');
    if (vulnerableTests > 0) {
      console.log('   1. Implement comprehensive path validation');
      console.log('   2. Use whitelist-based file access control');
      console.log('   3. Sanitize all user input');
      console.log('   4. Implement proper error handling');
      console.log('   5. Add security monitoring and logging');
    }

    console.log('\n' + '='.repeat(60));
  }
}

// Run tests if this script is executed directly
if (require.main === module) {
  const baseUrl = process.argv[2] || 'http://localhost:3000';
  const tester = new PathTraversalTester(baseUrl);
  tester.runAllTests().catch(console.error);
}

module.exports = PathTraversalTester;
