#!/usr/bin/env node

/**
 * Payment Reminder Cron Job
 * Run this script every hour to send payment reminders
 * 
 * Usage:
 * node scripts/send-payment-reminders.js
 * 
 * Or add to crontab:
 * 0 * * * * cd /path/to/project && node scripts/send-payment-reminders.js
 */

const https = require('https');
const http = require('http');

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';

async function sendPaymentReminders() {
  try {
    console.log(`[${new Date().toISOString()}] Starting payment reminder job...`);
    
    const response = await makeRequest(`${API_BASE_URL}/api/payment/reminders`, 'POST');
    
    if (response.success) {
      console.log(`✅ Successfully sent ${response.data.length} payment reminders`);
      
      if (response.data.length > 0) {
        console.log('Reminders sent to:');
        response.data.forEach(reminder => {
          console.log(`  - User ${reminder.userId}: ${reminder.planId} plan (${reminder.currency} ${reminder.amount})`);
        });
      }
    } else {
      console.error('❌ Failed to send payment reminders:', response.error);
    }
  } catch (error) {
    console.error('❌ Payment reminder job failed:', error.message);
  }
}

function makeRequest(url, method = 'GET', data = null) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const options = {
      hostname: urlObj.hostname,
      port: urlObj.port || (urlObj.protocol === 'https:' ? 443 : 80),
      path: urlObj.pathname + urlObj.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Payment-Reminder-Cron/1.0'
      }
    };

    if (data) {
      const jsonData = JSON.stringify(data);
      options.headers['Content-Length'] = Buffer.byteLength(jsonData);
    }

    const client = urlObj.protocol === 'https:' ? https : http;
    
    const req = client.request(options, (res) => {
      let responseData = '';
      
      res.on('data', (chunk) => {
        responseData += chunk;
      });
      
      res.on('end', () => {
        try {
          const parsed = JSON.parse(responseData);
          resolve(parsed);
        } catch (error) {
          reject(new Error(`Invalid JSON response: ${responseData}`));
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

// Run the job
sendPaymentReminders().then(() => {
  console.log(`[${new Date().toISOString()}] Payment reminder job completed`);
  process.exit(0);
}).catch((error) => {
  console.error(`[${new Date().toISOString()}] Payment reminder job failed:`, error);
  process.exit(1);
});
