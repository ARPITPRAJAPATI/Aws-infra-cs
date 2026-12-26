import crypto from 'node:crypto';
import { z } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  createPaymentOrderForBooking,
  processVerifiedWebhook,
  getBookingById,
} from '../services/bookingService.js';
import {
  computeWebhookSignature,
  verifyWebhookSignature,
} from '../services/paymentService.js';
import { logger } from '../utils/logger.js';

const createOrderSchema = z.object({
  bookingId: z.string().uuid('bookingId must be a valid UUID.'),
});

const mockConfirmSchema = z.object({
  bookingId: z.string().uuid(),
  orderId: z.string().min(5).max(120),
  outcome: z.enum(['captured', 'failed']).default('captured'),
});

export async function postCreateOrder(req, res) {
  const { bookingId } = createOrderSchema.parse(req.body);
  const order = await createPaymentOrderForBooking(bookingId);
  res.status(order.reused ? 200 : 201).json({ order });
}

export async function postWebhook(req, res) {
  const rawBody = req.body;
  const signature = req.headers['x-razorpay-signature'];

  if (!verifyWebhookSignature(rawBody, signature)) {
    logger.warn('Rejected webhook with invalid signature', {
      requestId: req.requestId,
      hasSignature: Boolean(signature),
    });
    return res.status(400).json({
      error: 'Invalid webhook signature.',
      code: 'INVALID_SIGNATURE',
    });
  }

  let payload;
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return res.status(400).json({ error: 'Malformed webhook JSON.', code: 'INVALID_JSON' });
  }

  const headerEventId = req.headers['x-razorpay-event-id'];
  const eventType = typeof payload?.event === 'string' ? payload.event : 'unknown';
  const eventId =
    typeof headerEventId === 'string' && headerEventId.length > 0
      ? headerEventId
      : `hash_${crypto.createHash('sha256').update(rawBody).digest('hex')}`;

  const result = await processVerifiedWebhook({ eventId, eventType, payload });

  logger.info('Processed payment webhook', {
    requestId: req.requestId,
    eventId,
    eventType,
    outcome: result.outcome,
    bookingId: result.bookingId,
  });

  return res.status(200).json({ received: true, ...result });
}

// Local-only helper that constructs a real signed webhook payload and routes it
// through the exact same HMAC verification + transactional idempotency handler.
export async function postMockConfirm(req, res) {
  if (env.paymentMode !== 'mock') {
    throw new AppError(404, 'Mock confirmation is disabled when Razorpay mode is active.', 'NOT_FOUND');
  }

  const { bookingId, orderId, outcome } = mockConfirmSchema.parse(req.body);
  const booking = await getBookingById(bookingId);

  if (!booking.payment || booking.payment.orderId !== orderId) {
    throw new AppError(404, 'Payment order does not match this booking.', 'ORDER_NOT_FOUND');
  }

  const eventType = outcome === 'captured' ? 'payment.captured' : 'payment.failed';
  const paymentId = `pay_mock_${crypto.randomBytes(6).toString('hex')}`;
  const eventId = `evt_mock_${crypto.randomBytes(6).toString('hex')}`;

  const payloadObject = {
    event: eventType,
    payload: {
      payment: {
        entity: {
          id: paymentId,
          order_id: orderId,
          amount: booking.amountPaise,
          currency: booking.currency,
          status: outcome,
          error_description: outcome === 'failed' ? 'Simulated bank decline (local test mode).' : undefined,
        },
      },
    },
  };

  const rawBody = Buffer.from(JSON.stringify(payloadObject), 'utf8');
  const signature = computeWebhookSignature(rawBody);

  if (!verifyWebhookSignature(rawBody, signature)) {
    throw new AppError(500, 'Internal signature verification failed.');
  }

  const result = await processVerifiedWebhook({
    eventId,
    eventType,
    payload: payloadObject,
  });

  const updatedBooking = await getBookingById(bookingId);
  res.status(200).json({
    simulated: true,
    webhookOutcome: result.outcome,
    eventId,
    booking: updatedBooking,
  });
}
