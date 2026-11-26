# Use official Node.js lightweight Alpine image
FROM node:20-alpine

# Set working directory inside container
WORKDIR /app

# Set environment
ENV NODE_ENV=production
ENV DOCKER=true

# Copy package manifests first for efficient layer caching
COPY package*.json ./

# Install only production dependencies
RUN npm ci --omit=dev

# Copy application source code
COPY . .

# Ensure logs directory exists
RUN mkdir -p logs

# Expose backend API port
EXPOSE 5000

# Health check using native Node.js script (avoids busybox wget flag issues)
HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=5 \
  CMD node healthcheck.js

# Start the Node.js server
CMD ["npm", "start"]
