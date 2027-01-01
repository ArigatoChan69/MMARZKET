import React from 'react';
import { CheckCircle2, XCircle, Clock, HelpCircle, AlertTriangle } from 'lucide-react';
import { ShariahStatus } from '../types/snapshot';

export const ShariahBadge: React.FC<{ status: ShariahStatus; compact?: boolean }> = ({
  status,
  compact = false,
}) => {
  const cfg: Record<
    ShariahStatus,
    { label: string; short: string; color: string; bg: string; Icon: React.FC<{ className?: string }> }
  > = {
    COMPLIANT: {
      label: 'Compliant',
      short: 'Pass',
      color: 'text-[var(--pos)]',
      bg: 'bg-[var(--pos-soft)]',
      Icon: CheckCircle2,
    },
    NON_COMPLIANT: {
      label: 'Non-Compliant',
      short: 'Fail',
      color: 'text-[var(--neg)]',
      bg: 'bg-[var(--neg-soft)]',
      Icon: XCircle,
    },
    UNDER_REVIEW: {
      label: 'Under Review',
      short: 'Review',
      color: 'text-[var(--warn)]',
      bg: 'bg-[var(--warn-soft)]',
      Icon: Clock,
    },
    UNKNOWN: {
      label: 'Unknown',
      short: 'Unk',
      color: 'text-[var(--ink-secondary)]',
      bg: 'bg-[var(--surface-subtle)]',
      Icon: HelpCircle,
    },
    STATUS_CHANGED: {
      label: 'Changed',
      short: 'Chg',
      color: 'text-[var(--warn)]',
      bg: 'bg-[var(--warn-soft)]',
      Icon: AlertTriangle,
    },
    STALE: {
      label: 'Stale',
      short: 'Stale',
      color: 'text-[var(--warn)]',
      bg: 'bg-[var(--warn-soft)]',
      Icon: Clock,
    },
  };
  const { label, short, color, bg, Icon } = cfg[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium ${color} ${bg}`}
      title={`Shariah status: ${label}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{compact ? short : label}</span>
    </span>
  );
};

export const GradeChip: React.FC<{ grade: string; score: number }> = ({ grade, score }) => {
  const tone =
    score >= 80
      ? 'text-[var(--pos)] bg-[var(--pos-soft)]'
      : score >= 65
        ? 'text-[var(--ink)] bg-[var(--surface-subtle)]'
        : score >= 50
          ? 'text-[var(--warn)] bg-[var(--warn-soft)]'
          : 'text-[var(--neg)] bg-[var(--neg-soft)]';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${tone}`}>
      <span>{score.toFixed(1)}</span>
      <span className="opacity-70">{grade}</span>
    </span>
  );
};

export const RiskChip: React.FC<{ level: string; penalty?: number }> = ({ level, penalty }) => {
  const tone =
    level === 'Low'
      ? 'text-[var(--pos)] bg-[var(--pos-soft)]'
      : level === 'Moderate'
        ? 'text-[var(--ink-secondary)] bg-[var(--surface-subtle)]'
        : level === 'Elevated'
          ? 'text-[var(--warn)] bg-[var(--warn-soft)]'
          : 'text-[var(--neg)] bg-[var(--neg-soft)]';
  return (
    <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium ${tone}`}>
      <span>{level}</span>
      {penalty !== undefined && penalty > 0 && (
        <span className="font-mono tabular-nums">(-{penalty.toFixed(0)})</span>
      )}
    </span>
  );
};
