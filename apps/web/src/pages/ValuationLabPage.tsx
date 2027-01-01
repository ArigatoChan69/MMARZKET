import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import { useApp } from '../stores/appStore';
import { calculateInteractiveDcf, formatCompactMoney, formatMoney, formatPct } from '../lib/format';

export const ValuationLabPage: React.FC = () => {
  const { snapshot, stockBySymbol, currency, usdMyr } = useApp();
  const [params, setParams] = useSearchParams();

  const defaultSym = useMemo(() => {
    const q = params.get('symbol')?.toUpperCase();
    if (q && stockBySymbol[q]) return q;
    return snapshot?.stocks.find((s) => s.valuation.dcf_available)?.symbol ?? 'MSFT';
  }, [params, snapshot, stockBySymbol]);

  const [symbol, setSymbol] = useState(defaultSym);
  const stock = stockBySymbol[symbol];

  const [forecastYears, setForecastYears] = useState(5);
  const [growthPct, setGrowthPct] = useState(8.0);
  const [waccPct, setWaccPct] = useState(10.0);
  const [tgPct, setTgPct] = useState(2.5);
  const [mosTargetPct, setMosTargetPct] = useState(25);
  const [initialFcffB, setInitialFcffB] = useState(10.0);
  const [excessCashB, setExcessCashB] = useState(0.0);
  const [debtB, setDebtB] = useState(0.0);
  const [sharesM, setSharesM] = useState(1000.0);

  const resetToStock = (sym: string) => {
    const s = stockBySymbol[sym];
    if (!s?.valuation.base_inputs) return;
    const bi = s.valuation.base_inputs;
    setForecastYears(bi.forecast_years);
    setGrowthPct(+(bi.growth_rate * 100).toFixed(2));
    setWaccPct(+(bi.wacc * 100).toFixed(2));
    setTgPct(+(bi.terminal_growth * 100).toFixed(2));
    setInitialFcffB(+(bi.initial_fcff / 1e9).toFixed(3));
    setExcessCashB(+(bi.excess_cash / 1e9).toFixed(3));
    setDebtB(+(bi.total_debt / 1e9).toFixed(3));
    setSharesM(+(bi.diluted_shares / 1e6).toFixed(2));
    setMosTargetPct(25);
  };

  useEffect(() => {
    setSymbol(defaultSym);
  }, [defaultSym]);

  useEffect(() => {
    resetToStock(symbol);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, snapshot]);

  const result = useMemo(() => {
    return calculateInteractiveDcf({
      initialFcff: initialFcffB * 1e9,
      growthRatePct: growthPct,
      waccPct,
      terminalGrowthPct: tgPct,
      forecastYears,
      excessCash: excessCashB * 1e9,
      totalDebt: debtB * 1e9,
      dilutedShares: sharesM * 1e6,
      currentPrice: stock?.quote.price ?? 100,
    });
  }, [initialFcffB, growthPct, waccPct, tgPct, forecastYears, excessCashB, debtB, sharesM, stock]);

  const sensitivityGrid = useMemo(() => {
    const waccs = [-2, -1, 0, 1, 2].map((d) => +(waccPct + d * 0.75).toFixed(2));
    const tgs = [-2, -1, 0, 1, 2].map((d) => +(tgPct + d * 0.4).toFixed(2));
    return {
      waccs,
      tgs,
      cells: waccs.map((w) =>
        tgs.map((tg) =>
          calculateInteractiveDcf({
            initialFcff: initialFcffB * 1e9,
            growthRatePct: growthPct,
            waccPct: w,
            terminalGrowthPct: tg,
            forecastYears,
            excessCash: excessCashB * 1e9,
            totalDebt: debtB * 1e9,
            dilutedShares: sharesM * 1e6,
            currentPrice: stock?.quote.price ?? 100,
          })
        )
      ),
    };
  }, [initialFcffB, growthPct, waccPct, tgPct, forecastYears, excessCashB, debtB, sharesM, stock]);

  if (!snapshot || !stock) return <div className="panel p-6">Loading Valuation Lab...</div>;

  const customEntryPrice = result.valid ? result.fairValuePerShare * (1 - mosTargetPct / 100) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em]">Valuation Lab</h1>
          <p className="text-[12.5px] text-[var(--ink-secondary)]">
            Interactive FCFF Discounted Cash Flow workbench, scenario spread, reverse DCF, and WACC × Terminal Growth sensitivity matrix.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={symbol}
            onChange={(e) => {
              setSymbol(e.target.value);
              setParams({ symbol: e.target.value });
            }}
            aria-label="Select ticker for valuation"
            className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[13px] font-semibold"
          >
            {snapshot.stocks.map((s) => (
              <option key={s.symbol} value={s.symbol}>
                {s.symbol} — {s.name} {!s.valuation.dcf_available ? '(DCF Suppressed)' : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => resetToStock(symbol)}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-[12px] hover:bg-[var(--surface-subtle)]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Assumptions
          </button>
        </div>
      </div>

      {!stock.valuation.dcf_available && (
        <div className="rounded border border-[var(--warn)]/40 bg-[var(--warn-soft)] p-3.5 text-[12.5px] text-[var(--warn)]">
          <strong>DCF Suppressed for {stock.symbol}:</strong> {stock.valuation.dcf_suppression_reason} You may still test manual custom FCFF assumptions below for educational sensitivity analysis.
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Assumptions Controls */}
        <section className="xl:col-span-5 panel p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
            <h2 className="text-[14px] font-semibold">Model Assumptions ({stock.symbol})</h2>
            <div className="flex items-center gap-1 text-[11px] font-mono">
              {[5, 10].map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setForecastYears(yr)}
                  className={`rounded px-2 py-0.5 border ${
                    forecastYears === yr
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'border-[var(--border)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {yr}Y
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3.5 text-[12.5px]">
            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="dcf-growth">Forecast FCFF Growth Rate</label>
                <span className="font-mono font-semibold">{growthPct.toFixed(1)}%</span>
              </div>
              <input
                id="dcf-growth"
                type="range"
                min={-5}
                max={30}
                step={0.5}
                value={growthPct}
                onChange={(e) => setGrowthPct(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="dcf-wacc">Discount Rate (WACC)</label>
                <span className="font-mono font-semibold">{waccPct.toFixed(2)}%</span>
              </div>
              <input
                id="dcf-wacc"
                type="range"
                min={6}
                max={16}
                step={0.25}
                value={waccPct}
                onChange={(e) => setWaccPct(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="dcf-tg">Terminal Growth Rate (g &lt; WACC)</label>
                <span className="font-mono font-semibold">{tgPct.toFixed(2)}%</span>
              </div>
              <input
                id="dcf-tg"
                type="range"
                min={0.5}
                max={4.5}
                step={0.25}
                value={tgPct}
                onChange={(e) => setTgPct(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="dcf-mos">Target Margin of Safety</label>
                <span className="font-mono font-semibold text-[var(--accent)]">{mosTargetPct}%</span>
              </div>
              <input
                id="dcf-mos"
                type="range"
                min={10}
                max={40}
                step={5}
                value={mosTargetPct}
                onChange={(e) => setMosTargetPct(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--border)]">
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--ink-secondary)]">Initial FCFF ($B)</span>
                <input
                  type="number"
                  step={0.1}
                  value={initialFcffB}
                  onChange={(e) => setInitialFcffB(Number(e.target.value))}
                  className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 font-mono text-[12.5px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--ink-secondary)]">Diluted Shares (M)</span>
                <input
                  type="number"
                  step={1}
                  value={sharesM}
                  onChange={(e) => setSharesM(Number(e.target.value))}
                  className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 font-mono text-[12.5px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--ink-secondary)]">Excess Cash ($B)</span>
                <input
                  type="number"
                  step={0.1}
                  value={excessCashB}
                  onChange={(e) => setExcessCashB(Number(e.target.value))}
                  className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 font-mono text-[12.5px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--ink-secondary)]">Total Debt ($B)</span>
                <input
                  type="number"
                  step={0.1}
                  value={debtB}
                  onChange={(e) => setDebtB(Number(e.target.value))}
                  className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 font-mono text-[12.5px]"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Right: Live DCF Outputs + Sensitivity Matrix */}
        <section className="xl:col-span-7 space-y-5">
          <div className="panel p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold">Interactive Intrinsic Value Output</h2>
              <Link to={`/stock/${stock.symbol}`} className="text-[12px] text-[var(--accent)] hover:underline">
                View Full {stock.symbol} Dossier →
              </Link>
            </div>

            {!result.valid ? (
              <div className="rounded bg-[var(--neg-soft)] p-3 text-[12.5px] text-[var(--neg)]">
                {result.error}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
                  <div className="panel-subtle p-3">
                    <div className="font-sans text-[11px] text-[var(--ink-secondary)]">Estimated Fair Value</div>
                    <div className="mt-1 text-[20px] font-semibold text-[var(--ink)]">
                      {formatMoney(result.fairValuePerShare, currency, usdMyr)}
                    </div>
                  </div>
                  <div className="panel-subtle p-3">
                    <div className="font-sans text-[11px] text-[var(--ink-secondary)]">Reference Price*</div>
                    <div className="mt-1 text-[20px] font-semibold">
                      {formatMoney(stock.quote.price, currency, usdMyr)}
                    </div>
                  </div>
                  <div className="panel-subtle p-3">
                    <div className="font-sans text-[11px] text-[var(--ink-secondary)]">Margin of Safety</div>
                    <div className={`mt-1 text-[20px] font-semibold ${result.marginOfSafetyPct >= 15 ? 'text-[var(--pos)]' : result.marginOfSafetyPct < 0 ? 'text-[var(--neg)]' : ''}`}>
                      {formatPct(result.marginOfSafetyPct, true)}
                    </div>
                    <div className="font-sans text-[10px] text-[var(--ink-secondary)]">
                      Upside: {formatPct(result.potentialUpsidePct, true)}
                    </div>
                  </div>
                  <div className="panel-subtle p-3 border-[var(--accent)]/40">
                    <div className="font-sans text-[11px] text-[var(--accent)]">Entry @ {mosTargetPct}% MOS</div>
                    <div className="mt-1 text-[20px] font-semibold text-[var(--accent)]">
                      {formatMoney(customEntryPrice, currency, usdMyr)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11.5px] font-mono border-t border-[var(--border)] pt-3">
                  <div><span className="text-[var(--ink-secondary)]">PV FCFF: </span>{formatCompactMoney(result.pvForecastFcff, 'USD')}</div>
                  <div><span className="text-[var(--ink-secondary)]">PV Term: </span>{formatCompactMoney(result.pvTerminalValue, 'USD')}</div>
                  <div><span className="text-[var(--ink-secondary)]">EV: </span>{formatCompactMoney(result.enterpriseValue, 'USD')}</div>
                  <div><span className="text-[var(--ink-secondary)]">Equity: </span>{formatCompactMoney(result.equityValue, 'USD')}</div>
                </div>
              </>
            )}
          </div>

          {/* 5x5 Sensitivity Heatmap */}
          <div className="panel p-5 space-y-3">
            <div>
              <h2 className="text-[14px] font-semibold">WACC × Terminal Growth Sensitivity Matrix</h2>
              <p className="text-[11.5px] text-[var(--ink-secondary)]">
                Green cells indicate fair value &gt;= 20% above current reference price ({formatMoney(stock.quote.price, currency, usdMyr)}).
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[12px] font-mono tabular-nums border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[var(--ink-secondary)]">
                    <th className="py-2 px-2 text-left font-sans text-[11px]">WACC \ Term g</th>
                    {sensitivityGrid.tgs.map((tg) => (
                      <th key={tg} className="py-2 px-2 text-right">{tg.toFixed(2)}%</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {sensitivityGrid.waccs.map((w, ri) => (
                    <tr key={w}>
                      <td className="py-2 px-2 font-semibold text-[var(--ink-secondary)]">{w.toFixed(2)}%</td>
                      {sensitivityGrid.cells[ri]!.map((cell, ci) => {
                        const isCenter = ri === 2 && ci === 2;
                        const tone = !cell.valid
                          ? 'text-[var(--ink-secondary)]'
                          : cell.marginOfSafetyPct >= 20
                            ? 'bg-[var(--pos-soft)] text-[var(--pos)] font-semibold'
                            : cell.marginOfSafetyPct < -10
                              ? 'bg-[var(--neg-soft)] text-[var(--neg)]'
                              : '';
                        return (
                          <td
                            key={ci}
                            className={`py-2 px-2 text-right ${tone} ${isCenter ? 'ring-1 ring-inset ring-[var(--accent)]' : ''}`}
                          >
                            {cell.valid ? formatMoney(cell.fairValuePerShare, currency, usdMyr) : 'Invalid'}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
