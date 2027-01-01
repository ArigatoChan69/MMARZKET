import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Lock, Trash2, Upload } from 'lucide-react';
import { useApp } from '../stores/appStore';
import { formatMoney, formatPct } from '../lib/format';
import { GradeChip, ShariahBadge } from '../components/StatusBadges';

export const WatchlistPage: React.FC = () => {
  const {
    snapshot,
    stockBySymbol,
    currency,
    usdMyr,
    personalWatchlist,
    toggleWatchlistSymbol,
    updateWatchlistItem,
    importWatchlistJson,
  } = useApp();
  const [importText, setImportText] = useState('');
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);

  if (!snapshot) return <div className="panel p-6">Loading Watchlists...</div>;

  const exportPersonal = () => {
    const blob = new Blob([JSON.stringify(personalWatchlist, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mmarzket-personal-watchlist.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em]">Watchlists</h1>
          <p className="text-[12.5px] text-[var(--ink-secondary)]">
            Automatic Shariah-gated opportunity lists alongside your private browser-local personal watchlist.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[12px]">
          <button
            type="button"
            onClick={exportPersonal}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 hover:bg-[var(--surface-subtle)]"
          >
            <Download className="h-3.5 w-3.5" /> Export JSON
          </button>
          <button
            type="button"
            onClick={() => setShowImport((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 hover:bg-[var(--surface-subtle)]"
          >
            <Upload className="h-3.5 w-3.5" /> Import JSON
          </button>
        </div>
      </div>

      {showImport && (
        <div className="panel p-4 space-y-2 text-[12px]">
          <div className="font-semibold">Import Personal Watchlist JSON (Browser-Local Only)</div>
          <textarea
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='[{"symbol":"AAPL","group":"Core","note":"Track services margin","targetEntryUsd":200}]'
            className="w-full rounded border border-[var(--border)] bg-[var(--bg)] p-2 font-mono text-[11.5px]"
          />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const res = importWatchlistJson(importText);
                setImportMsg(res.ok ? 'Imported successfully into localStorage.' : `Error: ${res.error}`);
              }}
              className="rounded bg-[var(--accent)] px-3 py-1.5 font-medium text-white"
            >
              Apply Import
            </button>
            {importMsg && <span className="text-[var(--ink-secondary)]">{importMsg}</span>}
          </div>
        </div>
      )}

      {/* Personal Browser-Local Watchlist */}
      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-[14px] font-semibold">Personal Watchlist (Browser LocalStorage Only)</h2>
          </div>
          <span className="text-[11px] text-[var(--ink-secondary)]">Never synced to public Git repository</span>
        </div>
        {personalWatchlist.length === 0 ? (
          <div className="p-6 text-center text-[12.5px] text-[var(--ink-secondary)]">
            No personal tickers saved yet. Click the bookmark icon on any stock in the Screener or Research page.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {personalWatchlist.map((item) => {
              const s = stockBySymbol[item.symbol];
              const hitAlert =
                s && item.targetEntryUsd !== null && s.quote.price <= item.targetEntryUsd;
              return (
                <div key={item.symbol} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-[12.5px]">
                  <div className="space-y-1 min-w-[220px]">
                    <div className="flex items-center gap-2">
                      <Link to={`/stock/${item.symbol}`} className="font-mono text-[14px] font-semibold hover:text-[var(--accent)]">
                        {item.symbol}
                      </Link>
                      {s && <ShariahBadge status={s.shariah.status} compact />}
                      {hitAlert && (
                        <span className="rounded bg-[var(--pos-soft)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--pos)]">
                          Below Target Entry
                        </span>
                      )}
                    </div>
                    {s && (
                      <div className="font-mono text-[11.5px] text-[var(--ink-secondary)]">
                        Price* {formatMoney(s.quote.price, currency, usdMyr)} · Base FV {formatMoney(s.valuation.fair_value_base, currency, usdMyr)} · MOS {formatPct(s.valuation.margin_of_safety_pct, true)}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={item.group}
                      onChange={(e) => updateWatchlistItem(item.symbol, { group: e.target.value })}
                      placeholder="Group"
                      className="sm:w-36 rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-[12px]"
                    />
                    <input
                      type="text"
                      value={item.note}
                      onChange={(e) => updateWatchlistItem(item.symbol, { note: e.target.value })}
                      placeholder="Personal thesis note..."
                      className="flex-1 rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-[12px]"
                    />
                    <input
                      type="number"
                      placeholder="Target USD"
                      value={item.targetEntryUsd ?? ''}
                      onChange={(e) =>
                        updateWatchlistItem(item.symbol, {
                          targetEntryUsd: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="sm:w-28 rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1 font-mono text-[12px]"
                    />
                    <button
                      type="button"
                      onClick={() => toggleWatchlistSymbol(item.symbol)}
                      className="rounded border border-[var(--border)] p-1.5 text-[var(--ink-secondary)] hover:text-[var(--neg)]"
                      aria-label={`Remove ${item.symbol}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 9 Automatic Research Watchlists */}
      <section className="space-y-3">
        <h2 className="text-[15px] font-semibold">Automated Shariah-Gated Research Lists</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {snapshot.watchlists.map((wl) => (
            <div key={wl.id} className="panel p-4 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-[13.5px] font-semibold">{wl.name}</h3>
                  <span className="font-mono text-[11px] text-[var(--ink-secondary)]">{wl.symbols.length} stocks</span>
                </div>
                <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">{wl.description}</p>
                <div className="mt-1.5 font-mono text-[10.5px] text-[var(--accent)]">{wl.criteria}</div>
              </div>
              <div className="border-t border-[var(--border)] pt-2.5 flex flex-wrap gap-1.5">
                {wl.symbols.length === 0 ? (
                  <span className="text-[11.5px] text-[var(--ink-secondary)]">
                    No securities currently satisfy strict threshold rules.
                  </span>
                ) : (
                  wl.symbols.map((sym) => {
                    const st = stockBySymbol[sym];
                    return (
                      <Link
                        key={sym}
                        to={`/stock/${sym}`}
                        className="inline-flex items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-[11.5px] hover:border-[var(--accent)]"
                      >
                        <span className="font-mono font-semibold">{sym}</span>
                        {st && <GradeChip grade={st.scores.long_term_grade} score={st.scores.long_term_score} />}
                      </Link>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
