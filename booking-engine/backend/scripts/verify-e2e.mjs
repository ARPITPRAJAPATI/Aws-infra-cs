import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || 'nf-local-webhook-secret';
const ADMIN_API_KEY = process.env.ADMIN_API_KEY || 'nf-local-admin-key';

function sign(rawBody) {
  return crypto.createHmac('sha256', WEBHOOK_SECRET).update(rawBody).digest('hex');
}

async function reqJson(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, options);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json, headers: res.headers };
}

async function run() {
  console.log(`Verifying booking engine at ${BASE_URL}`);

  const health = await reqJson('/health');
  assert.equal(health.status, 200, 'GET /health should return 200');
  assert.equal(health.json.status, 'ok');
  console.log('  [PASS] GET /health (liveness)');

  const dbHealth = await reqJson('/health/db');
  assert.equal(dbHealth.status, 200, 'GET /health/db should return 200');
  assert.equal(dbHealth.json.database, 'up');
  console.log('  [PASS] GET /health/db (readiness)');

  const servicesRes = await reqJson('/api/services');
  assert.equal(servicesRes.status, 200);
  assert.ok(servicesRes.json.services.length >= 5, 'Expected >= 5 seeded services');
  const chosenService = servicesRes.json.services[0];
  console.log(`  [PASS] GET /api/services (${servicesRes.json.services.length} services loaded)`);

  // Attempt client-side price tampering: pass amountPaise=100, expect server to ignore it.
  const bookingRes = await reqJson('/api/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      serviceSlug: chosenService.slug,
      fullName: 'Rohan Kulkarni',
      email: 'rohan.kulkarni@narmadafreight.in',
      company: 'Narmada Freight',
      phone: '+91 9820012345',
      targetEnvironment: 'aws',
      preferredStartDate: '2027-01-15',
      projectSummary: 'Setting up an isolated Multi-AZ VPC in Mumbai for our dispatch backend and PostgreSQL workloads.',
      amountPaise: 100,
    }),
  });
  assert.equal(bookingRes.status, 201, `POST /api/bookings failed: ${JSON.stringify(bookingRes.json)}`);
  const booking = bookingRes.json.booking;
  assert.equal(booking.status, 'PENDING');
  assert.equal(
    booking.amountPaise,
    chosenService.pricePaise,
    'Server must compute price from DB, ignoring client amountPaise'
  );
  console.log(`  [PASS] POST /api/bookings (${booking.bookingRef}, PENDING, server-priced)`);

  const orderRes = await reqJson('/api/payments/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookingId: booking.id }),
  });
  assert.equal(orderRes.status, 201);
  const order = orderRes.json.order;
  assert.ok(order.orderId);
  console.log(`  [PASS] POST /api/payments/create-order (${order.orderId})`);

  // Re-calling create-order should reuse the existing open order idempotently.
  const orderRetry = await reqJson('/api/payments/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookingId: booking.id }),
  });
  assert.equal(orderRetry.status, 200);
  assert.equal(orderRetry.json.order.orderId, order.orderId);
  console.log('  [PASS] POST /api/payments/create-order idempotent reuse');

  // Invalid webhook signature must be rejected with 400.
  const eventId = `evt_verify_${crypto.randomBytes(5).toString('hex')}`;
  const paymentId = `pay_verify_${crypto.randomBytes(5).toString('hex')}`;
  const webhookPayload = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: paymentId,
          order_id: order.orderId,
          amount: booking.amountPaise,
          currency: 'INR',
          status: 'captured',
        },
      },
    },
  });

  const badWebhook = await reqJson('/api/payments/webhook', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-razorpay-signature': 'deadbeef_invalid',
      'x-razorpay-event-id': eventId,
    },
    body: webhookPayload,
  });
  assert.equal(badWebhook.status, 400);
  console.log('  [PASS] POST /api/payments/webhook rejects invalid signature (400)');

  // Valid signed webhook must confirm the booking.
  const validSignature = sign(webhookPayload);
  const goodWebhook = await reqJson('/api/payments/webhook', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-razorpay-signature': validSignature,
      'x-razorpay-event-id': eventId,
    },
    body: webhookPayload,
  });
  assert.equal(goodWebhook.status, 200);
  assert.equal(goodWebhook.json.outcome, 'confirmed');
  console.log('  [PASS] POST /api/payments/webhook confirms booking on valid HMAC');

  // Replaying exact same event_id must be ignored idempotently.
  const replayWebhook = await reqJson('/api/payments/webhook', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-razorpay-signature': validSignature,
      'x-razorpay-event-id': eventId,
    },
    body: webhookPayload,
  });
  assert.equal(replayWebhook.status, 200);
  assert.equal(replayWebhook.json.outcome, 'duplicate_ignored');
  console.log('  [PASS] POST /api/payments/webhook duplicate replay ignored');

  const updated = await reqJson(`/api/bookings/${booking.id}`);
  assert.equal(updated.status, 200);
  assert.equal(updated.json.booking.status, 'CONFIRMED');
  assert.equal(updated.json.booking.payment.signatureVerified, true);
  console.log('  [PASS] GET /api/bookings/:id returns CONFIRMED + verified payment');

  // Underpayment webhook check on a second booking.
  const b2Res = await reqJson('/api/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      serviceSlug: 'architecture-review',
      fullName: 'Meera Iyer',
      email: 'meera.iyer@deccanledger.in',
      company: 'Deccan Ledger',
      targetEnvironment: 'aws',
      preferredStartDate: '2027-01-20',
      projectSummary: 'Quarterly FinOps review across our staging and production Mumbai accounts.',
    }),
  });
  const b2 = b2Res.json.booking;
  const o2Res = await reqJson('/api/payments/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookingId: b2.id }),
  });
  const badAmtBody = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: `pay_amt_${crypto.randomBytes(4).toString('hex')}`,
          order_id: o2Res.json.order.orderId,
          amount: 100,
          currency: 'INR',
          status: 'captured',
        },
      },
    },
  });
  const badAmtHook = await reqJson('/api/payments/webhook', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-razorpay-signature': sign(badAmtBody),
      'x-razorpay-event-id': `evt_amt_${crypto.randomBytes(4).toString('hex')}`,
    },
    body: badAmtBody,
  });
  assert.equal(badAmtHook.status, 200);
  assert.equal(badAmtHook.json.outcome, 'amount_mismatch');
  const b2Check = await reqJson(`/api/bookings/${b2.id}`);
  assert.equal(b2Check.json.booking.status, 'PENDING');
  console.log('  [PASS] Webhook amount mismatch blocked (booking stays PENDING)');

  // Admin auth check.
  const unauthAdmin = await reqJson('/api/admin/bookings');
  assert.equal(unauthAdmin.status, 401);
  const badAdmin = await reqJson('/api/admin/bookings', {
    headers: { 'x-admin-api-key': 'wrong-key' },
  });
  assert.equal(badAdmin.status, 403);
  const goodAdmin = await reqJson('/api/admin/bookings', {
    headers: { 'x-admin-api-key': ADMIN_API_KEY },
  });
  assert.equal(goodAdmin.status, 200);
  assert.ok(goodAdmin.json.summary.confirmedCount >= 1);
  console.log(
    `  [PASS] GET /api/admin/bookings enforced (total=${goodAdmin.json.summary.totalCount}, confirmed=${goodAdmin.json.summary.confirmedCount})`
  );

  console.log('\nAll Phase 1 verification checks passed.');
}

run().catch((err) => {
  console.error('\nVerification FAILED:', err);
  process.exit(1);
});
