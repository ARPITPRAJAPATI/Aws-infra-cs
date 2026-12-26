import { pool } from '../db/pool.js';
import { env } from '../config/env.js';

export function getLiveness(_req, res) {
  res.status(200).json({
    status: 'ok',
    service: 'kaveri-booking-engine',
    version: env.appVersion,
    uptimeSec: Math.floor(process.uptime()),
  });
}

export async function getReadiness(_req, res) {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({
      status: 'ready',
      database: 'up',
    });
  } catch (err) {
    res.status(503).json({
      status: 'unavailable',
      database: 'down',
      error: env.isProduction ? 'Database check failed.' : err.message,
    });
  }
}

export function getPublicConfig(_req, res) {
  res.status(200).json({
    paymentMode: env.paymentMode,
    agencySiteUrl: env.agencySiteUrl,
    razorpayKeyId: env.paymentMode === 'razorpay' ? env.razorpayKeyId : 'rzp_test_local_mock',
    version: env.appVersion,
  });
}
