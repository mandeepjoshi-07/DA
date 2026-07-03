const https = require('https');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

/**
 * SRI Hash Generation Utility
 * Generates SHA-256 and SHA-384 hashes for external resources
 */

class SRIHashGenerator {
  constructor() {
    this.hashes = {};
    this.failed = [];
  }

  /**
   * Fetch content from URL
   */
  async fetchContent(url) {
    return new Promise((resolve, reject) => {
      const protocol = url.startsWith('https') ? https : http;
      
      protocol.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          if (res.statusCode === 200) {
            resolve(data);
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${res.statusMessage}`));
          }
        });
      }).on('error', reject);
    });
  }

  /**
   * Generate SRI hashes for content
   */
  generateHashes(content) {
    const sha256 = crypto.createHash('sha256').update(content).digest('base64');
    const sha384 = crypto.createHash('sha384').update(content).digest('base64');
    const sha512 = crypto.createHash('sha512').update(content).digest('base64');
    
    return {
      sha256: `sha256-${sha256}`,
      sha384: `sha384-${sha384}`,
      sha512: `sha512-${sha512}`
    };
  }

  /**
   * Generate hash for single URL
   */
  async generateHashForURL(url) {
    try {
      console.log(`🔍 Generating hash for: ${url}`);
      const content = await this.fetchContent(url);
      const hashes = this.generateHashes(content);
      
      this.hashes[url] = {
        url,
        size: content.length,
        ...hashes,
        generated: new Date().toISOString()
      };
      
      console.log(`✅ Generated hashes for ${url}`);
      return hashes;
      
    } catch (error) {
      console.error(`❌ Failed to generate hash for ${url}: ${error.message}`);
      this.failed.push({
        url,
        error: error.message
      });
      return null;
    }
  }

  /**
   * Generate hashes for multiple URLs
   */
  async generateHashesForURLs(urls) {
    console.log('🚀 Generating SRI hashes for multiple URLs...\n');
    
    const results = await Promise.allSettled(
      urls.map(url => this.generateHashForURL(url))
    );
    
    return this.hashes;
  }

  /**
   * Generate hash for local file
   */
  generateHashForFile(filePath) {
    try {
      console.log(`🔍 Generating hash for file: ${filePath}`);
      const content = fs.readFileSync(filePath);
      const hashes = this.generateHashes(content);
      
      this.hashes[filePath] = {
        url: filePath,
        size: content.length,
        type: 'local',
        ...hashes,
        generated: new Date().toISOString()
      };
      
      console.log(`✅ Generated hashes for ${filePath}`);
      return hashes;
      
    } catch (error) {
      console.error(`❌ Failed to generate hash for ${filePath}: ${error.message}`);
      this.failed.push({
        url: filePath,
        error: error.message
      });
      return null;
    }
  }

  /**
   * Generate HTML with SRI attributes
   */
  generateHTMLWithSRI(originalHTML, hashes) {
    let html = originalHTML;

    // Add SRI to script tags
    html = html.replace(
      /<script([^>]*?)src=["']([^"']+)["']([^>]*?)>/gi,
      (match, before, src, after) => {
        if (hashes[src]) {
          const integrity = hashes[src].sha384 || hashes[src].sha256;
          const crossorigin = src.startsWith('http') ? ' crossorigin="anonymous"' : '';
          return `<script${before}src="${src}" integrity="${integrity}"${crossorigin}${after}>`;
        }
        return match;
      }
    );

    // Add SRI to link tags
    html = html.replace(
      /<link([^>]*?)href=["']([^"']+)["']([^>]*?)>/gi,
      (match, before, href, after) => {
        if (hashes[href]) {
          const integrity = hashes[href].sha384 || hashes[href].sha256;
          const crossorigin = href.startsWith('http') ? ' crossorigin="anonymous"' : '';
          return `<link${before}href="${href}" integrity="${integrity}"${crossorigin}${after}>`;
        }
        return match;
      }
    );

    return html;
  }

  /**
   * Save hashes to JSON file
   */
  saveHashesToFile(filePath = 'sri-hashes.json') {
    const data = {
      generated: new Date().toISOString(),
      hashes: this.hashes,
      failed: this.failed,
      total: Object.keys(this.hashes).length,
      failedCount: this.failed.length
    };
    
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    console.log(`💾 Hashes saved to ${filePath}`);
  }

  /**
   * Load hashes from JSON file
   */
  loadHashesFromFile(filePath = 'sri-hashes.json') {
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      this.hashes = data.hashes || {};
      this.failed = data.failed || [];
      console.log(`📂 Loaded ${Object.keys(this.hashes).length} hashes from ${filePath}`);
      return this.hashes;
    } catch (error) {
      console.log(`⚠️  Could not load hashes from ${filePath}: ${error.message}`);
      return {};
    }
  }

  /**
   * Print results
   */
  printResults() {
    console.log('\n📊 SRI HASH GENERATION RESULTS\n');
    console.log('=' .repeat(80));

    console.log(`\n✅ Successfully Generated: ${Object.keys(this.hashes).length} hashes`);
    console.log(`❌ Failed: ${this.failed.length}`);

    if (Object.keys(this.hashes).length > 0) {
      console.log('\n🔐 Generated Hashes:');
      Object.entries(this.hashes).forEach(([url, data]) => {
        console.log(`\n📄 ${url}`);
        console.log(`   Size: ${data.size} bytes`);
        console.log(`   SHA-256: ${data.sha256}`);
        console.log(`   SHA-384: ${data.sha384}`);
        console.log(`   SHA-512: ${data.sha512}`);
        console.log(`   Generated: ${data.generated}`);
      });
    }

    if (this.failed.length > 0) {
      console.log('\n❌ Failed URLs:');
      this.failed.forEach(item => {
        console.log(`   ${item.url}: ${item.error}`);
      });
    }

    console.log('\n📋 HTML Examples:');
    console.log('\nScript Tag:');
    console.log(`<script src="https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js" integrity="sha384-..." crossorigin="anonymous"></script>`);
    
    console.log('\nLink Tag:');
    console.log(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" integrity="sha384-..." crossorigin="anonymous">`);

    console.log('\n' + '='.repeat(80));
  }
}

// Common external resources to generate hashes for
const COMMON_RESOURCES = [
  // React and related
  'https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.2.0/umd/react-dom.production.min.js',
  
  // JavaScript libraries
  'https://cdn.jsdelivr.net/npm/lucide@latest/dist/umd/lucide.js',
  'https://cdnjs.cloudflare.com/ajax/libs/alpinejs/3.12.0/cdn.min.js',
  
  // Fonts
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
  'https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700&display=swap',
  
  // Analytics and tracking
  'https://www.googletagmanager.com/gtag/js?id=GA_MEASUREMENT_ID',
  'https://www.google-analytics.com/analytics.js',
  
  // HubSpot
  'https://js-na2.hsforms.net/forms/embed/v2.js',
  'https://js.hsforms.net/forms/embed/v2.js',
  
  // Payment processors
  'https://js.stripe.com/v3/',
  'https://checkout.razorpay.com/v1/checkout.js'
];

// Run if executed directly
if (require.main === module) {
  const generator = new SRIHashGenerator();
  
  const command = process.argv[2];
  
  switch (command) {
    case 'common':
      generator.generateHashesForURLs(COMMON_RESOURCES)
        .then(() => {
          generator.saveHashesToFile('common-sri-hashes.json');
          generator.printResults();
        })
        .catch(console.error);
      break;
      
    case 'url':
      const url = process.argv[3];
      if (url) {
        generator.generateHashForURL(url)
          .then(() => {
            generator.saveHashesToFile();
            generator.printResults();
          })
          .catch(console.error);
      } else {
        console.log('Usage: node generate-sri-hashes.js url <URL>');
      }
      break;
      
    case 'file':
      const filePath = process.argv[3];
      if (filePath) {
        generator.generateHashForFile(filePath);
        generator.saveHashesToFile();
        generator.printResults();
      } else {
        console.log('Usage: node generate-sri-hashes.js file <FILE_PATH>');
      }
      break;
      
    case 'html':
      const htmlFile = process.argv[3];
      const hashesFile = process.argv[4] || 'sri-hashes.json';
      
      if (htmlFile) {
        const hashes = generator.loadHashesFromFile(hashesFile);
        const html = fs.readFileSync(htmlFile, 'utf8');
        const htmlWithSRI = generator.generateHTMLWithSRI(html, hashes);
        
        const outputFile = htmlFile.replace('.html', '-with-sri.html');
        fs.writeFileSync(outputFile, htmlWithSRI);
        console.log(`✅ HTML with SRI saved to ${outputFile}`);
      } else {
        console.log('Usage: node generate-sri-hashes.js html <HTML_FILE> [HASHES_FILE]');
      }
      break;
      
    default:
      console.log('SRI Hash Generator');
      console.log('');
      console.log('Usage:');
      console.log('  node generate-sri-hashes.js common                    # Generate hashes for common resources');
      console.log('  node generate-sri-hashes.js url <URL>                # Generate hash for specific URL');
      console.log('  node generate-sri-hashes.js file <FILE_PATH>          # Generate hash for local file');
      console.log('  node generate-sri-hashes.js html <HTML_FILE> [HASHES] # Add SRI to HTML file');
      console.log('');
      console.log('Examples:');
      console.log('  node generate-sri-hashes.js url https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js');
      console.log('  node generate-sri-hashes.js file ./public/app.js');
      console.log('  node generate-sri-hashes.js html ./index.html sri-hashes.json');
  }
}

module.exports = SRIHashGenerator;
