import React from 'react';

export function BrandLogo({ size = 36, className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="vibeLogoGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0d9488" />
          <stop offset="55%" stopColor="#059669" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#vibeLogoGrad)" />
      <path d="M16 20L29 45H35L48 20H41L32 38L23 20H16Z" fill="#ffffff" />
      <circle cx="48" cy="18" r="5" fill="#fbbf24" stroke="#ffffff" strokeWidth="2" />
    </svg>
  );
}
