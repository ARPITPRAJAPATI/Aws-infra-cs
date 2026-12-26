import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, formatInr } from '../api.js';
import { ArrowRight, CheckTick } from '../components/Icons.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector('script[data-razorpay-checkout="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.razorpayCheckout = 'true';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function defaultStartDate() {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toISOString().slice(0, 10);
}

export default function BookingFlow({ appConfig }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedSlug = searchParams.get('service') || '';

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedSlug, setSelectedSlug] = useState('');
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    company: '',
    phone: '',
    targetEnvironment: 'aws',
    preferredStartDate: defaultStartDate(),
    projectSummary: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const [pendingBooking, setPendingBooking] = useState(null);
  const [paymentOrder, setPaymentOrder] = useState(null);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getServices()
      .then((res) => {
        if (!active) return;
        const list = res.services || [];
        setServices(list);
        const match = list.find((s) => s.slug === preselectedSlug);
        setSelectedSlug(match ? match.slug : list[0]?.slug || '');
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err.message || 'Unable to load services from backend.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [preselectedSlug]);

  const selectedService = useMemo(
    () => services.find((s) => s.slug === selectedSlug) || null,
    [services, selectedSlug]
  );

  function updateField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  }

  async function handleCreateBooking(e) {
    e.preventDefault();
    setSubmitError('');
    setFieldErrors({});
    setSubmitting(true);

    try {
      const bookingRes = await api.createBooking({
        serviceSlug: selectedSlug,
        ...form,
      });
      const booking = bookingRes.booking;
      setPendingBooking(booking);

      const orderRes = await api.createOrder(booking.id);
      setPaymentOrder(orderRes.order);
    } catch (err) {
      setSubmitError(err.message || 'Could not create booking.');
      if (Array.isArray(err.details)) {
        const mapped = {};
        for (const issue of err.details) {
          if (issue.field) mapped[issue.field] = issue.message;
        }
        setFieldErrors(mapped);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRazorpayCheckout() {
    if (!paymentOrder || !pendingBooking) return;
    setPaying(true);
    setSubmitError('');

    const loaded = await loadRazorpayScript();
    if (!loaded || !window.Razorpay) {
      setSubmitError('Razorpay checkout script failed to load. Check network access.');
      setPaying(false);
      return;
    }

    const rzp = new window.Razorpay({
      key: paymentOrder.keyId,
      amount: paymentOrder.amountPaise,
      currency: paymentOrder.currency,
      name: 'Kaveri Foundry',
      description: `${pendingBooking.service.code} — ${pendingBooking.service.name}`,
      order_id: paymentOrder.orderId,
      prefill: paymentOrder.prefill,
      notes: {
        bookingRef: pendingBooking.bookingRef,
      },
      theme: { color: '#181817' },
      handler: () => {
        // Final confirmation strictly depends on the signed server webhook.
        navigate(`/bookings/${pendingBooking.id}?awaitingWebhook=1`);
      },
      modal: {
        ondismiss: () => setPaying(false),
      },
    });

    rzp.on('payment.failed', (resp) => {
      setSubmitError(resp?.error?.description || 'Payment failed in Razorpay checkout.');
      setPaying(false);
    });

    rzp.open();
  }

  async function handleMockWebhook(outcome) {
    if (!paymentOrder || !pendingBooking) return;
    setPaying(true);
    setSubmitError('');

    try {
      await api.mockConfirm({
        bookingId: pendingBooking.id,
        orderId: paymentOrder.orderId,
        outcome,
      });
      navigate(`/bookings/${pendingBooking.id}`);
    } catch (err) {
      setSubmitError(err.message || 'Simulated webhook failed.');
      setPaying(false);
    }
  }

  if (loading) {
    return (
      <div className="state-box">
        <p className="mono">Loading service catalog from PostgreSQL...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="state-box state-box--error">
        <h2>Backend unreachable</h2>
        <p>{loadError}</p>
        <p className="mono">Verify Express server and PostgreSQL are running on port 3000.</p>
      </div>
    );
  }

  const isMockMode = (paymentOrder?.paymentMode || appConfig?.paymentMode) === 'mock';

  return (
    <div className="booking-layout">
      <div className="booking-main">
        <div className="page-header">
          <div className="eyebrow-row">
            <span className="pill pill--blue">Booking Engine</span>
            {isMockMode && <span className="pill pill--yellow">Local Mock Payment Mode</span>}
          </div>
          <h1 className="page-title">
            {pendingBooking ? 'Complete payment verification.' : 'Schedule an infrastructure engagement.'}
          </h1>
          <p className="page-lead">
            {pendingBooking
              ? 'Your booking is saved as PENDING in PostgreSQL. It transitions to CONFIRMED only after signed webhook verification.'
              : 'Choose a fixed-scope package, submit project context, and proceed to Razorpay checkout.'}
          </p>
        </div>

        {submitError && (
          <div className="alert alert--error" role="alert">
            {submitError}
          </div>
        )}

        {!pendingBooking ? (
          <form onSubmit={handleCreateBooking} className="flow-sections" noValidate>
            <section className="panel">
              <div className="panel-head">
                <span className="mono step-num">01</span>
                <h2>Select service package</h2>
              </div>

              <div className="service-picker">
                {services.map((svc) => {
                  const active = svc.slug === selectedSlug;
                  return (
                    <button
                      key={svc.slug}
                      type="button"
                      className={`service-option ${active ? 'is-selected' : ''}`}
                      onClick={() => setSelectedSlug(svc.slug)}
                    >
                      <div className="service-option-top">
                        <span className="mono option-code">{svc.code}</span>
                        <span className="option-price mono">{formatInr(svc.priceInr)}</span>
                      </div>
                      <div className="option-name">{svc.name}</div>
                      <div className="option-meta">
                        <span>{svc.tierLabel}</span>
                        <span>·</span>
                        <span>{svc.durationLabel}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="panel">
              <div className="panel-head">
                <span className="mono step-num">02</span>
                <h2>Client &amp; project details</h2>
              </div>

              <div className="form-grid">
                <label className="field">
                  <span>Full name</span>
                  <input
                    type="text"
                    required
                    placeholder="Ananya Deshmukh"
                    value={form.fullName}
                    onChange={(e) => updateField('fullName', e.target.value)}
                  />
                  {fieldErrors.fullName && <small className="field-error">{fieldErrors.fullName}</small>}
                </label>

                <label className="field">
                  <span>Work email</span>
                  <input
                    type="email"
                    required
                    placeholder="ananya@company.in"
                    value={form.email}
                    onChange={(e) => updateField('email', e.target.value)}
                  />
                  {fieldErrors.email && <small className="field-error">{fieldErrors.email}</small>}
                </label>

                <label className="field">
                  <span>Organization</span>
                  <input
                    type="text"
                    required
                    placeholder="Sahyadri Health"
                    value={form.company}
                    onChange={(e) => updateField('company', e.target.value)}
                  />
                  {fieldErrors.company && <small className="field-error">{fieldErrors.company}</small>}
                </label>

                <label className="field">
                  <span>Phone (optional)</span>
                  <input
                    type="tel"
                    placeholder="+91 98200 12345"
                    value={form.phone}
                    onChange={(e) => updateField('phone', e.target.value)}
                  />
                  {fieldErrors.phone && <small className="field-error">{fieldErrors.phone}</small>}
                </label>

                <label className="field">
                  <span>Target environment</span>
                  <select
                    value={form.targetEnvironment}
                    onChange={(e) => updateField('targetEnvironment', e.target.value)}
                  >
                    <option value="aws">AWS (Primary cloud)</option>
                    <option value="hybrid">Hybrid (AWS + on-prem)</option>
                    <option value="on_prem">On-prem migration</option>
                    <option value="undecided">Decide during discovery</option>
                  </select>
                </label>

                <label className="field">
                  <span>Preferred start date</span>
                  <input
                    type="date"
                    required
                    value={form.preferredStartDate}
                    onChange={(e) => updateField('preferredStartDate', e.target.value)}
                  />
                  {fieldErrors.preferredStartDate && (
                    <small className="field-error">{fieldErrors.preferredStartDate}</small>
                  )}
                </label>

                <label className="field field--full">
                  <span>Project requirements &amp; constraints</span>
                  <textarea
                    rows={4}
                    required
                    placeholder="Describe your current AWS setup, traffic profile, compliance needs, or target launch window."
                    value={form.projectSummary}
                    onChange={(e) => updateField('projectSummary', e.target.value)}
                  />
                  {fieldErrors.projectSummary && (
                    <small className="field-error">{fieldErrors.projectSummary}</small>
                  )}
                </label>
              </div>

              <div className="form-actions">
                <button type="submit" className="btn-primary" disabled={submitting || !selectedSlug}>
                  <span>{submitting ? 'Creating booking...' : 'Create booking & continue to payment'}</span>
                  <ArrowRight />
                </button>
                <span className="mono form-hint">Creates PENDING row · Price read from DB</span>
              </div>
            </section>
          </form>
        ) : (
          <section className="panel">
            <div className="panel-head-between">
              <div className="panel-head" style={{ marginBottom: 0 }}>
                <span className="mono step-num">03</span>
                <h2>Payment order ready</h2>
              </div>
              <StatusBadge status={pendingBooking.status} />
            </div>

            <div className="detail-grid">
              <div>
                <div className="detail-label">Booking reference</div>
                <div className="detail-value mono">{pendingBooking.bookingRef}</div>
              </div>
              <div>
                <div className="detail-label">Gateway order ID</div>
                <div className="detail-value mono">{paymentOrder?.orderId}</div>
              </div>
              <div>
                <div className="detail-label">Client</div>
                <div className="detail-value">{pendingBooking.client.fullName}</div>
              </div>
              <div>
                <div className="detail-label">Server-verified amount</div>
                <div className="detail-value mono">{formatInr(pendingBooking.amountInr)}</div>
              </div>
            </div>

            {isMockMode ? (
              <div className="mock-box">
                <div className="mock-box-title">
                  <span className="pill pill--yellow">Local Test Mode</span>
                  <strong>Razorpay credentials are not configured in this environment.</strong>
                </div>
                <p>
                  Triggering either option builds a real webhook payload signed with HMAC SHA256
                  using <code>RAZORPAY_WEBHOOK_SECRET</code> and routes it through the exact same
                  idempotent verification transaction used in production.
                </p>
                <div className="mock-actions">
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={paying}
                    onClick={() => handleMockWebhook('captured')}
                  >
                    {paying ? 'Verifying webhook...' : 'Simulate payment.captured webhook'}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={paying}
                    onClick={() => handleMockWebhook('failed')}
                  >
                    Simulate payment.failed webhook
                  </button>
                </div>
              </div>
            ) : (
              <div className="mock-actions">
                <button
                  type="button"
                  className="btn-primary"
                  disabled={paying}
                  onClick={handleRazorpayCheckout}
                >
                  {paying ? 'Opening Razorpay...' : `Pay ${formatInr(pendingBooking.amountInr)} via Razorpay`}
                </button>
              </div>
            )}

            <div className="secondary-link-row">
              <button
                type="button"
                className="link-button"
                onClick={() => navigate(`/bookings/${pendingBooking.id}`)}
              >
                View booking status page
              </button>
            </div>
          </section>
        )}
      </div>

      <aside className="booking-aside">
        <div className="summary-card">
          <div className="summary-kicker mono">Engagement summary</div>

          {selectedService ? (
            <>
              <div className="summary-code mono">
                {selectedService.code} · {selectedService.tierLabel}
              </div>
              <h3 className="summary-title">{selectedService.name}</h3>
              <p className="summary-desc">{selectedService.summary}</p>

              <ul className="summary-list">
                {selectedService.deliverables.map((item) => (
                  <li key={item}>
                    <span className="summary-tick">
                      <CheckTick />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="summary-divider" />

              <div className="summary-row">
                <span>Delivery window</span>
                <span className="mono">{selectedService.durationLabel}</span>
              </div>
              <div className="summary-row summary-row--total">
                <span>Total (INR)</span>
                <span className="mono">{formatInr(selectedService.priceInr)}</span>
              </div>
            </>
          ) : (
            <p className="summary-desc">Select a service to review scope and pricing.</p>
          )}

          <div className="summary-footnote mono">
            Payments verify via signed HMAC SHA256 webhook. Client-supplied prices are never
            accepted.
          </div>
        </div>
      </aside>
    </div>
  );
}
