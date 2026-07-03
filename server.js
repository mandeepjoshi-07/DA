require('dotenv').config();

const { createServer } = require('http');
const next = require('next');
const { Server } = require('socket.io');
const compression = require('compression');
const { applySecurityHeaders } = require('./lib/security');

// ── Fibonacci retry helper ───────────────────────────────────────────────────
// Retries fn() up to maxAttempts times.
// Delay before attempt N = fib(N-1) × baseSec seconds.
// e.g. baseSec=30 → waits: 30s, 30s, 60s, 90s, 150s …
function fibRetry(label, fn, { maxAttempts = 5, baseSec = 30 } = {}) {
  function fib(n) { let a = 1, b = 1; for (let i = 2; i < n; i++) { const t = a + b; a = b; b = t; } return b; }

  let attempt = 0;

  function tryOnce() {
    attempt++;
    try {
      fn();
      console.log(`> [${label}] initialized successfully (attempt ${attempt})`);
    } catch (err) {
      console.error(`> [${label}] attempt ${attempt}/${maxAttempts} failed: ${err.message}`);
      if (attempt < maxAttempts) {
        const delaySec = fib(attempt) * baseSec;
        console.log(`> [${label}] retrying in ${delaySec}s (Fibonacci delay) …`);
        setTimeout(tryOnce, delaySec * 1000);
      } else {
        console.error(`> [${label}] all ${maxAttempts} attempts failed — cron will NOT run.`);
      }
    }
  }

  tryOnce();
}

// Cron will be dynamically imported after server is ready
let cronModule = null;

const app = next({ dev: false });
const handle = app.getRequestHandler();

app.prepare().then(() => {

  const httpServer = createServer((req, res) => {
    // Apply security headers first
    applySecurityHeaders(req, res, () => {
      // Add compression middleware
      compression()(req, res, () => {
        handle(req, res);
      });
    });
  });

  const io = new Server(httpServer, {
    cors: {
      origin: process.env.NODE_ENV === 'production'
        ? process.env.NEXT_PUBLIC_APP_URL
        : "http://localhost:3000",
      methods: ["GET", "POST"]
    }
  });

  // Socket.IO auth middleware — verify JWT on every connection
  const jwt = require('jsonwebtoken');
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');
    if (!token) {
      return next(new Error('Authentication required'));
    }
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-super-secret-jwt-key');
      socket.user = decoded;
      next();
    } catch {
      return next(new Error('Invalid or expired token'));
    }
  });

  // Socket.IO connection handling
  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    // Handle location tracking
    socket.on('location-update', async (data) => {
      try {
        // Import Prisma client
        const { prisma } = require('./lib/db');

        // Validate required fields
        if (!data.userId || !data.workSessionId || !data.latitude || !data.longitude) {
          socket.emit('location-error', { message: 'Missing required location data' });
          return;
        }

        // Ensure the token's userId matches the data being submitted
        if (socket.user?.userId && socket.user.userId !== data.userId) {
          socket.emit('location-error', { message: 'Unauthorized' });
          return;
        }

        // Save location log to database
        const locationLog = await prisma.locationLog.create({
          data: {
            userId: data.userId,
            workSessionId: data.workSessionId,
            latitude: data.latitude,
            longitude: data.longitude,
            accuracy: data.accuracy || null,
            altitude: data.altitude || null,
            speed: data.speed || null,
            heading: data.heading || null,
            timestamp: data.timestamp ? new Date(data.timestamp) : new Date(),
            companyId: data.companyId
          }
        });

        console.log('Location logged:', locationLog.id);

        // Acknowledge successful save
        socket.emit('location-saved', {
          success: true,
          id: locationLog.id,
          timestamp: locationLog.timestamp
        });

        await prisma.$disconnect();
      } catch (error) {
        console.error('Error saving location:', error);
        socket.emit('location-error', {
          message: 'Failed to save location data',
          error: error.message
        });
      }
    });

    // Handle disconnection
    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
    });
  });

  const port = process.env.PORT || 3000;
  httpServer.listen(port, () => {
    console.log(`> Ready on http://localhost:${port}`);
    console.log('> Socket.IO server running in PRODUCTION mode');

    // Initialize cron jobs after server is fully ready
    setTimeout(() => {
      // Reminder emails cron
      try {
        const cronPath = require.resolve('./lib/cron/reminder-emails.cron.js');
        cronModule = require(cronPath);
        if (cronModule && typeof cronModule.startAllReminderCrons === 'function') {
          cronModule.startAllReminderCrons();
          console.log('> Reminder emails cron initialized');
        } else {
          console.warn('> Cron module loaded but startAllReminderCrons not found');
        }
      } catch (err) {
        console.error('> Failed to initialize reminder emails cron:', err.message);
      }

      // Maintenance reminders cron
      try {
        require('./lib/cron/maintenance-reminders.cron.js');
        console.log('> Maintenance reminder cron initialized');
      } catch (err) {
        console.error('> Failed to initialize maintenance reminder cron:', err.message);
      }

      // AMC notifications cron
      try {
        require('./lib/cron/amc-notifications.cron.js');
        console.log('> AMC notification cron initialized (6 AM daily)');
      } catch (err) {
        console.error('> Failed to initialize AMC notification cron:', err.message);
      }

      // Nightly backup cron — Fibonacci retry (up to 5 attempts, base 30s)
      fibRetry(
        'Backup cron (00:15 AM IST)',
        () => {
          const backupCron = require('./scripts/backup-cron.js');
          backupCron.startCron();
        },
        { maxAttempts: 5, baseSec: 30 }
      );
    }, 5000);
  });
});
