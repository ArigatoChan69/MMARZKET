import React from 'react';

export const BrandMark: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div className="flex items-center gap-2.5 select-none">
    <svg
      width="26"
      height="26"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="4" y="4" width="56" height="56" rx="10" fill="var(--accent)" />
      <path
        d="M16 45V19H21.2L32 33.4L42.8 19H48V45H43V27.2L33.4 40H30.6L21 27.2V45H16Z"
        fill="var(--bg)"
      />
      <rect x="16" y="48.5" width="32" height="2.5" rx="1.25" fill="var(--bg)" opacity="0.65" />
    </svg>
    {!compact && (
      <div className="flex flex-col leading-none">
        <span className="text-[13px] font-semibold tracking-[0.22em] text-[var(--ink)]">
          MMARZKET
        </span>
        <span className="mt-0.5 text-[10px] tracking-[0.04em] text-[var(--ink-secondary)]">
          Shariah US Equity Research
        </span>
      </div>
    )}
  </div>
);
