const TONE_MAP = {
  CONFIRMED: 'green',
  CAPTURED: 'green',
  PENDING: 'yellow',
  CREATED: 'blue',
  AUTHORIZED: 'blue',
  FAILED: 'red',
  CANCELLED: 'red',
};

export function StatusBadge({ status }) {
  const tone = TONE_MAP[status] || 'neutral';
  return <span className={`pill pill--${tone}`}>{status || 'UNKNOWN'}</span>;
}
