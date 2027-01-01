import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Globe2 } from 'lucide-react';
import { useApp } from '../stores/appStore';

export const MarketIntelligencePage: React.FC = () => {
  const { snapshot } = useApp();
  const [cat, setCat] = useState('ALL');

  if (!snapshot) return <div className="panel p-6">Loading Market Intelligence...</div>;

  const categories = Array.from(new Set(snapshot.market_intelligence.map((e) => e.category)));
  const items = snapshot.market_intelligence.filter((e) => cat === 'ALL' || e.category === cat);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[20px] font-semibold tracking-[-0.02em] flex items-center gap-2">
          <Globe2 className="h-5 w-5 text-[var(--accent)]" /> Market & Geopolitical Intelligence
        </h1>
        <p className="text-[12.5px] text-[var(--ink-secondary)]">
          Evidence-based macro, policy, and geopolitical briefs grounded in official central bank, government, and SEC disclosures. Confirmed facts are separated strictly from analyst interpretation.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 text-[12px]">
        <button
          type="button"
          onClick={() => setCat('ALL')}
          className={`rounded px-2.5 py-1 border font-medium ${
            cat === 'ALL'
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)]'
          }`}
        >
          All Themes ({snapshot.market_intelligence.length})
        </button>
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`rounded px-2.5 py-1 border font-medium ${
              cat === c
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {items.map((ev) => (
          <article key={ev.id} className="panel p-5 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b border-[var(--border)] pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[var(--ink-secondary)]">
                  <span>{ev.date}</span>
                  <span>·</span>
                  <span className="text-[var(--accent)]">{ev.category}</span>
                  <span>·</span>
                  <span>{ev.source_reliability}</span>
                </div>
                <h2 className="mt-1 text-[16px] font-semibold">{ev.title}</h2>
              </div>
              <a
                href={ev.source_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[12px] text-[var(--accent)] hover:underline shrink-0"
              >
                {ev.source_name} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <p className="text-[13px] leading-relaxed">{ev.what_happened}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[12.5px]">
              <div className="panel-subtle p-3">
                <div className="text-[11px] font-semibold text-[var(--ink)]">CONFIRMED FACTS</div>
                <p className="mt-1 text-[var(--ink-secondary)]">{ev.confirmed_facts}</p>
              </div>
              <div className="panel-subtle p-3">
                <div className="text-[11px] font-semibold text-[var(--accent)]">ANALYST INTERPRETATION</div>
                <p className="mt-1 text-[var(--ink-secondary)]">{ev.analyst_interpretation}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[12px]">
              <div>
                <div className="font-semibold">Financial Transmission</div>
                <p className="mt-0.5 text-[var(--ink-secondary)]">{ev.financial_transmission}</p>
              </div>
              <div>
                <div className="font-semibold text-[var(--pos)]">Positive Scenario</div>
                <p className="mt-0.5 text-[var(--ink-secondary)]">{ev.positive_scenario}</p>
              </div>
              <div>
                <div className="font-semibold text-[var(--neg)]">Negative Scenario</div>
                <p className="mt-0.5 text-[var(--ink-secondary)]">{ev.negative_scenario}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-[12px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[var(--ink-secondary)]">Exposed tickers:</span>
                {ev.exposed_symbols.map((sym) => (
                  <Link
                    key={sym}
                    to={`/stock/${sym}`}
                    className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[11px] font-semibold hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    {sym}
                  </Link>
                ))}
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                Horizon: <strong>{ev.impact_horizon}</strong> · Invalidation: {ev.invalidation_evidence}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
