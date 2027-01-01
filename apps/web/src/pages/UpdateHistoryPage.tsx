import React from 'react';
import { History, Terminal } from 'lucide-react';
import { useApp } from '../stores/appStore';

export const UpdateHistoryPage: React.FC = () => {
  const { snapshot } = useApp();
  if (!snapshot) return <div className="panel p-6">Loading Update History...</div>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[20px] font-semibold tracking-[-0.02em] flex items-center gap-2">
          <History className="h-5 w-5 text-[var(--accent)]" /> Snapshot Update History
        </h1>
        <p className="text-[12.5px] text-[var(--ink-secondary)]">
          MMARZKET publishes static snapshots exclusively through manual owner-reviewed updates — no scheduled brokerage polling or cloud backend.
        </p>
      </div>

      <section className="panel p-5 space-y-4">
        <h2 className="text-[14px] font-semibold">Published Snapshots</h2>
        <div className="divide-y divide-[var(--border)]">
          {snapshot.update_history.map((u) => (
            <div key={u.snapshot_id} className="py-3 space-y-1.5 text-[12.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11.5px]">
                <span className="font-semibold text-[var(--accent)]">{u.snapshot_id}</span>
                <span className="text-[var(--ink-secondary)]">{u.timestamp} · Model {u.model_version}</span>
              </div>
              <p>{u.summary}</p>
              <div className="text-[11.5px] text-[var(--ink-secondary)]">
                Processed: <strong>{u.companies_processed}</strong> companies · Shariah Compliant: <strong>{u.shariah_compliant}</strong> · {u.data_availability_note}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="panel p-5 space-y-3">
          <h2 className="text-[14px] font-semibold flex items-center gap-2">
            <Terminal className="h-4 w-4 text-[var(--accent)]" /> Manual Owner Refresh Commands
          </h2>
          <pre className="rounded bg-[var(--surface-subtle)] p-3.5 font-mono text-[11.5px] overflow-x-auto leading-relaxed">
{`pnpm refresh                       # Refresh full universe into private SQLite
pnpm refresh --symbols AAPL,MSFT   # Targeted refresh
pnpm preview:update                # Inspect diff, Shariah shifts & excluded fields
pnpm validate                      # Schema + bounds + secret/broker leak scan
pnpm publish:snapshot              # Atomic export to apps/web/public/data/v1
pnpm build:gh-pages                # Static production build`}
          </pre>
        </section>

        <section className="panel p-5 space-y-3">
          <h2 className="text-[14px] font-semibold">Excluded Restricted Fields (Allowlist Enforced)</h2>
          <ul className="list-disc pl-5 space-y-1 text-[12px] text-[var(--ink-secondary)]">
            {snapshot.excluded_restricted_fields.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};
