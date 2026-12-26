import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatInr } from '../api.js';
import { StatusBadge } from '../components/StatusBadge.jsx';

const SESSION_KEY = 'kf_admin_api_key';

export default function AdminPanel() {
  const [apiKey, setApiKey] = useState(() => sessionStorage.getItem(SESSION_KEY) || '');
  const [unlocked, setUnlocked] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchBookings = useCallback(async (key, status = '') => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getAdminBookings(key, status);
      setData(res);
      setUnlocked(true);
      sessionStorage.setItem(SESSION_KEY, key);
    } catch (err) {
      setError(err.message || 'Authentication failed.');
      setUnlocked(false);
    } finally {
      setLoading(false);
    }
  }, []);

  function handleSubmit(e) {
    e.preventDefault();
    fetchBookings(apiKey.trim(), statusFilter);
  }

  function handleFilter(nextStatus) {
    setStatusFilter(nextStatus);
    fetchBookings(apiKey.trim(), nextStatus);
  }

  function handleLock() {
    sessionStorage.removeItem(SESSION_KEY);
    setUnlocked(false);
    setData(null);
  }

  return (
    <div className="admin-page">
      <div className="page-header">
        <div className="eyebrow-row">
          <span className="pill pill--neutral">Operations Console</span>
          <span className="mono" style={{ fontSize: 12, color: '#6e6d69' }}>
            x-admin-api-key required
          </span>
        </div>
        <h1 className="page-title">Booking ledger &amp; payment status.</h1>
        <p className="page-lead">
          Protected admin endpoint backed by timing-safe API key comparison against server
          environment configuration (SSM Parameter Store on AWS).
        </p>
      </div>

      {!unlocked ? (
        <section className="panel" style={{ maxWidth: 520 }}>
          <form onSubmit={handleSubmit} className="admin-auth-form">
            <label className="field">
              <span>Admin API key</span>
              <input
                type="password"
                required
                placeholder="Enter ADMIN_API_KEY"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
            </label>
            {error && (
              <div className="alert alert--error" role="alert">
                {error}
              </div>
            )}
            <button type="submit" className="btn-primary" disabled={loading || !apiKey.trim()}>
              {loading ? 'Verifying...' : 'Unlock console'}
            </button>
          </form>
        </section>
      ) : (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="detail-label">Total bookings</div>
              <div className="kpi-value mono">{data.summary.totalCount}</div>
            </div>
            <div className="kpi-card">
              <div className="detail-label">Confirmed</div>
              <div className="kpi-value mono">{data.summary.confirmedCount}</div>
            </div>
            <div className="kpi-card">
              <div className="detail-label">Pending</div>
              <div className="kpi-value mono">{data.summary.pendingCount}</div>
            </div>
            <div className="kpi-card">
              <div className="detail-label">Confirmed revenue</div>
              <div className="kpi-value mono">{formatInr(data.summary.confirmedRevenueInr)}</div>
            </div>
          </div>

          <section className="panel">
            <div className="admin-toolbar">
              <div className="filter-group">
                {['', 'CONFIRMED', 'PENDING', 'CANCELLED'].map((st) => (
                  <button
                    key={st || 'ALL'}
                    type="button"
                    className={`filter-btn ${statusFilter === st ? 'is-active' : ''}`}
                    onClick={() => handleFilter(st)}
                  >
                    {st || 'All'}
                  </button>
                ))}
              </div>
              <div className="status-actions">
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => fetchBookings(apiKey.trim(), statusFilter)}
                >
                  Refresh
                </button>
                <button type="button" className="btn-secondary btn-sm" onClick={handleLock}>
                  Lock
                </button>
              </div>
            </div>

            {data.bookings.length === 0 ? (
              <p className="empty-table">No bookings match this filter yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Reference</th>
                      <th>Client / Org</th>
                      <th>Service</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Payment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.bookings.map((row) => (
                      <tr key={row.id}>
                        <td className="mono">
                          <Link to={`/bookings/${row.id}`} className="table-link">
                            {row.bookingRef}
                          </Link>
                        </td>
                        <td>
                          <div className="cell-strong">{row.clientName}</div>
                          <div className="cell-muted">{row.company}</div>
                        </td>
                        <td>
                          <div className="cell-strong">{row.serviceCode}</div>
                          <div className="cell-muted">{row.serviceName}</div>
                        </td>
                        <td className="mono">{formatInr(row.amountInr)}</td>
                        <td>
                          <StatusBadge status={row.status} />
                        </td>
                        <td>
                          <div className="mono cell-sm">{row.paymentStatus || '—'}</div>
                          <div className="cell-muted mono">
                            {row.signatureVerified ? 'HMAC OK' : 'unverified'}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
