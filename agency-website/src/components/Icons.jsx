export function BrandMark({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2.5" y="2.5" width="8" height="8" stroke="currentColor" strokeWidth="1.6" />
      <rect x="13.5" y="2.5" width="8" height="8" stroke="currentColor" strokeWidth="1.6" />
      <rect x="2.5" y="13.5" width="19" height="8" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function ArrowUpRight({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M4.5 11.5L11.5 4.5M11.5 4.5H5.75M11.5 4.5V10.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="square"
      />
    </svg>
  );
}

export function PlusMinusIcon({ open }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2.5 8H13.5" stroke="currentColor" strokeWidth="1.4" />
      {!open && <path d="M8 2.5V13.5" stroke="currentColor" strokeWidth="1.4" />}
    </svg>
  );
}

export function CheckTick({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3 8.5L6.5 12L13 4.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="square"
      />
    </svg>
  );
}
