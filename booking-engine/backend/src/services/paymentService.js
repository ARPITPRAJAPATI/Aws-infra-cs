import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { env } from '../config/env.js';

let razorpayClient = null;

function getRazorpayClient() {
  if (env.paymentMode !== 'razorpay') return null;
  if (!razorpayClient) {
    razorpayClient = new Razorpay({
      key_id: env.razorpayKeyId,
      key_secret: env.razorpayKeySecret,
    });
  }
  return razorpayClient;
}

export async function createGatewayOrder({ amountPaise, currency = 'INR', receipt, notes = {} }) {
  if (env.paymentMode === 'mock') {
    const suffix = crypto.randomBytes(6).toString('hex');
    return {
      provider: 'mock_razorpay',
      orderId: `order_mock_${suffix}`,
      amountPaise,
      currency,
      keyId: 'rzp_test_local_mock',
    };
  }

  const client = getRazorpayClient();
  const order = await client.orders.create({
    amount: amountPaise,
    currency,
    receipt,
    notes,
  });

  return {
    provider: 'razorpay',
    orderId: order.id,
    amountPaise: order.amount,
    currency: order.currency,
    keyId: env.razorpayKeyId,
  };
}

export function computeWebhookSignature(rawBodyBuffer) {
  return crypto
    .createHmac('sha256', env.razorpayWebhookSecret)
    .update(rawBodyBuffer)
    .digest('hex');
}

export function verifyWebhookSignature(rawBodyBuffer, signatureHeader) {
  if (!Buffer.isBuffer(rawBodyBuffer) || typeof signatureHeader !== 'string' || !signatureHeader) {
    return false;
  }

  const expectedHex = computeWebhookSignature(rawBodyBuffer);
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const providedBuf = Buffer.from(signatureHeader.trim(), 'utf8');

  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}
