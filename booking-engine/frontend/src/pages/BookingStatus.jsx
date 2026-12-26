import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, formatInr } from '../api.js';
import { ArrowLeft } from '../components/Icons.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

export default function BookingStatus() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const awaitingWebhook = searchParams.get('awaitingWebhook') === '1';

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api.getBooking(id);
      setBooking(res.booking);
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to fetch booking.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Brief polling while waiting for asynchronous Razorpay webhook delivery.
  useEffect(() => {
    if (!awaitingWebhook || !booking || booking.status !== 'PENDING') return undefined;
    const timer = setInterval(load, 2500);
    return () => clearInterval(timer);
  }, [awaitingWebhook, booking, load]);

  if (loading) {
    return (
      <div className="state-box">
        <p className="mono">Loading booking record...</p>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="state-box state-box--error">
        <h2>Booking not found</h2>
        <p>{error || 'Check the booking UUID and try again.'}</p>
        <Link to="/" className="btn-secondary" style={{ marginTop: 12 }}>
          <ArrowLeft />
          <span>Back to booking form</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="status-page">
      <div className="status-topbar no-print">
        <Link to="/" className="link-inline">
          <ArrowLeft />
          <span>New booking</span>
        </Link>
        <div className="status-actions">
          <button type="button" className="btn-secondary btn-sm" onClick={load}>
            Refresh status
          </button>
          <button type="button" className="btn-primary btn-sm" onClick={() => window.print()}>
            Print receipt
          </button>
        </div>
      </div>

      <section className="panel receipt-card">
        <div className="panel-head-between">
          <div>
            <div className="mono summary-code">{booking.bookingRef}</div>
            <h1 className="page-title" style={{ marginTop: 6, marginBottom: 4 }}>
              {booking.status === 'CONFIRMED'
                ? 'Engagement confirmed.'
                : 'Booking recorded — awaiting confirmation.'}
            </h1>
            <p className="page-lead" style={{ marginBottom: 0 }}>
              {booking.status === 'CONFIRMED'
                ? 'Payment signature verified and persisted in PostgreSQL.'
                : 'Status automatically updates to CONFIRMED once the signed payment webhook is processed.'}
            </p>
          </div>
          <StatusBadge status={booking.status} />
        </div>

        <div className="receipt-divider" />

        <div className="detail-grid">
          <div>
            <div className="detail-label">Service package</div>
            <div className="detail-value">
              {booking.service.code} — {booking.service.name}
            </div>
          </div>
          <div>
            <div className="detail-label">Amount</div>
            <div className="detail-value mono">{formatInr(booking.amountInr)}</div>
          </div>
          <div>
            <div className="detail-label">Client</div>
            <div className="detail-value">{booking.client.fullName}</div>
          </div>
          <div>
            <div className="detail-label">Organization</div>
            <div className="detail-value">{booking.client.company}</div>
          </div>
          <div>
            <div className="detail-label">Email</div>
            <div className="detail-value mono">{booking.client.email}</div>
          </div>
          <div>
            <div className="detail-label">Preferred start date</div>
            <div className="detail-value mono">{String(booking.preferredStartDate).slice(0, 10)}</div>
          </div>
          <div>
            <div className="detail-label">Target environment</div>
            <div className="detail-value mono">{booking.targetEnvironment}</div>
          </div>
          <div>
            <div className="detail-label">Booking UUID</div>
            <div className="detail-value mono detail-wrap">{booking.id}</div>
          </div>
        </div>

        <div className="receipt-divider" />

        <div>
          <div className="detail-label">Project requirements</div>
          <p className="receipt-summary">{booking.projectSummary}</p>
        </div>

        {booking.payment && (
          <>
            <div className="receipt-divider" />
            <div className="panel-head-between" style={{ marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: 16 }}>Payment ledger</h2>
              <StatusBadge status={booking.payment.status} />
            </div>
            <div className="detail-grid">
              <div>
                <div className="detail-label">Provider</div>
                <div className="detail-value mono">{booking.payment.provider}</div>
              </div>
              <div>
                <div className="detail-label">Order ID</div>
                <div className="detail-value mono">{booking.payment.orderId}</div>
              </div>
              <div>
                <div className="detail-label">Payment ID</div>
                <div className="detail-value mono">{booking.payment.paymentId || '—'}</div>
              </div>
              <div>
                <div className="detail-label">Webhook HMAC verified</div>
                <div className="detail-value mono">
                  {booking.payment.signatureVerified ? 'TRUE' : 'FALSE'}
                </div>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
