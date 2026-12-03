require("dotenv").config();
const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { initializeDatabase, testConnection } = require("./database/init");
const logger = require("./utils/logger");

const app = express();

// Trust reverse proxy (Cloudflare Tunnel, CasaOS Nginx, Docker gateway)
app.set("trust proxy", 1);

// Security middleware (CSP disabled to allow React SPA bundling & Vite dynamic styles)
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);

// Rate limiting (Tuned for SPA & React Query high-frequency fetching)
// Rate limiter umum API
const { RATE_LIMIT_MAX_REQUESTS, RATE_LIMIT_WINDOW_MS, NODE_ENV, SERVER_BOOT_ID } = require('./utils/config');
const limiter = rateLimit({
  windowMs: RATE_LIMIT_WINDOW_MS,
  max: NODE_ENV === 'development' ? 1000000 : RATE_LIMIT_MAX_REQUESTS,
  message: { error: 'Terlalu banyak permintaan dari IP ini, silakan coba beberapa saat lagi.' },
  standardHeaders: true,
  legacyHeaders: false,
});

function redirectApiBrowserNavigation(req, res, next) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  // Redirect casual browser address-bar navigations to /api/* back to /dashboard (which handles login if unauthenticated)
  if (req.method === 'GET' && !req.headers.authorization) {
    const secFetchDest = (req.headers['sec-fetch-dest'] || '').toLowerCase();
    const secFetchMode = (req.headers['sec-fetch-mode'] || '').toLowerCase();
    const accept = (req.headers.accept || '').toLowerCase();
    const isBrowserNavigation =
      secFetchDest === 'document' ||
      secFetchMode === 'navigate' ||
      (accept.includes('text/html') && !accept.includes('application/json'));

    if (isBrowserNavigation && !(req.path === '/health' && req.query.json === '1')) {
      return res.redirect(302, '/dashboard');
    }
  }

  return next();
}

// Apply browser-navigation redirect, strict no-cache headers, and rate limiting to all API routes
app.use('/api', redirectApiBrowserNavigation, limiter);

// Pembatasan percobaan login untuk keamanan
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Terlalu banyak percobaan login yang gagal. Silakan coba lagi setelah 15 menit.' },
  skipSuccessfulRequests: true,
});

// CORS configuration
const rawAllowed = process.env.ALLOWED_ORIGINS || "*";
const allowedOrigins = rawAllowed.split(",").map((s) => s.trim());

app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests with no origin (like mobile apps, server-to-server, curl requests, or Vite proxy)
      if (!origin) return callback(null, true);

      const isLocalOrLAN =
        origin.includes("localhost") ||
        origin.includes("127.0.0.1") ||
        origin.includes("192.168.") ||
        origin.includes("10.") ||
        origin.includes("172.");

      // If allowedOrigins includes '*' or exact origin match or LAN or dev mode
      if (
        allowedOrigins.includes("*") ||
        allowedOrigins.includes(origin) ||
        isLocalOrLAN ||
        process.env.NODE_ENV !== "production"
      ) {
        callback(null, true);
      } else {
        logger.warn(`Blocked CORS request from origin: ${origin}`);
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Body parsing with size limits
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info(`${req.method} ${req.path}`, {
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip,
    });
  });
  next();
});

// Import routes
const authRoutes = require("./routes/auth");
const athleteRoutes = require("./routes/athletes");
const assessmentRoutes = require("./routes/assessments");
const teamRouter = require("./routes/teams");
const exerciseRouter = require("./routes/exercises").exerciseRouter;
const dashboardRoutes = require("./routes/dashboard");
const recommendationRoutes = require("./routes/recommendations");
const adminRoutes = require("./routes/admin");
const injuriesRoutes = require("./routes/injuries");
const matchesRoutes = require("./routes/matches");
const settingsRoutes = require("./routes/settings");
const schedulesRoutes = require("./routes/schedules");
const recycleBinRoutes = require("./routes/recycle-bin");
const supportRoutes = require("./routes/support");
const workloadRoutes = require("./routes/workloads");
const notificationRoutes = require("./routes/notifications");
const rtpRoutes = require("./routes/rtp");

// Rate limit untuk endpoint login, reset & support submission publik
app.use("/api/auth/login", loginLimiter);
app.use("/api/auth/register", loginLimiter);
app.use("/api/auth/verify-recovery-key", loginLimiter);
app.use("/api/auth/emergency-reset", loginLimiter);
app.post("/api/support", loginLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/athletes", athleteRoutes);
app.use("/api/assessments", assessmentRoutes);
app.use("/api/teams", teamRouter);
app.use("/api/exercises", exerciseRouter);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/recommendations", recommendationRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/injuries", injuriesRoutes);
app.use("/api/matches", matchesRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/schedules", schedulesRoutes);
app.use("/api/recycle-bin", recycleBinRoutes);
app.use("/api/support", supportRoutes);
app.use("/api/workloads", workloadRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/rtp", rtpRoutes);

// Health check (no auth required)
app.get("/api/health", async (req, res) => {
  const dbConnected = await testConnection();
  res.json({ 
    status: "ok", 
    message: "Server is running", 
    database: dbConnected ? 'connected' : 'disconnected',
    bootId: SERVER_BOOT_ID,
    buildTag: "2026-12-01-session-check",
    timestamp: new Date().toISOString() 
  });
});

// Serve frontend static assets if present (Docker Unified Container & Production)
const possibleDistPaths = [
  path.join(__dirname, '../frontend/dist'),      // Container path (/app/frontend/dist)
  path.join(__dirname, '../../frontend/dist'),   // Local path (root/frontend/dist)
];
const frontendDistPath = possibleDistPaths.find((p) => fs.existsSync(p));

if (frontendDistPath) {
  logger.info(`✓ Serving static frontend from: ${frontendDistPath}`);
  app.use(express.static(frontendDistPath, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      }
    }
  }));

  // SPA fallback: any non-API route serves index.html without aggressive caching
  app.get(/^(?!\/api).*/, (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.sendFile(path.join(frontendDistPath, 'index.html'));
  });
}

// 404 handler for API routes or missing resources
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// Global error handling
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err);
  
  // Don't leak error details in production
  const message = process.env.NODE_ENV === 'production' 
    ? 'Internal server error' 
    : err.message;
  
  res.status(err.status || 500).json({
    error: message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
  });
});

const PORT = process.env.PORT || 5000;

// Initialize database with retry logic and start server
async function startServer(maxRetries = 10, delayMs = 3000) {
  let attempts = 0;
  while (attempts < maxRetries) {
    try {
      attempts++;
      logger.info(`Connecting to database (attempt ${attempts}/${maxRetries})...`);
      await initializeDatabase();
      logger.info('Database initialized successfully.');
      break;
    } catch (error) {
      logger.warn(`Database connection attempt ${attempts} failed: ${error.message}`);
      if (attempts >= maxRetries) {
        logger.error('Failed to initialize database after maximum retries:', error);
        process.exit(1);
      }
      logger.info(`Retrying database connection in ${delayMs / 1000}s...`);
      await new Promise((res) => setTimeout(res, delayMs));
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🚀 Server running on http://0.0.0.0:${PORT}`);
    console.log(`📊 API available at http://0.0.0.0:${PORT}/api`);
    console.log(`🗄️  Database: PostgreSQL (${process.env.DB_NAME || 'athlete_monitoring'})`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, redirectApiBrowserNavigation };
