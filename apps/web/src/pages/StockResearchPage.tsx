import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Info,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../stores/appStore';
import { OhlcvBar, ScoreTrace } from '../types/snapshot';
import { formatCompactMoney, formatDateShort, formatMoney, formatNum, formatPct } from '../lib/format';
import { GradeChip, RiskChip, ShariahBadge } from '../components/StatusBadges';
import { PriceChart } from '../charts/PriceChart';
import { EChartBox } from '../charts/EChartBox';

const TABS = [
  { id: 'overview', label: 'Thesis & Summary' },
  { id: 'financials', label: 'Financials & Charts' },
  { id: 'scoring', label: 'Scoring & Formulas' },
  { id: 'health', label: 'Health & Cash Flow' },
  { id: 'valuation', label: 'Valuation' },
  { id: 'technical', label: 'Technical' },
  { id: 'shariah', label: 'Shariah & Risks' },
  { id: 'sources', label: 'Sources' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export const StockResearchPage: React.FC = () => {
  const { symbol } = useParams<{ symbol?: string }>();
  const navigate = useNavigate();
  const { snapshot, stockBySymbol, loadOhlcv, currency, usdMyr, personalWatchlist, toggleWatchlistSymbol, theme } =
    useApp();

  const activeSymbol = symbol?.toUpperCase() || snapshot?.stocks[0]?.symbol || 'MSFT';
  const stock = stockBySymbol[activeSymbol];

  const [tab, setTab] = useState<TabId>('overview');
  const [bars, setBars] = useState<OhlcvBar[]>([]);
  const [inspectTrace, setInspectTrace] = useState<ScoreTrace | null>(null);

  useEffect(() => {
    let alive = true;
    setBars([]);
    if (stock) {
      void loadOhlcv(stock.symbol).then((b) => {
        if (alive) setBars(b);
      });
    }
    return () => {
      alive = false;
    };
  }, [stock, loadOhlcv]);

  const financialCharts = useMemo(() => {
    if (!stock) return null;
    const isDark = theme === 'dark';
    const years = stock.financial_history.map((f) => `FY${f.fiscal_year}`);
    const axisLabel = { color: isDark ? '#97A59E' : '#66716B', fontSize: 11 };
    const splitLine = { lineStyle: { color: isDark ? '#222B27' : '#ECEFEA' } };

    const revFcfOption = {
      tooltip: { trigger: 'axis' },
      legend: { top: 0, textStyle: { color: isDark ? '#EDF2EF' : '#141816', fontSize: 11 } },
      grid: { left: 52, right: 16, top: 30, bottom: 24 },
      xAxis: { type: 'category', data: years, axisLabel },
      yAxis: { type: 'value', axisLabel: { ...axisLabel, formatter: '${value}B' }, splitLine },
      series: [
        {
          name: 'Revenue ($B)',
          type: 'bar',
          data: stock.financial_history.map((f) => (f.revenue ? +(f.revenue / 1e9).toFixed(2) : null)),
          itemStyle: { color: isDark ? '#52C89A' : '#126B50' },
        },
        {
          name: 'Free Cash Flow ($B)',
          type: 'bar',
          data: stock.financial_history.map((f) => (f.free_cash_flow ? +(f.free_cash_flow / 1e9).toFixed(2) : null)),
          itemStyle: { color: isDark ? '#3B82F6' : '#2563EB' },
        },
        {
          name: 'Net Income ($B)',
          type: 'line',
          smooth: false,
          data: stock.financial_history.map((f) => (f.net_income ? +(f.net_income / 1e9).toFixed(2) : null)),
          itemStyle: { color: '#A16A12' },
        },
      ],
    };

    const marginsOption = {
      tooltip: { trigger: 'axis' },
      legend: { top: 0, textStyle: { color: isDark ? '#EDF2EF' : '#141816', fontSize: 11 } },
      grid: { left: 48, right: 16, top: 30, bottom: 24 },
      xAxis: { type: 'category', data: years, axisLabel },
      yAxis: { type: 'value', axisLabel: { ...axisLabel, formatter: '{value}%' }, splitLine },
      series: [
        {
          name: 'Gross Margin %',
          type: 'line',
          data: stock.financial_history.map((f) =>
            f.gross_profit && f.revenue ? +((f.gross_profit / f.revenue) * 100).toFixed(1) : null
          ),
          itemStyle: { color: isDark ? '#52C89A' : '#126B50' },
        },
        {
          name: 'Operating Margin %',
          type: 'line',
          data: stock.financial_history.map((f) =>
            f.operating_income && f.revenue ? +((f.operating_income / f.revenue) * 100).toFixed(1) : null
          ),
          itemStyle: { color: '#2563EB' },
        },
        {
          name: 'FCF Margin %',
          type: 'line',
          data: stock.financial_history.map((f) =>
            f.free_cash_flow && f.revenue ? +((f.free_cash_flow / f.revenue) * 100).toFixed(1) : null
          ),
          itemStyle: { color: '#A16A12' },
        },
      ],
    };

    const debtSharesOption = {
      tooltip: { trigger: 'axis' },
      legend: { top: 0, textStyle: { color: isDark ? '#EDF2EF' : '#141816', fontSize: 11 } },
      grid: { left: 52, right: 52, top: 30, bottom: 24 },
      xAxis: { type: 'category', data: years, axisLabel },
      yAxis: [
        { type: 'value', name: '$B', axisLabel, splitLine },
        { type: 'value', name: 'Shares (M)', axisLabel, splitLine: { show: false } },
      ],
      series: [
        {
          name: 'Total Debt ($B)',
          type: 'bar',
          data: stock.financial_history.map((f) => (f.total_debt ? +(f.total_debt / 1e9).toFixed(2) : null)),
          itemStyle: { color: isDark ? '#E86A70' : '#B83D42' },
        },
        {
          name: 'Cash & ST Inv ($B)',
          type: 'bar',
          data: stock.financial_history.map((f) =>
            f.cash_and_short_term_investments ? +(f.cash_and_short_term_investments / 1e9).toFixed(2) : null
          ),
          itemStyle: { color: isDark ? '#47D19A' : '#087A55' },
        },
        {
          name: 'Diluted Shares (M)',
          type: 'line',
          yAxisIndex: 1,
          data: stock.financial_history.map((f) =>
            f.diluted_shares ? +(f.diluted_shares / 1e6).toFixed(1) : null
          ),
          itemStyle: { color: '#64748B' },
        },
      ],
    };

    return { revFcfOption, marginsOption, debtSharesOption };
  }, [stock, theme]);

  if (!snapshot) return <div className="panel p-6 text-[13px]">Loading research dossier...</div>;
  if (!stock) {
    return (
      <div className="panel p-6 space-y-2">
        <h1 className="text-[16px] font-semibold">Security "{activeSymbol}" Not Found</h1>
        <p className="text-[13px] text-[var(--ink-secondary)]">
          This symbol is not in the current published MMARZKET universe.
        </p>
        <Link to="/screener" className="text-[13px] text-[var(--accent)] underline">
          Return to Stock Screener
        </Link>
      </div>
    );
  }

  const isSaved = personalWatchlist.some((w) => w.symbol === stock.symbol);
  const peers = snapshot.stocks.filter((s) => s.sector === stock.sector && s.symbol !== stock.symbol).slice(0, 5);

  return (
    <div className="space-y-5">
      {/* Ticker Switcher + Header */}
      <div className="panel p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={stock.symbol}
                onChange={(e) => navigate(`/stock/${e.target.value}`)}
                aria-label="Switch researched stock"
                className="rounded border border-[var(--border-strong)] bg-[var(--bg)] px-2 py-1 font-mono text-[14px] font-semibold"
              >
                {snapshot.stocks.map((s) => (
                  <option key={s.symbol} value={s.symbol}>
                    {s.symbol} — {s.name}
                  </option>
                ))}
              </select>
              <span className="font-mono text-[11px] text-[var(--ink-secondary)]">
                {stock.exchange} · CIK {stock.cik}
              </span>
              <ShariahBadge status={stock.shariah.status} />
              <RiskChip level={stock.risk.risk_level} penalty={stock.risk.total_penalty} />
            </div>
            <h1 className="text-[20px] sm:text-[24px] font-semibold tracking-[-0.02em]">
              {stock.name}
            </h1>
            <p className="text-[12.5px] text-[var(--ink-secondary)]">
              {stock.sector} · {stock.industry} · {stock.cap_tier} · Universe: {stock.universe_tier}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="text-left lg:text-right">
              <div className="font-mono text-[22px] font-semibold tabular-nums">
                {formatMoney(stock.quote.price, currency, usdMyr)}
              </div>
              <div className="flex items-center gap-2 text-[12px] font-mono">
                <span className={stock.quote.change_pct >= 0 ? 'text-[var(--pos)]' : 'text-[var(--neg)]'}>
                  {formatPct(stock.quote.change_pct, true, 2)}
                </span>
                <span className="text-[var(--ink-secondary)]">Demo Ref · {stock.quote.data_date}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="panel-subtle px-3 py-1.5 text-center">
                <div className="text-[10px] text-[var(--ink-secondary)]">LONG-TERM</div>
                <GradeChip grade={stock.scores.long_term_grade} score={stock.scores.long_term_score} />
              </div>
              <div className="panel-subtle px-3 py-1.5 text-center">
                <div className="text-[10px] text-[var(--ink-secondary)]">SWING</div>
                <GradeChip grade={stock.scores.swing_grade} score={stock.scores.swing_score} />
              </div>
              <div className="panel-subtle px-3 py-1.5 text-center">
                <div className="text-[10px] text-[var(--ink-secondary)]">CONFIDENCE</div>
                <div className="font-mono text-[12px] font-semibold">
                  {stock.data_confidence.score.toFixed(0)} ({stock.data_confidence.classification})
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleWatchlistSymbol(stock.symbol)}
                className={`inline-flex items-center gap-1.5 rounded border px-3 py-2 text-[12px] font-medium ${
                  isSaved
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} />
                {isSaved ? 'Saved' : 'Watchlist'}
              </button>
            </div>
          </div>
        </div>

        {/* Critical Override Banner if excluded */}
        {stock.risk.critical_overrides.length > 0 && (
          <div className="rounded border border-[var(--neg)]/40 bg-[var(--neg-soft)] px-3.5 py-2.5 text-[12.5px] text-[var(--neg)] flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <strong>Excluded from Primary Opportunity Rankings:</strong>{' '}
              {stock.risk.critical_overrides.map((o) => o.reason).join(' ')}
            </div>
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-1 border-t border-[var(--border)] pt-3">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded px-3 py-1.5 text-[12px] font-medium transition-colors ${
                tab === t.id
                  ? 'bg-[var(--accent)] text-[var(--bg)]'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Price Chart always visible on Overview & Technical tabs */}
      {(tab === 'overview' || tab === 'technical') && (
        <div className="panel p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <div className="font-semibold">
              Daily Candlestick & Key Levels{' '}
              <span className="font-normal text-[var(--ink-secondary)]">
                (Synthetic Reference Series · SMA 50 blue, SMA 200 slate, Base DCF dashed)
              </span>
            </div>
            <div className="font-mono text-[11px] text-[var(--ink-secondary)]">
              52W Range: {formatMoney(stock.technical.low_52w, currency, usdMyr)} – {formatMoney(stock.technical.high_52w, currency, usdMyr)}
            </div>
          </div>
          <PriceChart
            bars={bars}
            height={340}
            showSma50
            showSma200
            showEma21={tab === 'technical'}
            supportLevels={stock.technical.support_zones}
            resistanceLevels={stock.technical.resistance_zones}
            fairValueLine={stock.valuation.fair_value_base}
          />
        </div>
      )}

      {/* TAB: OVERVIEW & STRUCTURED RESEARCH REPORT */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-8 space-y-4">
            <div className="panel p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
                <h2 className="text-[15px] font-semibold">Structured Investment Research Report</h2>
                <span className="font-mono text-[11px] text-[var(--ink-secondary)]">
                  Reviewed {stock.report.last_review_date}
                </span>
              </div>
              <div className="space-y-3.5 text-[13px] leading-relaxed">
                <div>
                  <h3 className="text-[12px] font-semibold text-[var(--accent)] mb-1">Investment Summary</h3>
                  <p>{stock.report.investment_summary}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h3 className="text-[12px] font-semibold text-[var(--ink)] mb-1">Business Model</h3>
                    <p className="text-[var(--ink-secondary)]">{stock.report.business_model}</p>
                  </div>
                  <div>
                    <h3 className="text-[12px] font-semibold text-[var(--ink)] mb-1">Revenue Breakdown</h3>
                    <p className="text-[var(--ink-secondary)]">{stock.report.revenue_breakdown}</p>
                  </div>
                  <div>
                    <h3 className="text-[12px] font-semibold text-[var(--ink)] mb-1">Competitive Position</h3>
                    <p className="text-[var(--ink-secondary)]">{stock.report.competitive_position}</p>
                  </div>
                  <div>
                    <h3 className="text-[12px] font-semibold text-[var(--ink)] mb-1">Financial Strength</h3>
                    <p className="text-[var(--ink-secondary)]">{stock.report.financial_strength}</p>
                  </div>
                  <div>
                    <h3 className="text-[12px] font-semibold text-[var(--ink)] mb-1">Growth Outlook</h3>
                    <p className="text-[var(--ink-secondary)]">{stock.report.growth_outlook}</p>
                  </div>
                  <div>
                    <h3 className="text-[12px] font-semibold text-[var(--ink)] mb-1">Cash Flow Quality</h3>
                    <p className="text-[var(--ink-secondary)]">{stock.report.cash_flow_quality}</p>
                  </div>
                </div>
                <div>
                  <h3 className="text-[12px] font-semibold text-[var(--ink)] mb-1">Valuation Summary</h3>
                  <p className="text-[var(--ink-secondary)]">{stock.report.valuation_summary}</p>
                </div>

                {/* Bear / Base / Bull Cases */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                  <div className="panel-subtle p-3">
                    <div className="text-[11px] font-semibold text-[var(--neg)]">BEAR CASE</div>
                    <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">{stock.report.bear_case}</p>
                  </div>
                  <div className="panel-subtle p-3 border-[var(--accent)]/40">
                    <div className="text-[11px] font-semibold text-[var(--accent)]">BASE CASE</div>
                    <p className="mt-1 text-[12px] text-[var(--ink)]">{stock.report.base_case}</p>
                  </div>
                  <div className="panel-subtle p-3">
                    <div className="text-[11px] font-semibold text-[var(--pos)]">BULL CASE</div>
                    <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">{stock.report.bull_case}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  <div>
                    <h3 className="text-[12px] font-semibold text-[var(--ink)] mb-1">Upcoming Catalysts</h3>
                    <ul className="list-disc pl-4 space-y-1 text-[12px] text-[var(--ink-secondary)]">
                      {stock.report.upcoming_catalysts.map((c) => <li key={c}>{c}</li>)}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-[12px] font-semibold text-[var(--neg)] mb-1">Thesis Invalidation Triggers</h3>
                    <ul className="list-disc pl-4 space-y-1 text-[12px] text-[var(--ink-secondary)]">
                      {stock.report.thesis_invalidation.map((c) => <li key={c}>{c}</li>)}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="xl:col-span-4 space-y-4">
            {/* 6-Pillar Scorecard Summary */}
            <div className="panel p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[13.5px] font-semibold">Fundamental Pillar Breakdown</h2>
                <button
                  type="button"
                  onClick={() => setTab('scoring')}
                  className="text-[11.5px] text-[var(--accent)] hover:underline"
                >
                  Inspect Formulas
                </button>
              </div>
              {[
                ['Business Quality (25% LT / 15% SW)', stock.scores.quality.score],
                ['Growth (15% LT / 20% SW)', stock.scores.growth.score],
                ['Financial Health (15% LT / 10% SW)', stock.scores.financial_health.score],
                ['Cash Flow Quality (15% LT / 10% SW)', stock.scores.cash_flow.score],
                ['Earnings Momentum (10% LT / 35% SW)', stock.scores.earnings_momentum.score],
                ['Valuation (20% LT / 10% SW)', stock.scores.valuation_score],
              ].map(([label, val]) => (
                <div key={label as string} className="space-y-1">
                  <div className="flex justify-between text-[12px]">
                    <span className="text-[var(--ink-secondary)]">{label as string}</span>
                    <span className="font-mono font-semibold tabular-nums">{(val as number).toFixed(1)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${Math.min(100, Math.max(0, val as number))}%` }}
                    />
                  </div>
                </div>
              ))}
              {stock.scores.sector_blended && (
                <p className="text-[11px] text-[var(--ink-secondary)] pt-1">
                  Blended 60% Absolute + 40% Sector Percentile across {stock.scores.sector_peer_count} sector peers.
                </p>
              )}
            </div>

            {/* Research Price Zones */}
            <div className="panel p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[13.5px] font-semibold">Research Price Zones</h2>
                <Link to={`/valuation?symbol=${stock.symbol}`} className="text-[11.5px] text-[var(--accent)] hover:underline">
                  Edit DCF
                </Link>
              </div>
              {stock.valuation.dcf_available ? (
                <div className="space-y-1.5 text-[12px]">
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-secondary)]">Base Fair Value</span>
                    <span className="font-mono font-semibold">{formatMoney(stock.valuation.fair_value_base, currency, usdMyr)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-secondary)]">Preferred Entry (25% MOS)</span>
                    <span className="font-mono font-semibold text-[var(--accent)]">{formatMoney(stock.valuation.preferred_research_price, currency, usdMyr)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-secondary)]">Margin of Safety / Upside</span>
                    <span className="font-mono">
                      {formatPct(stock.valuation.margin_of_safety_pct, true)} / {formatPct(stock.valuation.potential_upside_pct, true)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-secondary)]">Reverse DCF Implied Growth</span>
                    <span className="font-mono">{formatPct(stock.valuation.reverse_dcf_implied_growth_pct)}</span>
                  </div>
                </div>
              ) : (
                <p className="text-[12px] text-[var(--ink-secondary)]">{stock.valuation.dcf_suppression_reason}</p>
              )}
            </div>

            {/* Sector Peer Comparison */}
            {peers.length > 0 && (
              <div className="panel p-4 space-y-2.5">
                <h2 className="text-[13.5px] font-semibold">Sector Peers ({stock.sector})</h2>
                <div className="divide-y divide-[var(--border)] text-[12px]">
                  {peers.map((p) => (
                    <div key={p.symbol} className="py-1.5 flex items-center justify-between">
                      <Link to={`/stock/${p.symbol}`} className="font-mono font-semibold hover:text-[var(--accent)]">
                        {p.symbol}
                      </Link>
                      <div className="flex items-center gap-3 font-mono text-[11.5px]">
                        <span>ROIC {formatPct(p.scores.key_metrics.roic_3y_median_pct)}</span>
                        <span>LT {p.scores.long_term_score.toFixed(1)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: AUDITED SEC 10-K FINANCIALS & CHARTS */}
      {tab === 'financials' && financialCharts && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="panel p-4">
              <h3 className="text-[13px] font-semibold mb-2">Revenue, Net Income & FCF (SEC 10-K)</h3>
              <EChartBox option={financialCharts.revFcfOption} height={240} />
            </div>
            <div className="panel p-4">
              <h3 className="text-[13px] font-semibold mb-2">Margin Trajectory (%)</h3>
              <EChartBox option={financialCharts.marginsOption} height={240} />
            </div>
            <div className="panel p-4">
              <h3 className="text-[13px] font-semibold mb-2">Debt, Cash & Diluted Shares</h3>
              <EChartBox option={financialCharts.debtSharesOption} height={240} />
            </div>
          </div>

          <div className="panel overflow-hidden">
            <div className="border-b border-[var(--border)] px-4 py-3 flex items-center justify-between">
              <h2 className="text-[14px] font-semibold">Audited SEC EDGAR Annual Financial History (Form 10-K)</h2>
              <a
                href={stock.provenance.sec_edgar_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[12px] text-[var(--accent)] hover:underline"
              >
                SEC EDGAR Filings <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-left text-[11px] text-[var(--ink-secondary)]">
                    <th className="py-2 pl-4 pr-2">Line Item (USD)</th>
                    {stock.financial_history.map((f) => (
                      <th key={f.fiscal_year} className="py-2 px-3 text-right font-mono">
                        FY{f.fiscal_year}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] font-mono tabular-nums">
                  {[
                    ['Revenue', (f: typeof stock.financial_history[0]) => formatCompactMoney(f.revenue, 'USD')],
                    ['Gross Profit', (f: typeof stock.financial_history[0]) => formatCompactMoney(f.gross_profit, 'USD')],
                    ['Operating Income (EBIT)', (f: typeof stock.financial_history[0]) => formatCompactMoney(f.operating_income, 'USD')],
                    ['Net Income', (f: typeof stock.financial_history[0]) => formatCompactMoney(f.net_income, 'USD')],
                    ['Diluted EPS', (f: typeof stock.financial_history[0]) => formatMoney(f.eps_diluted, 'USD')],
                    ['Operating Cash Flow', (f: typeof stock.financial_history[0]) => formatCompactMoney(f.operating_cash_flow, 'USD')],
                    ['Capital Expenditure', (f: typeof stock.financial_history[0]) => formatCompactMoney(f.capex, 'USD')],
                    ['Free Cash Flow', (f: typeof stock.financial_history[0]) => formatCompactMoney(f.free_cash_flow, 'USD')],
                    ['Stock-Based Comp', (f: typeof stock.financial_history[0]) => formatCompactMoney(f.stock_based_compensation, 'USD')],
                    ['Cash & ST Investments', (f: typeof stock.financial_history[0]) => formatCompactMoney(f.cash_and_short_term_investments, 'USD')],
                    ['Total Debt', (f: typeof stock.financial_history[0]) => formatCompactMoney(f.total_debt, 'USD')],
                    ['Shareholders Equity', (f: typeof stock.financial_history[0]) => formatCompactMoney(f.shareholders_equity, 'USD')],
                    ['Total Assets', (f: typeof stock.financial_history[0]) => formatCompactMoney(f.total_assets, 'USD')],
                    ['10-K Filed Date', (f: typeof stock.financial_history[0]) => formatDateShort(f.filed_date)],
                  ].map(([label, fn]) => (
                    <tr key={label as string} className="hover:bg-[var(--surface-subtle)]/50">
                      <td className="py-2 pl-4 pr-2 font-sans text-[var(--ink-secondary)]">{label as string}</td>
                      {stock.financial_history.map((f) => (
                        <td key={f.fiscal_year} className="py-2 px-3 text-right">
                          {(fn as (x: typeof f) => string)(f)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: TRANSPARENT SCORING & FORMULA INSPECTOR */}
      {tab === 'scoring' && (
        <div className="space-y-4">
          <p className="text-[12.5px] text-[var(--ink-secondary)]">
            Click <strong>Inspect</strong> on any indicator to verify its exact formula, calculation detail, effective renormalized weight, and SEC EDGAR filing source.
          </p>
          {[
            stock.scores.quality,
            stock.scores.growth,
            stock.scores.financial_health,
            stock.scores.cash_flow,
            stock.scores.earnings_momentum,
          ].map((cat) => (
            <div key={cat.name} className="panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2.5">
                <div className="font-semibold text-[13px]">{cat.name}</div>
                <div className="flex items-center gap-3 font-mono text-[12px]">
                  <span className="text-[var(--ink-secondary)]">Coverage {cat.coverage_pct.toFixed(0)}%</span>
                  <span className="font-semibold text-[var(--accent)]">{cat.score.toFixed(1)} / 100</span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[12px]">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-left text-[11px] text-[var(--ink-secondary)]">
                      <th className="py-2 pl-4 pr-2">Indicator</th>
                      <th className="py-2 px-2 text-right">Observed Value</th>
                      <th className="py-2 px-2 text-right">Sub-Score</th>
                      <th className="py-2 px-2 text-right">Eff. Weight</th>
                      <th className="py-2 pl-2 pr-4 text-right">Traceability</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {cat.traces.map((t) => (
                      <tr key={t.metric} className="hover:bg-[var(--surface-subtle)]/60">
                        <td className="py-2 pl-4 pr-2 font-medium">{t.metric}</td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums">{t.formatted_value}</td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums">
                          {t.raw_score !== null ? t.raw_score.toFixed(1) : 'Excluded'}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums">{t.weight_effective.toFixed(1)}%</td>
                        <td className="py-2 pl-2 pr-4 text-right">
                          <button
                            type="button"
                            onClick={() => setInspectTrace(t)}
                            className="inline-flex items-center gap-1 rounded border border-[var(--border)] px-2 py-0.5 text-[11px] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                          >
                            <Info className="h-3 w-3" /> Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB: FINANCIAL HEALTH (PIOTROSKI 9-COMPONENT) & CASH FLOW */}
      {tab === 'health' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="panel p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
              <div>
                <h2 className="text-[14px] font-semibold">Piotroski F-Score Breakdown</h2>
                <p className="text-[11.5px] text-[var(--ink-secondary)]">All 9 binary signals evaluated from audited SEC 10-K filings</p>
              </div>
              <span className="font-mono text-[18px] font-semibold text-[var(--accent)]">
                {stock.scores.piotroski.score} / {stock.scores.piotroski.max_available}
              </span>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {stock.scores.piotroski.components.map((c) => (
                <div key={c.id} className="py-2 flex items-center justify-between gap-2 text-[12.5px]">
                  <div className="flex items-center gap-2">
                    {c.passed === true ? (
                      <CheckCircle2 className="h-4 w-4 text-[var(--pos)] shrink-0" />
                    ) : c.passed === false ? (
                      <XCircle className="h-4 w-4 text-[var(--neg)] shrink-0" />
                    ) : (
                      <Info className="h-4 w-4 text-[var(--ink-secondary)] shrink-0" />
                    )}
                    <span>{c.id}. {c.name}</span>
                  </div>
                  <span className="font-mono text-[11.5px] text-[var(--ink-secondary)]">{c.detail}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="panel p-4 space-y-2.5 text-[12.5px]">
              <h2 className="text-[14px] font-semibold border-b border-[var(--border)] pb-2">Balance Sheet & Solvency Ratios</h2>
              <div className="grid grid-cols-2 gap-3 font-mono">
                <div className="panel-subtle p-2.5">
                  <div className="font-sans text-[11px] text-[var(--ink-secondary)]">Altman Z-Score</div>
                  <div className="text-[15px] font-semibold">{formatNum(stock.scores.altman_z_score)} ({stock.scores.altman_zone})</div>
                </div>
                <div className="panel-subtle p-2.5">
                  <div className="font-sans text-[11px] text-[var(--ink-secondary)]">Net Debt / EBITDA</div>
                  <div className="text-[15px] font-semibold">{formatNum(stock.scores.key_metrics.net_debt_to_ebitda, 2, 'x')}</div>
                </div>
                <div className="panel-subtle p-2.5">
                  <div className="font-sans text-[11px] text-[var(--ink-secondary)]">Interest Coverage</div>
                  <div className="text-[15px] font-semibold">{formatNum(stock.scores.key_metrics.interest_coverage, 1, 'x')}</div>
                </div>
                <div className="panel-subtle p-2.5">
                  <div className="font-sans text-[11px] text-[var(--ink-secondary)]">Dilution ({stock.scores.dilution_classification})</div>
                  <div className="text-[15px] font-semibold">{formatPct(stock.scores.key_metrics.share_dilution_yoy_pct, true)}</div>
                </div>
              </div>
            </div>

            <div className="panel p-4 space-y-2.5">
              <h2 className="text-[14px] font-semibold">Earnings Quality & Cash Conversion Signals</h2>
              {stock.scores.earnings_quality_flags.length === 0 ? (
                <p className="text-[12.5px] text-[var(--pos)]">
                  No automated earnings-quality divergence flags triggered in latest annual filing.
                </p>
              ) : (
                stock.scores.earnings_quality_flags.map((f) => (
                  <div key={f.flag} className="panel-subtle p-3 space-y-1 text-[12px]">
                    <div className="font-semibold text-[var(--warn)]">{f.flag} ({f.severity})</div>
                    <p>{f.observation}</p>
                    <p className="text-[var(--ink-secondary)]">
                      <strong>Reasonable alternative causes:</strong> {f.reasonable_alternatives}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: VALUATION */}
      {tab === 'valuation' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="panel p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold">DCF Scenarios & Multiples</h2>
              <Link to={`/valuation?symbol=${stock.symbol}`} className="text-[12px] text-[var(--accent)] hover:underline">
                Open Interactive DCF Lab →
              </Link>
            </div>
            {stock.valuation.dcf_available ? (
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr className="border-b border-[var(--border)] text-left text-[11px] text-[var(--ink-secondary)]">
                    <th className="py-2">Scenario</th>
                    <th className="py-2 text-right">Growth</th>
                    <th className="py-2 text-right">WACC</th>
                    <th className="py-2 text-right">Term g</th>
                    <th className="py-2 text-right">Fair Value</th>
                    <th className="py-2 text-right">MOS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] font-mono tabular-nums">
                  {[stock.valuation.bear, stock.valuation.base, stock.valuation.bull].map(
                    (sc) =>
                      sc && (
                        <tr key={sc.label}>
                          <td className="py-2 font-sans font-medium">{sc.label}</td>
                          <td className="py-2 text-right">{sc.growth_rate_pct.toFixed(1)}%</td>
                          <td className="py-2 text-right">{sc.wacc_pct.toFixed(1)}%</td>
                          <td className="py-2 text-right">{sc.terminal_growth_pct.toFixed(1)}%</td>
                          <td className="py-2 text-right font-semibold">{formatMoney(sc.fair_value_per_share, currency, usdMyr)}</td>
                          <td className="py-2 text-right">{formatPct(sc.margin_of_safety_pct, true)}</td>
                        </tr>
                      )
                  )}
                </tbody>
              </table>
            ) : (
              <p className="text-[12.5px] text-[var(--ink-secondary)]">{stock.valuation.dcf_suppression_reason}</p>
            )}
            <div className="grid grid-cols-3 gap-2 pt-2 text-[12px] font-mono">
              <div className="panel-subtle p-2.5">
                <div className="font-sans text-[10.5px] text-[var(--ink-secondary)]">Trailing P/E</div>
                <div className="font-semibold">{formatNum(stock.valuation.multiples.trailing_pe, 1, 'x')}</div>
              </div>
              <div className="panel-subtle p-2.5">
                <div className="font-sans text-[10.5px] text-[var(--ink-secondary)]">EV / EBITDA</div>
                <div className="font-semibold">{formatNum(stock.valuation.multiples.ev_to_ebitda, 1, 'x')}</div>
              </div>
              <div className="panel-subtle p-2.5">
                <div className="font-sans text-[10.5px] text-[var(--ink-secondary)]">Earnings Power Value</div>
                <div className="font-semibold">{formatMoney(stock.valuation.earnings_power_value_per_share, currency, usdMyr)}</div>
              </div>
            </div>
          </div>

          <div className="panel p-4 space-y-2.5">
            <h2 className="text-[14px] font-semibold">Margin of Safety Entry Ladder (10%–40%)</h2>
            <div className="divide-y divide-[var(--border)] text-[12.5px]">
              {stock.valuation.research_price_levels.map((lvl) => (
                <div
                  key={lvl.margin_of_safety_pct}
                  className={`py-2 flex items-center justify-between ${
                    lvl.margin_of_safety_pct === 25 ? 'font-semibold text-[var(--accent)]' : ''
                  }`}
                >
                  <span>{lvl.label}</span>
                  <span className="font-mono tabular-nums">{formatMoney(lvl.price_usd, currency, usdMyr)}</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[var(--ink-secondary)] pt-1">{stock.valuation.uncertainty_note}</p>
          </div>
        </div>
      )}

      {/* TAB: TECHNICAL */}
      {tab === 'technical' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="panel p-4 space-y-3">
            <h2 className="text-[14px] font-semibold">Non-Repainting Indicator Telemetry</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[12px] font-mono">
              {[
                ['Trend', stock.technical.trend],
                ['Regime', stock.technical.market_regime],
                ['RSI (14)', formatNum(stock.technical.rsi_14, 1)],
                ['MACD Hist', formatNum(stock.technical.macd_histogram, 2)],
                ['ATR (14)', `${formatMoney(stock.technical.atr_14, 'USD')} (${formatPct(stock.technical.atr_pct)})`],
                ['ADX (14)', formatNum(stock.technical.adx_14, 1)],
                ['RS Rating', `${stock.technical.relative_strength_rating.toFixed(0)} / 99`],
                ['Rel Volume 20D', formatNum(stock.technical.relative_volume_20d, 2, 'x')],
                ['Anchored VWAP', formatMoney(stock.technical.anchored_vwap_52w_low, currency, usdMyr)],
              ].map(([k, v]) => (
                <div key={k} className="panel-subtle p-2.5">
                  <div className="font-sans text-[10.5px] text-[var(--ink-secondary)]">{k}</div>
                  <div className="mt-0.5 font-semibold truncate" title={v}>{v}</div>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[var(--ink-secondary)]">{stock.technical.non_repainting_note}</p>
          </div>

          <div className="panel p-4 space-y-3">
            <h2 className="text-[14px] font-semibold">Rule-Based Technical Setups</h2>
            <div className="divide-y divide-[var(--border)]">
              {stock.technical.strategies.map((st) => (
                <div key={st.id} className="py-2.5 flex items-center justify-between gap-2 text-[12.5px]">
                  <div>
                    <div className="font-medium">
                      {st.name}{' '}
                      {st.experimental && (
                        <span className="ml-1 text-[10px] font-mono text-[var(--warn)]">[Experimental]</span>
                      )}
                    </div>
                    <div className="text-[11.5px] text-[var(--ink-secondary)]">{st.summary}</div>
                  </div>
                  <span className={`font-mono text-[11px] px-2 py-0.5 rounded ${
                    st.status === 'ACTIVE'
                      ? 'bg-[var(--pos-soft)] text-[var(--pos)]'
                      : st.status === 'INCOMPLETE'
                        ? 'bg-[var(--warn-soft)] text-[var(--warn)]'
                        : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)]'
                  }`}>
                    {st.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: SHARIAH & RISKS */}
      {tab === 'shariah' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="panel p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold">Shariah Compliance Screen</h2>
              <ShariahBadge status={stock.shariah.status} />
            </div>
            <div className="text-[12px] space-y-1 text-[var(--ink-secondary)]">
              <div><strong>Methodology:</strong> {stock.shariah.primary_methodology} ({stock.shariah.methodology_version})</div>
              <div><strong>Verification Basis:</strong> {stock.shariah.verification_basis}</div>
              <div><strong>Business Activity ({stock.shariah.business_activity_status}):</strong> {stock.shariah.business_activity_notes}</div>
              <div><strong>Purification Note:</strong> {stock.shariah.purification_note}</div>
            </div>
            <div className="divide-y divide-[var(--border)] border-t border-[var(--border)] pt-2 text-[12px]">
              {stock.shariah.financial_checks.map((fc) => (
                <div key={fc.metric} className="py-2 flex items-center justify-between">
                  <div>
                    <div className="font-medium">{fc.metric}</div>
                    <div className="text-[11px] text-[var(--ink-secondary)]">{fc.formula} (&lt; {fc.threshold_pct}%)</div>
                  </div>
                  <span className={`font-mono font-semibold ${fc.passed === true ? 'text-[var(--pos)]' : fc.passed === false ? 'text-[var(--neg)]' : 'text-[var(--ink-secondary)]'}`}>
                    {fc.ratio_pct !== null ? `${fc.ratio_pct.toFixed(2)}%` : 'N/A'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="panel p-4 space-y-3">
            <h2 className="text-[14px] font-semibold">Risk Penalties & Geopolitical Exposure</h2>
            {stock.risk.penalties.length === 0 ? (
              <p className="text-[12.5px] text-[var(--pos)]">No active ordinary risk penalties (-0 pts).</p>
            ) : (
              stock.risk.penalties.map((p) => (
                <div key={p.category} className="panel-subtle p-3 space-y-1 text-[12px]">
                  <div className="flex justify-between font-semibold">
                    <span>{p.category} ({p.severity})</span>
                    <span className="font-mono text-[var(--neg)]">-{p.deducted_points} pts</span>
                  </div>
                  <p>{p.trigger}</p>
                  <p className="text-[11px] text-[var(--ink-secondary)]">Evidence: {p.evidence} · Review: {p.review_conditions}</p>
                </div>
              ))
            )}
            <div className="border-t border-[var(--border)] pt-2.5 space-y-1">
              <div className="text-[12px] font-semibold">Geopolitical & Macro Exposure</div>
              <ul className="list-disc pl-4 text-[12px] text-[var(--ink-secondary)] space-y-1">
                {stock.risk.geopolitical_exposure.map((g) => <li key={g}>{g}</li>)}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB: SOURCES */}
      {tab === 'sources' && (
        <div className="panel p-5 space-y-3">
          <h2 className="text-[14px] font-semibold">Traceable Source References & Data Provenance</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[12px]">
            <div className="panel-subtle p-3">
              <div className="font-semibold">Audited Financial Statements</div>
              <div className="text-[var(--ink-secondary)] mt-1">{stock.provenance.fundamentals_source}</div>
              <div className="font-mono text-[11px] text-[var(--accent)] mt-1">{stock.provenance.fundamentals_data_class}</div>
            </div>
            <div className="panel-subtle p-3">
              <div className="font-semibold">Market Prices & OHLCV (Public Snapshot)</div>
              <div className="text-[var(--ink-secondary)] mt-1">{stock.provenance.market_price_source}</div>
              <div className="font-mono text-[11px] text-[var(--warn)] mt-1">{stock.provenance.market_price_data_class}</div>
            </div>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {stock.report.source_references.map((r) => (
              <div key={r.url + r.title} className="py-2.5 flex items-center justify-between gap-2 text-[12.5px]">
                <div>
                  <div className="font-medium">{r.title}</div>
                  <div className="font-mono text-[11px] text-[var(--ink-secondary)]">
                    {r.data_class} · Observed {r.observed_date}
                  </div>
                </div>
                <a
                  href={r.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[12px] text-[var(--accent)] hover:underline shrink-0"
                >
                  Open Source <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Inspect Formula & Calculation Modal */}
      {inspectTrace && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md panel p-5 shadow-xl space-y-3" role="dialog" aria-modal="true">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
              <h3 className="text-[14px] font-semibold">{inspectTrace.metric}</h3>
              <button
                type="button"
                onClick={() => setInspectTrace(null)}
                className="text-[12px] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              >
                Close
              </button>
            </div>
            <div className="space-y-2 text-[12.5px]">
              <div>
                <div className="text-[11px] text-[var(--ink-secondary)]">Formula</div>
                <div className="font-mono bg-[var(--surface-subtle)] p-2 rounded mt-0.5 text-[12px]">
                  {inspectTrace.formula}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 font-mono text-[12px]">
                <div className="panel-subtle p-2">
                  <div className="font-sans text-[10px] text-[var(--ink-secondary)]">Observed</div>
                  <div className="font-semibold">{inspectTrace.formatted_value}</div>
                </div>
                <div className="panel-subtle p-2">
                  <div className="font-sans text-[10px] text-[var(--ink-secondary)]">Score</div>
                  <div className="font-semibold">{inspectTrace.raw_score?.toFixed(1) ?? 'Excluded'}</div>
                </div>
                <div className="panel-subtle p-2">
                  <div className="font-sans text-[10px] text-[var(--ink-secondary)]">Weight</div>
                  <div className="font-semibold">{inspectTrace.weight_effective.toFixed(1)}%</div>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--ink-secondary)]">Calculation Detail</div>
                <p className="mt-0.5">{inspectTrace.calculation_detail}</p>
              </div>
              <div>
                <div className="text-[11px] text-[var(--ink-secondary)]">Source Attribution</div>
                <p className="mt-0.5 break-all font-mono text-[11px] text-[var(--accent)]">
                  {inspectTrace.source}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
