# Multi-stage build: 1. Build React SPA, 2. Serve with Nginx

# --- Stage 1: Build static assets ---
FROM node:20-alpine AS builder

WORKDIR /app

# Prevent heavy browser download during playwright install
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

# Copy dependency manifests
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy frontend source files
COPY . .

# Build production bundle
RUN npm run build

# --- Stage 2: Serve with lightweight Nginx ---
FROM nginx:alpine

# Remove default nginx website
RUN rm -rf /usr/share/nginx/html/*

# Copy build output from Stage 1
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy custom Nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose HTTP port
EXPOSE 80

# Run Nginx in foreground
CMD ["nginx", "-g", "daemon off;"]
