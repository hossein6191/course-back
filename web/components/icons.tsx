// Line icons drawn on a 24-unit grid with the current colour.

type P = { size?: number; className?: string };
const base = (size: number) => ({ width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true });

export function IconExternal({ size = 14, className }: P) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </svg>
  );
}

export function IconWallet({ size = 16, className }: P) {
  return (
    <svg {...base(size)} className={className}>
      <rect x="3" y="6" width="18" height="13" rx="1.5" />
      <path d="M3 9h18M16 14h2" />
    </svg>
  );
}

export function IconDrop({ size = 16, className }: P) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z" />
    </svg>
  );
}

/** A conical flask: the demo lab. */
export function IconFlask({ size = 16, className }: P) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M9 3h6M10 3v6L4.5 18.5A1.6 1.6 0 0 0 5.9 21h12.2a1.6 1.6 0 0 0 1.4-2.5L14 9V3" />
      <path d="M7.5 15h9" />
    </svg>
  );
}

/** A magnifier over a page: a challenge. */
export function IconLens({ size = 16, className }: P) {
  return (
    <svg {...base(size)} className={className}>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l5 5" />
    </svg>
  );
}
