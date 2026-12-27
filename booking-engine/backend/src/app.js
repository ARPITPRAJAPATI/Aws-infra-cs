import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { requestLogger } from './middleware/requestLogger.js';
import { asyncHandler, errorHandler } from './middleware/errorHandler.js';
import { getLiveness, getReadiness } from './controllers/healthController.js';
import { postWebhook } from './controllers/paymentController.js';
import { apiRouter } from './routes/index.js';

export function createApp() {
  const app = express();

  // Trust ALB / reverse proxy headers so rate limiting and client IPs work cleanly.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  const forceHttpsCsp = (process.env.FORCE_HTTPS_CSP || 'false').toLowerCase() === 'true';

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", 'https://checkout.razorpay.com'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:'],
          frameSrc: ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com'],
          connectSrc: ["'self'", 'https://api.razorpay.com', 'https://lumberjack.razorpay.com'],
          upgradeInsecureRequests: forceHttpsCsp ? [] : null,
        },
      },
    })
  );

  app.use(requestLogger);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'x-admin-api-key', 'x-request-id'],
    })
  );

  // Health probes mounted without rate limits for ALB target checks.
  app.get('/health', getLiveness);
  app.get('/health/db', asyncHandler(getReadiness));

  // IMPORTANT: Webhook MUST receive raw Buffer body before express.json() for HMAC verification.
  app.post(
    '/api/payments/webhook',
    express.raw({ type: 'application/json', limit: '1mb' }),
    asyncHandler(postWebhook)
  );

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down.', code: 'RATE_LIMITED' },
  });

  app.use('/api', apiLimiter, express.json({ limit: '256kb' }), apiRouter);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.', code: 'NOT_FOUND' });
  });

  // Serve built React booking frontend from dist/ when available.
  const indexHtmlPath = path.join(env.publicDir, 'index.html');
  if (fs.existsSync(indexHtmlPath)) {
    app.use(
      express.static(env.publicDir, {
        index: false,
        maxAge: env.isProduction ? '1d' : 0,
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(indexHtmlPath);
    });
  } else {
    app.get('/', (_req, res) => {
      res.status(200).json({
        service: 'navya-booking-engine',
        note: 'Frontend dist/ not built yet. Run booking-engine/frontend build or start via Docker.',
      });
    });
  }

  app.use(errorHandler);
  return app;
}
