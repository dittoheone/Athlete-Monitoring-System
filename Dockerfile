# ==============================================================================
# Multi-stage Dockerfile: Athlete Monitoring System (AMS) Unified Container
# Builds React Frontend and runs Node.js Backend together in ONE lightweight image
# ==============================================================================

# --- Stage 1: Build React Frontend ---
FROM node:20-alpine AS frontend-builder
WORKDIR /build/frontend

# Avoid playwright downloading heavy browser binaries
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# --- Stage 2: Production Unified App ---
FROM node:20-alpine
WORKDIR /app

ENV NODE_ENV=production
ENV DOCKER=true
ENV PORT=5000

# Install backend dependencies
COPY backend/package*.json ./
RUN npm ci --omit=dev

# Copy backend source code
COPY backend/ ./

# Copy compiled frontend from Stage 1 into /app/frontend/dist
COPY --from=frontend-builder /build/frontend/dist /app/frontend/dist

# Copy full database seed script so fresh Docker Postgres volumes auto-seed on startup
COPY database_seed.sql ./database_seed.sql

# Ensure logs directory exists
RUN mkdir -p /app/logs

# Expose Web UI & API port
EXPOSE 5000

# Health check using native Node.js script
HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=5 \
  CMD node healthcheck.js

# Start the unified server
CMD ["node", "src/server.js"]
