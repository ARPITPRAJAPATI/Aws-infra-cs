export function formatInr(amountInr) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amountInr || 0);
}

async function request(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = { error: text || 'Unexpected response.' };
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = data?.details;
    throw err;
  }

  return data;
}

export const api = {
  getConfig: () => request('/api/config'),
  getServices: () => request('/api/services'),
  createBooking: (payload) =>
    request('/api/bookings', { method: 'POST', body: JSON.stringify(payload) }),
  getBooking: (id) => request(`/api/bookings/${encodeURIComponent(id)}`),
  createOrder: (bookingId) =>
    request('/api/payments/create-order', {
      method: 'POST',
      body: JSON.stringify({ bookingId }),
    }),
  mockConfirm: ({ bookingId, orderId, outcome }) =>
    request('/api/payments/mock-confirm', {
      method: 'POST',
      body: JSON.stringify({ bookingId, orderId, outcome }),
    }),
  getAdminBookings: (apiKey, status = '') => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return request(`/api/admin/bookings${qs}`, {
      headers: { 'x-admin-api-key': apiKey },
    });
  },
  getHealthDb: () => request('/health/db'),
};
