FROM node:18-alpine

WORKDIR /app

# Install system dependencies
RUN apk add --no-cache \
  bash \
  curl \
  git \
  build-base \
  python3

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy application code
COPY src ./src
COPY public ./public

# Create necessary directories
RUN mkdir -p logs audit-logs data

# Expose port
EXPOSE 3333

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:3333/api/machine/health || exit 1

# Start application
CMD ["node", "src/index.js"]
