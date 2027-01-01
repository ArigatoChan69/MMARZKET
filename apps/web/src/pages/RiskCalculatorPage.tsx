import React, { useMemo, useState } from 'react';
import { AlertTriangle, Lock } from 'lucide-react';
import { useApp } from '../stores/appStore';
import { calculatePositionSize, formatMoney } from '../lib/format';

export const RiskCalculatorPage: React.FC = () => {
  const { snapshot, usdMyr } = useApp();

  const [capitalMyr, setCapitalMyr] = useState(50000);
  const [fxRate, setFxRate] = useState(usdMyr);
  const [riskPct, setRiskPct] = useState(1.0);
  const [entryUsd, setEntryUsd] = useState(140.0);
  const [invalidationUsd, setInvalidationUsd] = useState(126.0);
  const [targetUsd, setTargetUsd] = useState(182.0);
  const [brokerFeeUsd, setBrokerFeeUsd] = useState(2.5);
  const [fxSpreadPct, setFxSpreadPct] = useState(0.35);
  const [allowFractional, setAllowFractional] = useState(false);

  const autofillFromSymbol = (sym: string) => {
    const s = snapshot?.stocks.find((x) => x.symbol === sym);
    if (!s) return;
    const entry = s.quote.price;
    const inv = s.technical.invalidation_level ?? +(entry * 0.9).toFixed(2);
    const target = s.valuation.fair_value_base && s.valuation.fair_value_base > entry
      ? s.valuation.fair_value_base
      : +(entry * 1.25).toFixed(2);
    setEntryUsd(+entry.toFixed(2));
    setInvalidationUsd(+Math.min(inv, entry * 0.96).toFixed(2));
    setTargetUsd(+target.toFixed(2));
  };

  const out = useMemo(
    () =>
      calculatePositionSize({
        capitalMyr,
        usdMyrRate: fxRate,
        riskPct,
        entryPriceUsd: entryUsd,
        invalidationPriceUsd: invalidationUsd,
        targetPriceUsd: targetUsd,
        brokerFeeUsd,
        fxSpreadPct,
        allowFractional,
      }),
    [capitalMyr, fxRate, riskPct, entryUsd, invalidationUsd, targetUsd, brokerFeeUsd, fxSpreadPct, allowFractional]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em]">Risk & Position Size Calculator</h1>
          <p className="text-[12.5px] text-[var(--ink-secondary)]">
            Built for Malaysian investors sizing long-only US equity positions in MYR with explicit USD/MYR FX drag and fee modeling.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--ink-secondary)] panel px-2.5 py-1.5">
          <Lock className="h-3.5 w-3.5 text-[var(--accent)]" />
          Personal inputs stay strictly in your browser
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-5 panel p-5 space-y-4 text-[12.5px]">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
            <h2 className="text-[14px] font-semibold">Position Parameters</h2>
            {snapshot && (
              <select
                defaultValue=""
                onChange={(e) => autofillFromSymbol(e.target.value)}
                aria-label="Prefill prices from covered ticker"
                className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1 font-mono text-[11.5px]"
              >
                <option value="">Prefill from Ticker...</option>
                {snapshot.stocks.map((s) => (
                  <option key={s.symbol} value={s.symbol}>{s.symbol} (${s.quote.price.toFixed(2)})</option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-secondary)]">Portfolio Capital (MYR)</span>
              <input
                type="number"
                min={100}
                step={500}
                value={capitalMyr}
                onChange={(e) => setCapitalMyr(Number(e.target.value))}
                className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-secondary)]">USD / MYR Exchange Rate</span>
              <input
                type="number"
                step={0.01}
                value={fxRate}
                onChange={(e) => setFxRate(Number(e.target.value))}
                className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 font-mono"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[11px] text-[var(--ink-secondary)]">Risk Per Position (% of Capital)</span>
              <span className="font-mono font-semibold text-[var(--accent)]">{riskPct.toFixed(2)}%</span>
            </div>
            <div className="flex gap-1.5">
              {[0.25, 0.5, 1.0, 2.0].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setRiskPct(p)}
                  className={`flex-1 rounded border py-1 font-mono text-[11.5px] ${
                    riskPct === p
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {p.toFixed(2)}%
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-secondary)]">Entry (USD)</span>
              <input type="number" step={0.5} value={entryUsd} onChange={(e) => setEntryUsd(Number(e.target.value))} className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 font-mono" />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-secondary)]">Invalidation (USD)</span>
              <input type="number" step={0.5} value={invalidationUsd} onChange={(e) => setInvalidationUsd(Number(e.target.value))} className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 font-mono" />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-secondary)]">Research Target</span>
              <input type="number" step={0.5} value={targetUsd} onChange={(e) => setTargetUsd(Number(e.target.value))} className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 font-mono" />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-secondary)]">Broker Fee / Side (USD)</span>
              <input type="number" step={0.5} value={brokerFeeUsd} onChange={(e) => setBrokerFeeUsd(Number(e.target.value))} className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 font-mono" />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-secondary)]">FX Spread / Side (%)</span>
              <input type="number" step={0.05} value={fxSpreadPct} onChange={(e) => setFxSpreadPct(Number(e.target.value))} className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 font-mono" />
            </label>
          </div>

          <label className="flex items-center gap-2 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={allowFractional}
              onChange={(e) => setAllowFractional(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            <span>Allow fractional shares</span>
          </label>
        </section>

        <section className="xl:col-span-7 space-y-4">
          <div className="panel p-5 space-y-4">
            <h2 className="text-[14px] font-semibold">Modeled Position Sizing & Downside</h2>
            {!out.valid ? (
              <div className="rounded bg-[var(--neg-soft)] p-3 text-[12.5px] text-[var(--neg)]">{out.error}</div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
                  <div className="panel-subtle p-3 border-[var(--accent)]/40">
                    <div className="font-sans text-[11px] text-[var(--accent)]">Estimated Shares</div>
                    <div className="mt-1 text-[22px] font-semibold text-[var(--accent)]">
                      {allowFractional ? out.shares.toFixed(4) : out.shares}
                    </div>
                  </div>
                  <div className="panel-subtle p-3">
                    <div className="font-sans text-[11px] text-[var(--ink-secondary)]">Position Value</div>
                    <div className="mt-1 text-[17px] font-semibold">{formatMoney(out.positionValueUsd, 'USD')}</div>
                    <div className="text-[11px] text-[var(--ink-secondary)]">
                      RM {out.positionValueMyr.toLocaleString('en-US', { maximumFractionDigits: 0 })} ({out.capitalUtilizationPct.toFixed(1)}%)
                    </div>
                  </div>
                  <div className="panel-subtle p-3">
                    <div className="font-sans text-[11px] text-[var(--neg)]">Modeled Loss @ Stop</div>
                    <div className="mt-1 text-[17px] font-semibold text-[var(--neg)]">
                      -{formatMoney(out.estimatedLossUsd, 'USD')}
                    </div>
                    <div className="text-[11px] text-[var(--ink-secondary)]">
                      -RM {out.estimatedLossMyr.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    </div>
                  </div>
                  <div className="panel-subtle p-3">
                    <div className="font-sans text-[11px] text-[var(--pos)]">Reward / Risk</div>
                    <div className="mt-1 text-[22px] font-semibold text-[var(--pos)]">
                      {out.rewardToRisk.toFixed(2)}R
                    </div>
                    <div className="text-[11px] text-[var(--ink-secondary)]">
                      +{formatMoney(out.estimatedGainUsd, 'USD')}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px] border-t border-[var(--border)] pt-3">
                  <div>
                    <div className="text-[var(--ink-secondary)]">Risk Budget</div>
                    <div className="font-mono font-medium">
                      RM {out.riskBudgetMyr.toFixed(0)} ({formatMoney(out.riskBudgetUsd, 'USD')})
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--ink-secondary)]">Round-Trip Fee + FX Drag</div>
                    <div className="font-mono font-medium">{formatMoney(out.feeAndFxDragUsd, 'USD')}</div>
                  </div>
                  <div>
                    <div className="text-[var(--ink-secondary)]">±5% USD/MYR FX Exposure</div>
                    <div className="font-mono font-medium">±RM {out.fxSensitivity5PctMyr.toFixed(0)}</div>
                  </div>
                </div>

                {out.cashConstrained && (
                  <div className="rounded bg-[var(--warn-soft)] p-2.5 text-[12px] text-[var(--warn)]">
                    Position size capped by available portfolio cash ({formatMoney(out.capitalUsd, 'USD')}) rather than risk budget.
                  </div>
                )}
              </>
            )}
          </div>

          <div className="panel p-4 flex items-start gap-2.5 text-[12px] text-[var(--ink-secondary)]">
            <AlertTriangle className="h-4 w-4 text-[var(--warn)] shrink-0 mt-0.5" />
            <p>
              <strong>Gap Risk & Execution Disclaimer:</strong> Stop orders and modeled invalidation prices do NOT guarantee execution at the modeled loss during overnight earnings gaps, trading halts, or illiquid market conditions. Always account for earnings calendar dates and USD/MYR currency fluctuations.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
