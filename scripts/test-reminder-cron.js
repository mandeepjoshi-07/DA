#!/usr/bin/env node

/**
 * Test Reminder Email Cron Jobs
 * 
 * Usage:
 *   node scripts/test-reminder-cron.js              # Interactive menu
 *   node scripts/test-reminder-cron.js --all        # Test all reminders
 *   node scripts/test-reminder-cron.js --verify     # Test email verification
 *   node scripts/test-reminder-cron.js --onboarding # Test onboarding
 *   node scripts/test-reminder-cron.js --status     # Check cron status
 */

const http = require('http');
const readline = require('readline');

// Configuration
const API_URL = process.env.API_URL || 'http://localhost:3000';
const ADMIN_API_KEY = process.env.ADMIN_API_KEY || 'your-admin-key';

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
};

// Helper function to make HTTP requests
function makeRequest(method, path, data = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(API_URL + path);
    const options = {
      hostname: url.hostname,
      port: url.port || (url.protocol === 'https:' ? 443 : 80),
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'x-admin-api-key': ADMIN_API_KEY,
      },
    };

    const req = http.request(options, (res) => {
      let responseData = '';

      res.on('data', (chunk) => {
        responseData += chunk;
      });

      res.on('end', () => {
        try {
          const parsed = JSON.parse(responseData);
          resolve({
            status: res.statusCode,
            data: parsed,
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            data: responseData,
          });
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    if (data) {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

// Test functions
async function testAllReminders() {
  console.log(`\n${colors.cyan}Testing All Reminders...${colors.reset}`);
  try {
    const response = await makeRequest('POST', '/api/admin/test-reminders', {
      type: 'all',
    });
    displayResponse(response);
  } catch (error) {
    console.error(`${colors.red}Error: ${error.message}${colors.reset}`);
  }
}

async function testEmailVerificationReminders() {
  console.log(`\n${colors.cyan}Testing Email Verification Reminders...${colors.reset}`);
  try {
    const response = await makeRequest('POST', '/api/admin/test-reminders', {
      type: 'email-verification',
    });
    displayResponse(response);
  } catch (error) {
    console.error(`${colors.red}Error: ${error.message}${colors.reset}`);
  }
}

async function testOnboardingReminders() {
  console.log(`\n${colors.cyan}Testing Onboarding Reminders...${colors.reset}`);
  try {
    const response = await makeRequest('POST', '/api/admin/test-reminders', {
      type: 'onboarding',
    });
    displayResponse(response);
  } catch (error) {
    console.error(`${colors.red}Error: ${error.message}${colors.reset}`);
  }
}

async function checkCronStatus() {
  console.log(`\n${colors.cyan}Checking Cron Status...${colors.reset}`);
  try {
    const response = await makeRequest('GET', '/api/admin/test-reminders');
    displayResponse(response);
  } catch (error) {
    console.error(`${colors.red}Error: ${error.message}${colors.reset}`);
  }
}

// Display response
function displayResponse(response) {
  console.log(`\n${colors.bright}Status: ${response.status}${colors.reset}`);
  
  if (response.status === 200) {
    console.log(`${colors.green}✓ Success${colors.reset}`);
  } else if (response.status === 400 || response.status === 401) {
    console.log(`${colors.red}✗ Error${colors.reset}`);
  } else {
    console.log(`${colors.yellow}⚠ Warning${colors.reset}`);
  }

  console.log(`\n${colors.bright}Response:${colors.reset}`);
  console.log(JSON.stringify(response.data, null, 2));
}

// Interactive menu
async function showMenu() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const question = (prompt) => {
    return new Promise((resolve) => {
      rl.question(prompt, resolve);
    });
  };

  console.clear();
  console.log(`${colors.bright}${colors.blue}╔════════════════════════════════════════╗${colors.reset}`);
  console.log(`${colors.bright}${colors.blue}║  Reminder Email Cron Job Tester        ║${colors.reset}`);
  console.log(`${colors.bright}${colors.blue}╚════════════════════════════════════════╝${colors.reset}\n`);

  console.log(`${colors.cyan}API URL: ${API_URL}${colors.reset}`);
  console.log(`${colors.cyan}Admin Key: ${ADMIN_API_KEY}${colors.reset}\n`);

  console.log(`${colors.bright}Select an option:${colors.reset}`);
  console.log(`${colors.green}1${colors.reset} - Test All Reminders`);
  console.log(`${colors.green}2${colors.reset} - Test Email Verification Reminders`);
  console.log(`${colors.green}3${colors.reset} - Test Onboarding Reminders`);
  console.log(`${colors.green}4${colors.reset} - Check Cron Status`);
  console.log(`${colors.red}5${colors.reset} - Exit\n`);

  const choice = await question(`${colors.yellow}Enter your choice (1-5): ${colors.reset}`);

  rl.close();

  switch (choice.trim()) {
    case '1':
      await testAllReminders();
      break;
    case '2':
      await testEmailVerificationReminders();
      break;
    case '3':
      await testOnboardingReminders();
      break;
    case '4':
      await checkCronStatus();
      break;
    case '5':
      console.log(`\n${colors.green}Goodbye!${colors.reset}\n`);
      process.exit(0);
    default:
      console.log(`${colors.red}Invalid choice${colors.reset}`);
  }

  // Ask to continue
  const rl2 = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  rl2.question(`\n${colors.yellow}Press Enter to continue...${colors.reset}`, () => {
    rl2.close();
    showMenu();
  });
}

// Main function
async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    // Interactive mode
    await showMenu();
  } else {
    // Command line mode
    const command = args[0];

    switch (command) {
      case '--all':
        await testAllReminders();
        break;
      case '--verify':
        await testEmailVerificationReminders();
        break;
      case '--onboarding':
        await testOnboardingReminders();
        break;
      case '--status':
        await checkCronStatus();
        break;
      case '--help':
        console.log(`
Usage: node scripts/test-reminder-cron.js [options]

Options:
  --all           Test all reminders
  --verify        Test email verification reminders
  --onboarding    Test onboarding reminders
  --status        Check cron status
  --help          Show this help message

Examples:
  node scripts/test-reminder-cron.js              # Interactive menu
  node scripts/test-reminder-cron.js --all        # Test all reminders
  node scripts/test-reminder-cron.js --verify     # Test email verification
  node scripts/test-reminder-cron.js --onboarding # Test onboarding
  node scripts/test-reminder-cron.js --status     # Check cron status

Environment Variables:
  API_URL         API base URL (default: http://localhost:3000)
  ADMIN_API_KEY   Admin API key (default: your-admin-key)
        `);
        break;
      default:
        console.log(`${colors.red}Unknown command: ${command}${colors.reset}`);
        console.log(`Use --help for usage information`);
        process.exit(1);
    }
  }
}

// Run main function
main().catch((error) => {
  console.error(`${colors.red}Fatal error: ${error.message}${colors.reset}`);
  process.exit(1);
});
