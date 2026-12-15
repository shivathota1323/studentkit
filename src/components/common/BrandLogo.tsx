import React, { useId } from 'react';

export const BrandLogo: React.FC<{ size?: number; animated?: boolean }> = ({
  size = 36,
  animated = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const gradA = `sk-logo-a-${uid}`;
  const gradB = `sk-logo-b-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={animated ? 'animate-pulse' : undefined}
    >
      <defs>
        <linearGradient id={gradA} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#0D9488" />
        </linearGradient>
        <linearGradient id={gradB} x1="18" y1="16" x2="46" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A5B4FC" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#080B14" />
      <rect x="2" y="2" width="60" height="60" rx="14" stroke={`url(#${gradA})`} strokeOpacity="0.5" strokeWidth="2" />
      <path d="M32 13L50 22.5L32 32L14 22.5L32 13Z" fill={`url(#${gradA})`} />
      <path
        d="M14 27L32 36.5L50 27V38.5C50 40.2 49 41.7 47.4 42.4L33.7 49.3C32.6 49.8 31.4 49.8 30.3 49.3L16.6 42.4C15 41.7 14 40.2 14 38.5V27Z"
        fill={`url(#${gradB})`}
        fillOpacity="0.92"
      />
      <circle cx="50" cy="36" r="3" fill="#22D3EE" />
    </svg>
  );
};
