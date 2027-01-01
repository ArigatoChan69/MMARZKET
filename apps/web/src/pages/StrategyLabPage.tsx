import React from 'react';
import { AlertTriangle, CheckCircle2, FlaskConical } from 'lucide-react';
import { useApp } from '../stores/appStore';

export const StrategyLabPage: React.FC = () => {
  const { snapshot } = useApp();
  if (!snapshot) return <div className="panel p-6">Loading Strategy Lab...</div>;
  const bt = snapshot.backtesting_report;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[20px] font-semibold tracking-[-0.02em] flex items-center gap-2">
          <FlaskConical className="h-5 w-5 text-[var(--accent)]" /> Strategy Lab & Statistical Validation
        </h1>
        <p className="text-[12.5px] text-[var(--ink-secondary)]">
          Reproducible point-in-time evaluation framework built in Rust (<code className="text-[11.5px]">crates/backtesting</code>) with strict anti-look-ahead and anti-survivorship invariants.
        </p>
      </div>

      {/* Explicit Honesty Banner — Never fabricates historical performance charts */}
      <div className="rounded border border-[var(--warn)]/50 bg-[var(--warn-soft)] p-5 space-y-2">
        <div className="flex items-center gap-2 font-mono text-[13px] font-semibold text-[var(--warn)]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{bt.status}</span>
        </div>
        <p className="text-[13px] text-[var(--ink)]">{bt.headline_notice}</p>
        <p className="text-[12px] text-[var(--ink-secondary)]">{bt.methodology_disclaimer}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="panel p-5 space-y-3">
          <h2 className="text-[14px] font-semibold">Missing Requirements Before Validated Backtest</h2>
          <ul className="list-disc pl-5 space-y-2 text-[12.5px] text-[var(--ink-secondary)]">
            {bt.missing_requirements.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
          <div className="border-t border-[var(--border)] pt-3 text-[12px] text-[var(--ink-secondary)]">
            <strong>Benchmark Plan:</strong> {bt.benchmark_comparison_note}
          </div>
        </section>

        <section className="panel p-5 space-y-3">
          <h2 className="text-[14px] font-semibold">Bias Controls Implemented in Engine</h2>
          <div className="space-y-2 text-[12.5px]">
            {bt.bias_controls_implemented.map((c) => (
              <div key={c} className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-[var(--pos)] shrink-0 mt-0.5" />
                <span>{c}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="panel p-5 space-y-3">
        <h2 className="text-[14px] font-semibold">Modeled Friction & Constraint Defaults</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-[12.5px]">
          <div className="panel-subtle p-3">
            <div className="font-sans text-[11px] text-[var(--ink-secondary)]">Point-in-Time Guard</div>
            <div className="font-semibold text-[var(--pos)]">{bt.constraints.point_in_time_enforced ? 'ENFORCED' : 'OFF'}</div>
          </div>
          <div className="panel-subtle p-3">
            <div className="font-sans text-[11px] text-[var(--ink-secondary)]">Commission + Slippage</div>
            <div className="font-semibold">{bt.constraints.transaction_cost_bps + bt.constraints.slippage_bps} bps / side</div>
          </div>
          <div className="panel-subtle p-3">
            <div className="font-sans text-[11px] text-[var(--ink-secondary)]">USD/MYR FX Spread</div>
            <div className="font-semibold">{bt.constraints.fx_conversion_bps} bps</div>
          </div>
          <div className="panel-subtle p-3">
            <div className="font-sans text-[11px] text-[var(--ink-secondary)]">Min Liquidity Filter</div>
            <div className="font-semibold">${(bt.constraints.min_liquidity_usd / 1e6).toFixed(0)}M / day</div>
          </div>
        </div>
      </section>
    </div>
  );
};
