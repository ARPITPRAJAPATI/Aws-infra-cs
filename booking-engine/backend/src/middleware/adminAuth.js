import crypto from 'node:crypto';
import { env } from '../config/env.js';

export function requireAdminKey(req, res, next) {
  const provided = req.headers['x-admin-api-key'];
  if (typeof provided !== 'string' || provided.length === 0) {
    return res.status(401).json({ error: 'Missing admin API key.' });
  }

  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(env.adminApiKey, 'utf8');

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return res.status(403).json({ error: 'Invalid admin API key.' });
  }

  return next();
}
