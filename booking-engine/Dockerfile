# Multi-stage build for Kaveri Foundry Booking Engine
# Single container serves built React frontend (dist/) + Express /api/* endpoints.

# Stage 1: Build React frontend
FROM node:22-alpine AS frontend-build
WORKDIR /build/frontend
COPY frontend/package.json ./
RUN npm install --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# Stage 2: Install backend production dependencies
FROM node:22-alpine AS backend-deps
WORKDIR /build/backend
COPY backend/package.json ./
RUN npm install --omit=dev --no-audit --no-fund

# Stage 3: Minimal non-root runtime image
FROM node:22-alpine AS runtime
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    PUBLIC_DIR=/app/public

COPY --from=backend-deps --chown=appuser:appgroup /build/backend/node_modules ./node_modules
COPY --chown=appuser:appgroup backend/package.json ./package.json
COPY --chown=appuser:appgroup backend/src ./src
COPY --from=frontend-build --chown=appuser:appgroup /build/frontend/dist ./public

USER appuser
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

CMD ["node", "src/server.js"]
