interface BrandMarkProps {
  size?: number;
}

export function BrandMark({ size = 24 }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <rect width="24" height="24" rx="5.5" fill="var(--accent)" />
      <rect x="6" y="6.5" width="12" height="2.4" rx="1.1" fill="#ffffff" />
      <rect x="6" y="10.8" width="12" height="2.4" rx="1.1" fill="#ffffff" />
      <rect x="6" y="15.1" width="6.8" height="2.4" rx="1.1" fill="#ffffff" />
      <circle cx="16.7" cy="16.3" r="2.2" fill="#34d399" />
    </svg>
  );
}
