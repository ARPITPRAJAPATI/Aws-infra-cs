import crypto from 'node:crypto';
import { pool } from '../db/pool.js';
import { AppError } from '../middleware/errorHandler.js';
import { createGatewayOrder } from './paymentService.js';
import { env } from '../config/env.js';

function formatService(row) {
  return {
    id: row.id,
    slug: row.slug,
    code: row.code,
    name: row.name,
    category: row.category,
    summary: row.summary,
    deliverables: Array.isArray(row.deliverables) ? row.deliverables : [],
    durationLabel: row.duration_label,
    tierLabel: row.tier_label,
    pricePaise: row.price_paise,
    priceInr: Math.round(row.price_paise / 100),
    currency: 'INR',
  };
}

function generateBookingRef() {
  const year = new Date().getFullYear();
  const code = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `KF-${year}-${code}`;
}

export async function listServices() {
  const result = await pool.query(
    `SELECT id, slug, code, name, category, summary, deliverables,
            duration_label, tier_label, price_paise
     FROM services
     WHERE is_active = TRUE
     ORDER BY sort_order ASC, code ASC`
  );
  return result.rows.map(formatService);
}

export async function listPricing() {
  const services = await listServices();
  return services.map((s) => ({
    code: s.code,
    slug: s.slug,
    name: s.name,
    category: s.category,
    tierLabel: s.tierLabel,
    durationLabel: s.durationLabel,
    pricePaise: s.pricePaise,
    priceInr: s.priceInr,
    currency: s.currency,
  }));
}

export async function createBooking(input) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const serviceRes = await client.query(
      `SELECT id, slug, code, name, price_paise, duration_label, tier_label
       FROM services
       WHERE slug = $1 AND is_active = TRUE`,
      [input.serviceSlug]
    );

    if (serviceRes.rowCount === 0) {
      throw new AppError(404, 'Selected service was not found.', 'SERVICE_NOT_FOUND');
    }

    const service = serviceRes.rows[0];

    const clientRes = await client.query(
      `INSERT INTO clients (full_name, email, company, phone)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO UPDATE SET
         full_name  = EXCLUDED.full_name,
         company    = EXCLUDED.company,
         phone      = COALESCE(EXCLUDED.phone, clients.phone),
         updated_at = NOW()
       RETURNING id, full_name, email, company, phone`,
      [
        input.fullName,
        input.email.toLowerCase(),
        input.company,
        input.phone || null,
      ]
    );

    const clientRow = clientRes.rows[0];
    const bookingRef = generateBookingRef();

    // Price is always sourced from the services table — client payload amounts are never trusted.
    const bookingRes = await client.query(
      `INSERT INTO bookings (
         booking_ref, client_id, service_id, project_summary,
         target_environment, preferred_start_date, currency, amount_paise, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, 'INR', $7, 'PENDING')
       RETURNING id, booking_ref, project_summary, target_environment,
                 preferred_start_date, currency, amount_paise, status,
                 confirmed_at, created_at`,
      [
        bookingRef,
        clientRow.id,
        service.id,
        input.projectSummary,
        input.targetEnvironment,
        input.preferredStartDate,
        service.price_paise,
      ]
    );

    await client.query('COMMIT');

    const booking = bookingRes.rows[0];
    return {
      id: booking.id,
      bookingRef: booking.booking_ref,
      status: booking.status,
      currency: booking.currency,
      amountPaise: booking.amount_paise,
      amountInr: Math.round(booking.amount_paise / 100),
      projectSummary: booking.project_summary,
      targetEnvironment: booking.target_environment,
      preferredStartDate: booking.preferred_start_date,
      confirmedAt: booking.confirmed_at,
      createdAt: booking.created_at,
      client: {
        fullName: clientRow.full_name,
        email: clientRow.email,
        company: clientRow.company,
        phone: clientRow.phone,
      },
      service: {
        slug: service.slug,
        code: service.code,
        name: service.name,
        durationLabel: service.duration_label,
        tierLabel: service.tier_label,
      },
      payment: null,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function getBookingById(bookingId) {
  const result = await pool.query(
    `SELECT b.id, b.booking_ref, b.project_summary, b.target_environment,
            b.preferred_start_date, b.currency, b.amount_paise, b.status,
            b.confirmed_at, b.created_at, b.updated_at,
            c.full_name, c.email, c.company, c.phone,
            s.slug AS service_slug, s.code AS service_code, s.name AS service_name,
            s.duration_label, s.tier_label,
            p.provider AS payment_provider, p.razorpay_order_id,
            p.razorpay_payment_id, p.status AS payment_status,
            p.signature_verified, p.updated_at AS payment_updated_at
     FROM bookings b
     JOIN clients c ON c.id = b.client_id
     JOIN services s ON s.id = b.service_id
     LEFT JOIN LATERAL (
       SELECT provider, razorpay_order_id, razorpay_payment_id,
              status, signature_verified, updated_at
       FROM payments
       WHERE booking_id = b.id
       ORDER BY created_at DESC
       LIMIT 1
     ) p ON TRUE
     WHERE b.id = $1`,
    [bookingId]
  );

  if (result.rowCount === 0) {
    throw new AppError(404, 'Booking not found.', 'BOOKING_NOT_FOUND');
  }

  const row = result.rows[0];
  return {
    id: row.id,
    bookingRef: row.booking_ref,
    status: row.status,
    currency: row.currency,
    amountPaise: row.amount_paise,
    amountInr: Math.round(row.amount_paise / 100),
    projectSummary: row.project_summary,
    targetEnvironment: row.target_environment,
    preferredStartDate: row.preferred_start_date,
    confirmedAt: row.confirmed_at,
    createdAt: row.created_at,
    client: {
      fullName: row.full_name,
      email: row.email,
      company: row.company,
      phone: row.phone,
    },
    service: {
      slug: row.service_slug,
      code: row.service_code,
      name: row.service_name,
      durationLabel: row.duration_label,
      tierLabel: row.tier_label,
    },
    payment: row.razorpay_order_id
      ? {
          provider: row.payment_provider,
          orderId: row.razorpay_order_id,
          paymentId: row.razorpay_payment_id,
          status: row.payment_status,
          signatureVerified: row.signature_verified,
          updatedAt: row.payment_updated_at,
        }
      : null,
  };
}

export async function createPaymentOrderForBooking(bookingId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const bookingRes = await client.query(
      `SELECT b.id, b.booking_ref, b.amount_paise, b.currency, b.status,
              c.full_name, c.email, c.phone, s.name AS service_name
       FROM bookings b
       JOIN clients c ON c.id = b.client_id
       JOIN services s ON s.id = b.service_id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [bookingId]
    );

    if (bookingRes.rowCount === 0) {
      throw new AppError(404, 'Booking not found.', 'BOOKING_NOT_FOUND');
    }

    const booking = bookingRes.rows[0];
    if (booking.status === 'CONFIRMED') {
      throw new AppError(409, 'Booking is already confirmed.', 'BOOKING_ALREADY_CONFIRMED');
    }
    if (booking.status === 'CANCELLED') {
      throw new AppError(409, 'Cannot initiate payment for a cancelled booking.', 'BOOKING_CANCELLED');
    }

    // Reuse an existing open payment order for the same booking (idempotent retry).
    const existingRes = await client.query(
      `SELECT provider, razorpay_order_id, amount_paise, currency, status
       FROM payments
       WHERE booking_id = $1 AND status IN ('CREATED', 'AUTHORIZED')
       ORDER BY created_at DESC
       LIMIT 1`,
      [booking.id]
    );

    if (existingRes.rowCount > 0) {
      const existing = existingRes.rows[0];
      await client.query('COMMIT');
      return {
        bookingId: booking.id,
        bookingRef: booking.booking_ref,
        provider: existing.provider,
        paymentMode: env.paymentMode,
        orderId: existing.razorpay_order_id,
        amountPaise: existing.amount_paise,
        currency: existing.currency,
        keyId: env.paymentMode === 'razorpay' ? env.razorpayKeyId : 'rzp_test_local_mock',
        prefill: {
          name: booking.full_name,
          email: booking.email,
          contact: booking.phone || undefined,
        },
        serviceName: booking.service_name,
        reused: true,
      };
    }

    const gatewayOrder = await createGatewayOrder({
      amountPaise: booking.amount_paise,
      currency: booking.currency,
      receipt: booking.booking_ref,
      notes: {
        bookingId: booking.id,
        bookingRef: booking.booking_ref,
      },
    });

    await client.query(
      `INSERT INTO payments (
         booking_id, provider, razorpay_order_id, amount_paise, currency, status
       )
       VALUES ($1, $2, $3, $4, $5, 'CREATED')`,
      [
        booking.id,
        gatewayOrder.provider,
        gatewayOrder.orderId,
        gatewayOrder.amountPaise,
        gatewayOrder.currency,
      ]
    );

    await client.query('COMMIT');

    return {
      bookingId: booking.id,
      bookingRef: booking.booking_ref,
      provider: gatewayOrder.provider,
      paymentMode: env.paymentMode,
      orderId: gatewayOrder.orderId,
      amountPaise: gatewayOrder.amountPaise,
      currency: gatewayOrder.currency,
      keyId: gatewayOrder.keyId,
      prefill: {
        name: booking.full_name,
        email: booking.email,
        contact: booking.phone || undefined,
      },
      serviceName: booking.service_name,
      reused: false,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function processVerifiedWebhook({ eventId, eventType, payload }) {
  const paymentEntity = payload?.payload?.payment?.entity || {};
  const orderEntity = payload?.payload?.order?.entity || {};

  const razorpayOrderId = paymentEntity.order_id || orderEntity.id || null;
  const razorpayPaymentId = paymentEntity.id || null;
  const reportedAmount = paymentEntity.amount ?? orderEntity.amount ?? null;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Atomic idempotency guard: if event_id already exists, ignore cleanly.
    const ledgerRes = await client.query(
      `INSERT INTO webhook_events (
         event_id, event_type, razorpay_order_id, razorpay_payment_id, payload
       )
       VALUES ($1, $2, $3, $4, $5::jsonb)
       ON CONFLICT (event_id) DO NOTHING
       RETURNING event_id`,
      [eventId, eventType, razorpayOrderId, razorpayPaymentId, JSON.stringify(payload)]
    );

    if (ledgerRes.rowCount === 0) {
      await client.query('COMMIT');
      return { outcome: 'duplicate_ignored', eventId };
    }

    if (!razorpayOrderId) {
      await client.query('COMMIT');
      return { outcome: 'ignored_no_order_id', eventId };
    }

    const rowRes = await client.query(
      `SELECT p.id AS payment_id, p.booking_id, p.status AS payment_status,
              b.amount_paise AS expected_amount_paise, b.status AS booking_status
       FROM payments p
       JOIN bookings b ON b.id = p.booking_id
       WHERE p.razorpay_order_id = $1
       FOR UPDATE OF p, b`,
      [razorpayOrderId]
    );

    if (rowRes.rowCount === 0) {
      await client.query('COMMIT');
      return { outcome: 'ignored_unknown_order', eventId, orderId: razorpayOrderId };
    }

    const record = rowRes.rows[0];

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      if (reportedAmount !== null && Number(reportedAmount) !== Number(record.expected_amount_paise)) {
        await client.query(
          `UPDATE payments
           SET status = 'FAILED',
               failure_reason = $2,
               signature_verified = TRUE,
               updated_at = NOW()
           WHERE id = $1 AND status <> 'CAPTURED'`,
          [
            record.payment_id,
            `Amount mismatch: expected ${record.expected_amount_paise}, received ${reportedAmount}`,
          ]
        );
        await client.query('COMMIT');
        return {
          outcome: 'amount_mismatch',
          eventId,
          bookingId: record.booking_id,
          orderId: razorpayOrderId,
        };
      }

      await client.query(
        `UPDATE payments
         SET status = 'CAPTURED',
             razorpay_payment_id = COALESCE($2, razorpay_payment_id),
             signature_verified = TRUE,
             failure_reason = NULL,
             updated_at = NOW()
         WHERE id = $1`,
        [record.payment_id, razorpayPaymentId]
      );

      await client.query(
        `UPDATE bookings
         SET status = 'CONFIRMED',
             confirmed_at = COALESCE(confirmed_at, NOW()),
             updated_at = NOW()
         WHERE id = $1`,
        [record.booking_id]
      );

      await client.query('COMMIT');
      return {
        outcome: 'confirmed',
        eventId,
        bookingId: record.booking_id,
        orderId: razorpayOrderId,
        paymentId: razorpayPaymentId,
      };
    }

    if (eventType === 'payment.failed') {
      await client.query(
        `UPDATE payments
         SET status = 'FAILED',
             razorpay_payment_id = COALESCE($2, razorpay_payment_id),
             signature_verified = TRUE,
             failure_reason = $3,
             updated_at = NOW()
         WHERE id = $1 AND status <> 'CAPTURED'`,
        [
          record.payment_id,
          razorpayPaymentId,
          paymentEntity.error_description || 'Payment failed at gateway.',
        ]
      );

      await client.query('COMMIT');
      return {
        outcome: 'marked_failed',
        eventId,
        bookingId: record.booking_id,
        orderId: razorpayOrderId,
      };
    }

    await client.query('COMMIT');
    return { outcome: 'event_recorded', eventId, eventType };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function listAdminBookings({ status, limit = 50 }) {
  const params = [];
  const clauses = [];

  if (status && ['PENDING', 'CONFIRMED', 'CANCELLED'].includes(status)) {
    params.push(status);
    clauses.push(`b.status = $${params.length}`);
  }

  params.push(Math.min(Math.max(Number(limit) || 50, 1), 200));
  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';

  const bookingsRes = await pool.query(
    `SELECT b.id, b.booking_ref, b.status, b.amount_paise, b.currency,
            b.target_environment, b.preferred_start_date, b.project_summary,
            b.confirmed_at, b.created_at,
            c.full_name, c.email, c.company,
            s.code AS service_code, s.name AS service_name,
            p.razorpay_order_id, p.razorpay_payment_id, p.status AS payment_status,
            p.provider AS payment_provider, p.signature_verified
     FROM bookings b
     JOIN clients c ON c.id = b.client_id
     JOIN services s ON s.id = b.service_id
     LEFT JOIN LATERAL (
       SELECT razorpay_order_id, razorpay_payment_id, status, provider, signature_verified
       FROM payments
       WHERE booking_id = b.id
       ORDER BY created_at DESC
       LIMIT 1
     ) p ON TRUE
     ${whereSql}
     ORDER BY b.created_at DESC
     LIMIT $${params.length}`,
    params
  );

  const summaryRes = await pool.query(
    `SELECT
       COUNT(*)::int AS total_count,
       COUNT(*) FILTER (WHERE status = 'PENDING')::int AS pending_count,
       COUNT(*) FILTER (WHERE status = 'CONFIRMED')::int AS confirmed_count,
       COUNT(*) FILTER (WHERE status = 'CANCELLED')::int AS cancelled_count,
       COALESCE(SUM(amount_paise) FILTER (WHERE status = 'CONFIRMED'), 0)::bigint AS confirmed_revenue_paise
     FROM bookings`
  );

  const summary = summaryRes.rows[0];
  return {
    summary: {
      totalCount: summary.total_count,
      pendingCount: summary.pending_count,
      confirmedCount: summary.confirmed_count,
      cancelledCount: summary.cancelled_count,
      confirmedRevenuePaise: Number(summary.confirmed_revenue_paise),
      confirmedRevenueInr: Math.round(Number(summary.confirmed_revenue_paise) / 100),
    },
    bookings: bookingsRes.rows.map((row) => ({
      id: row.id,
      bookingRef: row.booking_ref,
      status: row.status,
      amountPaise: row.amount_paise,
      amountInr: Math.round(row.amount_paise / 100),
      currency: row.currency,
      targetEnvironment: row.target_environment,
      preferredStartDate: row.preferred_start_date,
      projectSummary: row.project_summary,
      confirmedAt: row.confirmed_at,
      createdAt: row.created_at,
      clientName: row.full_name,
      clientEmail: row.email,
      company: row.company,
      serviceCode: row.service_code,
      serviceName: row.service_name,
      paymentOrderId: row.razorpay_order_id,
      paymentId: row.razorpay_payment_id,
      paymentStatus: row.payment_status,
      paymentProvider: row.payment_provider,
      signatureVerified: row.signature_verified,
    })),
  };
}
