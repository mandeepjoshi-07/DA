const http = require('http');

const options = {
  hostname: 'localhost',
  port: 3000,
  path: '/api/cron/amc/notifications',
  method: 'POST',
  headers: {
    'x-cron-key': 'microlent123',
    'Content-Type': 'application/json',
  },
};

console.log('Testing AMC notification cron...\n');

const req = http.request(options, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    try {
      const json = JSON.parse(data);
      console.log('Status:', res.statusCode);
      console.log('Success:', json.success);
      console.log('Message:', json.message);
      if (json.stats) {
        console.log('AMCs Checked:', json.stats.amcsChecked);
        console.log('Notifications Sent:', json.stats.notificationsSent);
      }
      if (json.error) console.log('Error:', json.error);
    } catch {
      console.log('Raw response:', data);
    }
  });
});

req.on('error', (e) => {
  if (e.code === 'ECONNREFUSED') {
    console.error('ERROR: Server not running on port 3000. Start it with: npm run dev');
  } else {
    console.error('Error:', e.message);
  }
});

req.end();
