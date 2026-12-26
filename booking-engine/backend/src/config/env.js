import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load local .env if present (AWS injects env vars via SSM Parameter Store / runtime)
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

function resolvePaymentMode() {
  const requested = (process.env.PAYMENT_MODE || 'auto').toLowerCase();
  const hasRealKeys = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

  if (requested === 'razorpay') {
    if (!hasRealKeys) {
      throw new Error('PAYMENT_MODE=razorpay requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');
    }
    return 'razorpay';
  }

  if (requested === 'mock') {
    return 'mock';
  }

  if (hasRealKeys) {
    return 'razorpay';
  }

  if (isProduction) {
    throw new Error(
      'Missing Razorpay credentials in production. Provide RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET or explicitly set PAYMENT_MODE=mock for demo environments.'
    );
  }

  return 'mock';
}

function readSslConfig() {
  const sslEnabled = (process.env.DB_SSL || 'false').toLowerCase() === 'true';
  if (!sslEnabled) return false;

  const caPath = process.env.DB_SSL_CA_PATH;
  if (caPath && fs.existsSync(caPath)) {
    return {
      rejectUnauthorized: true,
      ca: fs.readFileSync(caPath, 'utf8'),
    };
  }

  return { rejectUnauthorized: true };
}

const defaultPublicDir = path.resolve(__dirname, '../../../frontend/dist');

export const env = {
  nodeEnv,
  isProduction,
  port: Number(process.env.PORT || 3000),
  appVersion: process.env.APP_VERSION || '1.0.0',
  databaseUrl:
    process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/agency_booking',
  dbSsl: readSslConfig(),
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  agencySiteUrl: process.env.AGENCY_SITE_URL || 'http://localhost:5173',
  publicDir: process.env.PUBLIC_DIR ? path.resolve(process.env.PUBLIC_DIR) : defaultPublicDir,
  adminApiKey: process.env.ADMIN_API_KEY || (isProduction ? '' : 'kf-local-admin-key'),
  paymentMode: resolvePaymentMode(),
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret:
    process.env.RAZORPAY_WEBHOOK_SECRET || (isProduction ? '' : 'kf-local-webhook-secret'),
};

if (isProduction && !env.adminApiKey) {
  throw new Error('ADMIN_API_KEY must be set in production.');
}

if (isProduction && !env.razorpayWebhookSecret) {
  throw new Error('RAZORPAY_WEBHOOK_SECRET must be set in production.');
}
