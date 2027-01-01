import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../stores/appStore';
import { OhlcvBar } from '../types/snapshot';
import { formatMoney, formatNum, formatPct } from '../lib/format';
import { PriceChart } from '../charts/PriceChart';
import { EChartBox } from '../charts/EChartBox';

export const TechnicalAnalysisPage: React.FC = () => {
  const { snapshot, stockBySymbol, loadOhlcv, currency, usdMyr, theme } = useApp();
  const [symbol, setSymbol] = useState('NVDA');
  const [bars, setBars] = useState<OhlcvBar[]>([]);
  const [showSma50, setShowSma50] = useState(true);
  const [showSma200, setShowSma200] = useState(true);
  const [showEma21, setShowEma21] = useState(true);

  const stock = stockBySymbol[symbol] ?? snapshot?.stocks[0];

  useEffect(() => {
    let alive = true;
    if (stock) {
      void loadOhlcv(stock.symbol).then((b) => {
        if (alive) setBars(b);
      });
    }
    return () => {
      alive = false;
    };
  }, [stock, loadOhlcv]);

  const vpOption = useMemo(() => {
    if (!stock) return {};
    const isDark = theme === 'dark';
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: 60, right: 16, top: 10, bottom: 24 },
      xAxis: {
        type: 'value',
        axisLabel: { color: isDark ? '#97A59E' : '#66716B', fontSize: 10, formatter: (v: number) => `${(v / 1e6).toFixed(0)}M` },
        splitLine: { lineStyle: { color: isDark ? '#222B27' : '#ECEFEA' } },
      },
      yAxis: {
        type: 'category',
        data: stock.technical.volume_profile.map((b) => `$${b.price_level.toFixed(0)}`),
        axisLabel: { color: isDark ? '#EDF2EF' : '#141816', fontSize: 10 },
      },
      series: [
        {
          name: '120D Volume Profile',
          type: 'bar',
          data: stock.technical.volume_profile.map((b) => b.volume),
          itemStyle: { color: isDark ? '#52C89A' : '#126B50' },
        },
      ],
    };
  }, [stock, theme]);

  if (!snapshot || !stock) return <div className="panel p-6">Loading Technical Analysis...</div>;
  const ta = stock.technical;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em]">Technical Analysis</h1>
          <p className="text-[12.5px] text-[var(--ink-secondary)]">
            Independent, non-repainting daily trend structure, confirmed swing pivots, and rule-based swing research setups.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <select
            value={stock.symbol}
            onChange={(e) => setSymbol(e.target.value)}
            aria-label="Select ticker for technical chart"
            className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[13px] font-semibold"
          >
            {snapshot.stocks.map((s) => (
              <option key={s.symbol} value={s.symbol}>
                {s.symbol} — {s.technical.trend} (RS {s.technical.relative_strength_rating.toFixed(0)})
              </option>
            ))}
          </select>
          <label className="inline-flex items-center gap-1.5 panel px-2.5 py-1.5 cursor-pointer">
            <input type="checkbox" checked={showEma21} onChange={(e) => setShowEma21(e.target.checked)} className="accent-[var(--accent)]" />
            <span>EMA 21</span>
          </label>
          <label className="inline-flex items-center gap-1.5 panel px-2.5 py-1.5 cursor-pointer">
            <input type="checkbox" checked={showSma50} onChange={(e) => setShowSma50(e.target.checked)} className="accent-[var(--accent)]" />
            <span>SMA 50</span>
          </label>
          <label className="inline-flex items-center gap-1.5 panel px-2.5 py-1.5 cursor-pointer">
            <input type="checkbox" checked={showSma200} onChange={(e) => setShowSma200(e.target.checked)} className="accent-[var(--accent)]" />
            <span>SMA 200</span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-9 panel p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <div>
              <Link to={`/stock/${stock.symbol}`} className="font-mono font-semibold text-[14px] hover:text-[var(--accent)]">
                {stock.symbol}
              </Link>
              <span className="ml-2 text-[var(--ink-secondary)]">{stock.name} · {ta.trend} · {ta.market_regime}</span>
            </div>
            <span className="font-mono text-[11px] text-[var(--warn)]">Synthetic Reference Daily OHLCV</span>
          </div>
          <PriceChart
            bars={bars}
            height={420}
            showEma21={showEma21}
            showSma50={showSma50}
            showSma200={showSma200}
            supportLevels={ta.support_zones}
            resistanceLevels={ta.resistance_zones}
          />
        </div>

        <div className="xl:col-span-3 panel p-4 space-y-3">
          <h2 className="text-[13.5px] font-semibold">Volume Profile (120D)</h2>
          <EChartBox option={vpOption} height={240} ariaLabel="120-day price volume profile" />
          <div className="border-t border-[var(--border)] pt-3 space-y-1.5 text-[12px]">
            <div className="font-semibold">Research Entry Scenario</div>
            {ta.setup_complete && ta.research_entry_range ? (
              <div className="font-mono space-y-1">
                <div>Entry Range: {formatMoney(ta.research_entry_range[0], currency, usdMyr)} – {formatMoney(ta.research_entry_range[1], currency, usdMyr)}</div>
                <div>Invalidation: {formatMoney(ta.invalidation_level, currency, usdMyr)}</div>
                <div>Modeled R:R: {formatNum(ta.risk_reward_ratio, 2)}x</div>
              </div>
            ) : (
              <p className="text-[var(--ink-secondary)]">
                Setup incomplete — MMARZKET does not manufacture an entry signal when trend or pullback criteria are unmet.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="panel p-4 space-y-3">
          <h2 className="text-[14px] font-semibold">Moving Averages & Oscillators</h2>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 text-[12px] font-mono">
            {[
              ['SMA 20', formatMoney(ta.moving_averages.sma_20, currency, usdMyr)],
              ['SMA 50', formatMoney(ta.moving_averages.sma_50, currency, usdMyr)],
              ['SMA 150', formatMoney(ta.moving_averages.sma_150, currency, usdMyr)],
              ['SMA 200', formatMoney(ta.moving_averages.sma_200, currency, usdMyr)],
              ['EMA 9', formatMoney(ta.moving_averages.ema_9, currency, usdMyr)],
              ['EMA 21', formatMoney(ta.moving_averages.ema_21, currency, usdMyr)],
              ['RSI 14', formatNum(ta.rsi_14, 1)],
              ['ADX 14', formatNum(ta.adx_14, 1)],
              ['MACD', formatNum(ta.macd_line, 2)],
              ['ATR 14', `${formatNum(ta.atr_14, 2)} (${formatPct(ta.atr_pct)})`],
              ['BB Upper', formatMoney(ta.bollinger_upper, currency, usdMyr)],
              ['BB Lower', formatMoney(ta.bollinger_lower, currency, usdMyr)],
            ].map(([k, v]) => (
              <div key={k} className="panel-subtle p-2">
                <div className="font-sans text-[10.5px] text-[var(--ink-secondary)]">{k}</div>
                <div className="font-semibold">{v}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel p-4 space-y-3">
          <h2 className="text-[14px] font-semibold">Rule-Based Strategy Checklist</h2>
          <div className="divide-y divide-[var(--border)]">
            {ta.strategies.map((st) => (
              <div key={st.id} className="py-2.5 flex items-center justify-between gap-2 text-[12.5px]">
                <div>
                  <div className="font-medium">
                    {st.name}
                    {st.experimental && <span className="ml-1.5 text-[10px] font-mono text-[var(--warn)]">EXPERIMENTAL</span>}
                  </div>
                  <div className="text-[11.5px] text-[var(--ink-secondary)]">{st.summary}</div>
                </div>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--surface-subtle)]">
                  {st.criteria_passed}/{st.criteria_total} · {st.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
