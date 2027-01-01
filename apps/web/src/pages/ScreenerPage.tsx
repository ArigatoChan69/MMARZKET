import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
  SortingState,
  VisibilityState,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ArrowUpDown,
  Bookmark,
  Columns3,
  Download,
  GitCompare,
  RotateCcw,
  X,
} from 'lucide-react';
import { useApp } from '../stores/appStore';
import { PublicStockRecord } from '../types/snapshot';
import { formatCompactMoney, formatDateShort, formatMoney, formatPct } from '../lib/format';
import { GradeChip, RiskChip, ShariahBadge } from '../components/StatusBadges';

const PRESETS = [
  { id: 'NONE', label: 'All Universe' },
  { id: 'SHARIAH_VERIFIED', label: 'Shariah Verified' },
  { id: 'QUALITY_COMPOUNDERS', label: 'Quality Compounders' },
  { id: 'DEEP_VALUE', label: 'Deep Value' },
  { id: 'GARP', label: 'Growth at Reasonable Price' },
  { id: 'EARNINGS_ACCEL', label: 'Earnings Acceleration' },
  { id: 'SWING_CANDIDATES', label: 'Swing Candidates' },
  { id: 'CASH_FLOW_LEADERS', label: 'Cash Flow Leaders' },
  { id: 'LOW_DEBT', label: 'Low Debt' },
  { id: 'WAITING_VALUATION', label: 'Waiting for Better Valuation' },
  { id: 'HIGH_RISK_RADAR', label: 'High Risk Radar' },
];

const colHelper = createColumnHelper<PublicStockRecord>();

export const ScreenerPage: React.FC = () => {
  const {
    snapshot,
    currency,
    usdMyr,
    profile,
    personalWatchlist,
    toggleWatchlistSymbol,
    screenerFilters,
    setScreenerFilters,
    resetScreenerFilters,
  } = useApp();

  const [sorting, setSorting] = useState<SortingState>([
    { id: profile === 'long_term' ? 'long_term_score' : 'swing_score', desc: true },
  ]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({
    quality: true,
    growth: true,
    health: false,
    cash_flow: false,
    earnings: false,
    valuation_score: false,
    potential_upside: false,
    eps_growth: false,
    fcf_yield: true,
    piotroski: true,
    rs_rating: true,
    trend: true,
    confidence: false,
    updated: false,
  });
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const [compareSymbols, setCompareSymbols] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const watchSet = useMemo(() => new Set(personalWatchlist.map((w) => w.symbol)), [personalWatchlist]);

  const sectors = useMemo(() => {
    if (!snapshot) return [];
    return Array.from(new Set(snapshot.stocks.map((s) => s.sector))).sort();
  }, [snapshot]);

  const filteredData = useMemo(() => {
    if (!snapshot) return [];
    const f = screenerFilters;
    const q = f.search.trim().toLowerCase();

    return snapshot.stocks.filter((s) => {
      if (q && !s.symbol.toLowerCase().includes(q) && !s.name.toLowerCase().includes(q) && !s.sector.toLowerCase().includes(q)) {
        return false;
      }
      if (f.sector !== 'ALL' && s.sector !== f.sector) return false;
      if (f.shariah !== 'ALL' && s.shariah.status !== f.shariah) return false;
      if (f.onlyPrimaryEligible && (!s.shariah.eligible_for_primary_lists || s.risk.excluded_from_primary_rankings)) {
        return false;
      }
      const activeScore = profile === 'long_term' ? s.scores.long_term_score : s.scores.swing_score;
      if (activeScore < f.minScore) return false;
      if (f.minMos !== null && (s.valuation.margin_of_safety_pct ?? -999) < f.minMos) return false;
      if (f.minRoic !== null && (s.scores.key_metrics.roic_3y_median_pct ?? -999) < f.minRoic) return false;

      // Quick Presets
      switch (f.preset) {
        case 'SHARIAH_VERIFIED':
          return s.shariah.status === 'COMPLIANT';
        case 'QUALITY_COMPOUNDERS':
          return s.shariah.eligible_for_primary_lists && s.scores.quality.score >= 78 && (s.scores.key_metrics.roic_3y_median_pct ?? 0) >= 15;
        case 'DEEP_VALUE':
          return s.shariah.eligible_for_primary_lists && (s.valuation.margin_of_safety_pct ?? -999) >= 20;
        case 'GARP':
          return s.shariah.eligible_for_primary_lists && s.scores.growth.score >= 65 && (s.valuation.multiples.peg_ratio ?? 99) <= 2.5;
        case 'EARNINGS_ACCEL':
          return s.shariah.eligible_for_primary_lists && s.scores.earnings_momentum.score >= 75;
        case 'SWING_CANDIDATES':
          return s.shariah.eligible_for_primary_lists && s.scores.swing_score >= 72 && s.technical.relative_strength_rating >= 60;
        case 'CASH_FLOW_LEADERS':
          return s.shariah.eligible_for_primary_lists && s.scores.cash_flow.score >= 78;
        case 'LOW_DEBT':
          return (s.scores.key_metrics.net_debt_to_ebitda ?? 99) <= 1.0;
        case 'WAITING_VALUATION':
          return s.shariah.eligible_for_primary_lists && s.scores.quality.score >= 75 && (s.valuation.margin_of_safety_pct ?? 100) < 10;
        case 'HIGH_RISK_RADAR':
          return s.risk.total_penalty >= 5 || s.risk.excluded_from_primary_rankings;
        default:
          return true;
      }
    });
  }, [snapshot, screenerFilters, profile]);

  const toggleCompare = (sym: string) => {
    setCompareSymbols((prev) =>
      prev.includes(sym) ? prev.filter((x) => x !== sym) : prev.length < 4 ? [...prev, sym] : prev
    );
  };

  const columns = useMemo(
    () => [
      colHelper.accessor('symbol', {
        id: 'symbol',
        header: 'Symbol',
        size: 130,
        cell: (info) => {
          const s = info.row.original;
          const saved = watchSet.has(s.symbol);
          const compared = compareSymbols.includes(s.symbol);
          return (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => toggleWatchlistSymbol(s.symbol)}
                className={`p-0.5 rounded ${saved ? 'text-[var(--accent)]' : 'text-[var(--border-strong)] hover:text-[var(--ink-secondary)]'}`}
                title={saved ? 'Remove from browser watchlist' : 'Save to browser watchlist'}
                aria-label={`Bookmark ${s.symbol}`}
              >
                <Bookmark className="h-3.5 w-3.5" fill={saved ? 'currentColor' : 'none'} />
              </button>
              <input
                type="checkbox"
                checked={compared}
                onChange={() => toggleCompare(s.symbol)}
                aria-label={`Compare ${s.symbol}`}
                className="h-3 w-3 accent-[var(--accent)] cursor-pointer"
                title="Select to compare (up to 4)"
              />
              <Link
                to={`/stock/${s.symbol}`}
                className="font-mono font-semibold text-[var(--ink)] hover:text-[var(--accent)]"
              >
                {s.symbol}
              </Link>
            </div>
          );
        },
      }),
      colHelper.accessor('name', {
        id: 'name',
        header: 'Company',
        size: 175,
        cell: (info) => (
          <span className="block truncate text-[var(--ink-secondary)]" title={info.getValue()}>
            {info.getValue()}
          </span>
        ),
      }),
      colHelper.accessor('sector', {
        id: 'sector',
        header: 'Sector',
        size: 145,
        cell: (info) => <span className="block truncate text-[11.5px]" title={info.getValue()}>{info.getValue()}</span>,
      }),
      colHelper.accessor((r) => r.quote.price, {
        id: 'price',
        header: 'Price*',
        size: 86,
        cell: (info) => <span className="font-mono tabular-nums">{formatMoney(info.getValue(), currency, usdMyr)}</span>,
      }),
      colHelper.accessor((r) => r.quote.change_pct, {
        id: 'change_pct',
        header: '1D Chg',
        size: 76,
        cell: (info) => {
          const v = info.getValue();
          return (
            <span className={`font-mono tabular-nums ${v >= 0 ? 'text-[var(--pos)]' : 'text-[var(--neg)]'}`}>
              {formatPct(v, true, 2)}
            </span>
          );
        },
      }),
      colHelper.accessor((r) => r.quote.market_cap, {
        id: 'market_cap',
        header: 'Mkt Cap',
        size: 92,
        cell: (info) => <span className="font-mono tabular-nums">{formatCompactMoney(info.getValue(), currency, usdMyr)}</span>,
      }),
      colHelper.accessor((r) => r.shariah.status, {
        id: 'shariah',
        header: 'Shariah',
        size: 88,
        cell: (info) => <ShariahBadge status={info.getValue()} compact />,
      }),
      colHelper.accessor((r) => r.scores.long_term_score, {
        id: 'long_term_score',
        header: 'LT Score',
        size: 92,
        cell: (info) => (
          <GradeChip grade={info.row.original.scores.long_term_grade} score={info.getValue()} />
        ),
      }),
      colHelper.accessor((r) => r.scores.swing_score, {
        id: 'swing_score',
        header: 'Swing',
        size: 92,
        cell: (info) => (
          <GradeChip grade={info.row.original.scores.swing_grade} score={info.getValue()} />
        ),
      }),
      colHelper.accessor((r) => r.scores.quality.score, {
        id: 'quality',
        header: 'Quality',
        size: 72,
        cell: (info) => <span className="font-mono tabular-nums">{info.getValue().toFixed(1)}</span>,
      }),
      colHelper.accessor((r) => r.scores.growth.score, {
        id: 'growth',
        header: 'Growth',
        size: 72,
        cell: (info) => <span className="font-mono tabular-nums">{info.getValue().toFixed(1)}</span>,
      }),
      colHelper.accessor((r) => r.scores.financial_health.score, {
        id: 'health',
        header: 'Health',
        size: 72,
        cell: (info) => <span className="font-mono tabular-nums">{info.getValue().toFixed(1)}</span>,
      }),
      colHelper.accessor((r) => r.scores.cash_flow.score, {
        id: 'cash_flow',
        header: 'Cash Flow',
        size: 82,
        cell: (info) => <span className="font-mono tabular-nums">{info.getValue().toFixed(1)}</span>,
      }),
      colHelper.accessor((r) => r.scores.earnings_momentum.score, {
        id: 'earnings',
        header: 'Earnings',
        size: 78,
        cell: (info) => <span className="font-mono tabular-nums">{info.getValue().toFixed(1)}</span>,
      }),
      colHelper.accessor((r) => r.valuation.valuation_score, {
        id: 'valuation_score',
        header: 'Val Score',
        size: 80,
        cell: (info) => <span className="font-mono tabular-nums">{info.getValue().toFixed(1)}</span>,
      }),
      colHelper.accessor((r) => r.valuation.fair_value_base ?? -1, {
        id: 'fair_value',
        header: 'Base FV',
        size: 88,
        cell: (info) => (
          <span className="font-mono tabular-nums">
            {formatMoney(info.row.original.valuation.fair_value_base, currency, usdMyr)}
          </span>
        ),
      }),
      colHelper.accessor((r) => r.valuation.margin_of_safety_pct ?? -999, {
        id: 'mos',
        header: 'MOS',
        size: 76,
        cell: (info) => {
          const v = info.row.original.valuation.margin_of_safety_pct;
          return (
            <span className={`font-mono tabular-nums ${(v ?? 0) >= 15 ? 'text-[var(--pos)] font-medium' : (v ?? 0) < 0 ? 'text-[var(--neg)]' : ''}`}>
              {formatPct(v, true)}
            </span>
          );
        },
      }),
      colHelper.accessor((r) => r.valuation.potential_upside_pct ?? -999, {
        id: 'potential_upside',
        header: 'Upside',
        size: 76,
        cell: (info) => <span className="font-mono tabular-nums">{formatPct(info.row.original.valuation.potential_upside_pct, true)}</span>,
      }),
      colHelper.accessor((r) => r.scores.key_metrics.roic_3y_median_pct ?? -999, {
        id: 'roic',
        header: '3Y ROIC',
        size: 78,
        cell: (info) => <span className="font-mono tabular-nums">{formatPct(info.row.original.scores.key_metrics.roic_3y_median_pct)}</span>,
      }),
      colHelper.accessor((r) => r.scores.key_metrics.revenue_growth_yoy_pct ?? -999, {
        id: 'rev_growth',
        header: 'Rev YoY',
        size: 78,
        cell: (info) => <span className="font-mono tabular-nums">{formatPct(info.row.original.scores.key_metrics.revenue_growth_yoy_pct, true)}</span>,
      }),
      colHelper.accessor((r) => r.scores.key_metrics.eps_growth_yoy_pct ?? -999, {
        id: 'eps_growth',
        header: 'EPS YoY',
        size: 78,
        cell: (info) => <span className="font-mono tabular-nums">{formatPct(info.row.original.scores.key_metrics.eps_growth_yoy_pct, true)}</span>,
      }),
      colHelper.accessor((r) => r.scores.key_metrics.fcf_yield_pct ?? -999, {
        id: 'fcf_yield',
        header: 'FCF Yield',
        size: 80,
        cell: (info) => <span className="font-mono tabular-nums">{formatPct(info.row.original.scores.key_metrics.fcf_yield_pct)}</span>,
      }),
      colHelper.accessor((r) => r.scores.piotroski.score, {
        id: 'piotroski',
        header: 'F-Score',
        size: 68,
        cell: (info) => (
          <span className="font-mono tabular-nums">
            {info.getValue()}/{info.row.original.scores.piotroski.max_available}
          </span>
        ),
      }),
      colHelper.accessor((r) => r.technical.relative_strength_rating, {
        id: 'rs_rating',
        header: 'RS',
        size: 56,
        cell: (info) => <span className="font-mono tabular-nums">{info.getValue().toFixed(0)}</span>,
      }),
      colHelper.accessor((r) => r.technical.trend, {
        id: 'trend',
        header: 'Trend',
        size: 138,
        cell: (info) => <span className="block truncate text-[11.5px]">{info.getValue()}</span>,
      }),
      colHelper.accessor((r) => r.risk.risk_level, {
        id: 'risk',
        header: 'Risk',
        size: 105,
        cell: (info) => <RiskChip level={info.getValue()} penalty={info.row.original.risk.total_penalty} />,
      }),
      colHelper.accessor((r) => r.data_confidence.score, {
        id: 'confidence',
        header: 'Conf',
        size: 64,
        cell: (info) => <span className="font-mono tabular-nums">{info.getValue().toFixed(0)}%</span>,
      }),
      colHelper.accessor((r) => r.provenance.latest_filing_date ?? '', {
        id: 'updated',
        header: '10-K Filed',
        size: 92,
        cell: (info) => <span className="font-mono text-[11px]">{formatDateShort(info.getValue())}</span>,
      }),
    ],
    [currency, usdMyr, watchSet, compareSymbols, toggleWatchlistSymbol]
  );

  const table = useReactTable({
    data: filteredData,
    columns,
    state: { sorting, columnVisibility },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    enableMultiSort: true,
  });

  const rows = table.getRowModel().rows;
  const parentRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 40,
    overscan: 8,
  });

  const exportCsv = () => {
    const header = [
      'Symbol', 'Company', 'Sector', 'Shariah', 'LT_Score', 'Swing_Score',
      'Quality', 'Growth', 'ROIC_3Y_Pct', 'Rev_YoY_Pct', 'Piotroski', 'Base_FV_USD', 'MOS_Pct', 'Risk_Level',
    ];
    const lines = filteredData.map((s) =>
      [
        s.symbol,
        `"${s.name.replace(/"/g, '""')}"`,
        `"${s.sector}"`,
        s.shariah.status,
        s.scores.long_term_score,
        s.scores.swing_score,
        s.scores.quality.score,
        s.scores.growth.score,
        s.scores.key_metrics.roic_3y_median_pct ?? '',
        s.scores.key_metrics.revenue_growth_yoy_pct ?? '',
        s.scores.piotroski.score,
        s.valuation.fair_value_base ?? '',
        s.valuation.margin_of_safety_pct ?? '',
        s.risk.risk_level,
      ].join(',')
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mmarzket-screener-${snapshot?.market_overview.as_of_date ?? 'export'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const comparedStocks = useMemo(
    () => (snapshot ? snapshot.stocks.filter((s) => compareSymbols.includes(s.symbol)) : []),
    [snapshot, compareSymbols]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em]">Stock Screener</h1>
          <p className="text-[12.5px] text-[var(--ink-secondary)]">
            Showing <span className="font-mono font-semibold text-[var(--ink)]">{filteredData.length}</span> of{' '}
            <span className="font-mono">{snapshot?.stocks.length ?? 0}</span> covered US equities · Hold Shift + Click headers for multi-column sorting.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          {compareSymbols.length >= 2 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-1.5 rounded bg-[var(--accent)] px-2.5 py-1.5 font-medium text-white"
            >
              <GitCompare className="h-3.5 w-3.5" /> Compare ({compareSymbols.length})
            </button>
          )}
          <div className="relative">
            <button
              type="button"
              onClick={() => setColMenuOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 font-medium hover:bg-[var(--surface-subtle)]"
            >
              <Columns3 className="h-3.5 w-3.5" /> Columns
            </button>
            {colMenuOpen && (
              <div className="absolute right-0 mt-1 z-30 w-52 max-h-72 overflow-y-auto panel p-2 shadow-lg space-y-1 text-[12px]">
                {table.getAllLeafColumns().map((col) => (
                  <label key={col.id} className="flex items-center gap-2 px-1.5 py-1 hover:bg-[var(--surface-subtle)] rounded cursor-pointer">
                    <input
                      type="checkbox"
                      checked={col.getIsVisible()}
                      disabled={col.id === 'symbol'}
                      onChange={col.getToggleVisibilityHandler()}
                      className="accent-[var(--accent)]"
                    />
                    <span>{typeof col.columnDef.header === 'string' ? col.columnDef.header : col.id}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 font-medium hover:bg-[var(--surface-subtle)]"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={resetScreenerFilters}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--border)] px-2.5 py-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink)]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* Quick Presets */}
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => {
          const active = screenerFilters.preset === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setScreenerFilters((prev) => ({ ...prev, preset: p.id }))}
              className={`rounded px-2.5 py-1 text-[11.5px] font-medium border transition-colors ${
                active
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="panel p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-[12px]">
        <input
          type="text"
          value={screenerFilters.search}
          onChange={(e) => setScreenerFilters((p) => ({ ...p, search: e.target.value }))}
          placeholder="Filter ticker or company..."
          className="rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 focus:outline-none focus:border-[var(--accent)]"
        />
        <select
          value={screenerFilters.sector}
          onChange={(e) => setScreenerFilters((p) => ({ ...p, sector: e.target.value }))}
          aria-label="Filter by sector"
          className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5"
        >
          <option value="ALL">All Sectors</option>
          {sectors.map((sec) => (
            <option key={sec} value={sec}>
              {sec}
            </option>
          ))}
        </select>
        <select
          value={screenerFilters.shariah}
          onChange={(e) => setScreenerFilters((p) => ({ ...p, shariah: e.target.value }))}
          aria-label="Filter by Shariah status"
          className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5"
        >
          <option value="ALL">All Shariah Statuses</option>
          <option value="COMPLIANT">Compliant Only</option>
          <option value="UNDER_REVIEW">Under Review</option>
          <option value="NON_COMPLIANT">Non-Compliant</option>
          <option value="UNKNOWN">Unknown</option>
        </select>
        <label className="flex items-center gap-2 rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5">
          <span className="text-[var(--ink-secondary)] whitespace-nowrap">Min Score</span>
          <input
            type="number"
            min={0}
            max={100}
            value={screenerFilters.minScore}
            onChange={(e) => setScreenerFilters((p) => ({ ...p, minScore: Number(e.target.value) || 0 }))}
            className="w-full bg-transparent font-mono text-right focus:outline-none"
          />
        </label>
        <label className="flex items-center gap-2 rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5">
          <span className="text-[var(--ink-secondary)] whitespace-nowrap">Min MOS %</span>
          <input
            type="number"
            placeholder="Any"
            value={screenerFilters.minMos ?? ''}
            onChange={(e) =>
              setScreenerFilters((p) => ({
                ...p,
                minMos: e.target.value === '' ? null : Number(e.target.value),
              }))
            }
            className="w-full bg-transparent font-mono text-right focus:outline-none"
          />
        </label>
        <label className="flex items-center gap-2 px-2 py-1.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={screenerFilters.onlyPrimaryEligible}
            onChange={(e) =>
              setScreenerFilters((p) => ({ ...p, onlyPrimaryEligible: e.target.checked }))
            }
            className="accent-[var(--accent)]"
          />
          <span>Shariah-Gated Eligible Only</span>
        </label>
      </div>

      {/* Mobile Compact Cards (prioritizing Ticker, Score, Valuation, Risk) */}
      <div className="grid grid-cols-1 gap-2.5 md:hidden">
        {filteredData.map((s) => (
          <Link
            key={s.symbol}
            to={`/stock/${s.symbol}`}
            className="panel p-3.5 block hover:border-[var(--accent)]"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[14px] font-semibold">{s.symbol}</span>
                <ShariahBadge status={s.shariah.status} compact />
              </div>
              <GradeChip
                grade={profile === 'long_term' ? s.scores.long_term_grade : s.scores.swing_grade}
                score={profile === 'long_term' ? s.scores.long_term_score : s.scores.swing_score}
              />
            </div>
            <div className="mt-1 text-[12px] text-[var(--ink-secondary)] truncate">{s.name} · {s.sector}</div>
            <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border)] pt-2 text-[12px]">
              <div>
                <span className="text-[var(--ink-secondary)]">Price* </span>
                <span className="font-mono font-medium">{formatMoney(s.quote.price, currency, usdMyr)}</span>
              </div>
              <div>
                <span className="text-[var(--ink-secondary)]">MOS </span>
                <span className="font-mono font-medium">{formatPct(s.valuation.margin_of_safety_pct, true)}</span>
              </div>
              <RiskChip level={s.risk.risk_level} penalty={s.risk.total_penalty} />
            </div>
          </Link>
        ))}
      </div>

      {/* Desktop Virtualized Financial Table with Pixel-Aligned Sticky Header & Sticky Ticker Column */}
      <div className="hidden md:block panel overflow-hidden">
        <div ref={parentRef} className="overflow-auto max-h-[620px]">
          <div style={{ width: `${table.getTotalSize()}px`, minWidth: '100%' }} className="text-[12px]">
            <div className="sticky top-0 z-20 bg-[var(--surface-subtle)] border-b border-[var(--border)]">
              {table.getHeaderGroups().map((hg) => (
                <div key={hg.id} className="flex">
                  {hg.headers.map((header, idx) => (
                    <div
                      key={header.id}
                      onClick={header.column.getToggleSortingHandler()}
                      style={{ width: header.getSize(), minWidth: header.getSize(), flexShrink: 0 }}
                      className={`py-2.5 px-2.5 text-left text-[11px] font-medium text-[var(--ink-secondary)] select-none cursor-pointer whitespace-nowrap hover:text-[var(--ink)] flex items-center gap-1 ${
                        idx === 0 ? 'sticky left-0 z-30 bg-[var(--surface-subtle)] border-r border-[var(--border)]' : ''
                      }`}
                    >
                      <span className="truncate">{flexRender(header.column.columnDef.header, header.getContext())}</span>
                      <ArrowUpDown className="h-3 w-3 opacity-50 shrink-0" />
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <div style={{ height: `${virtualizer.getTotalSize()}px`, position: 'relative' }}>
              {virtualizer.getVirtualItems().map((vi) => {
                const row = rows[vi.index]!;
                return (
                  <div
                    key={row.id}
                    className="flex items-center border-b border-[var(--border)] hover:bg-[var(--surface-subtle)]/70"
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: `${vi.size}px`,
                      transform: `translateY(${vi.start}px)`,
                    }}
                  >
                    {row.getVisibleCells().map((cell, idx) => (
                      <div
                        key={cell.id}
                        style={{ width: cell.column.getSize(), minWidth: cell.column.getSize(), flexShrink: 0 }}
                        className={`py-2 px-2.5 overflow-hidden ${
                          idx === 0 ? 'sticky left-0 z-10 bg-[var(--surface)] border-r border-[var(--border)] h-full flex items-center' : ''
                        }`}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
            {rows.length === 0 && (
              <div className="py-12 text-center text-[13px] text-[var(--ink-secondary)]">
                No stocks match the active filter combination.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Side-by-Side Comparison Modal */}
      {compareOpen && comparedStocks.length >= 2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-4xl panel p-5 shadow-xl max-h-[85vh] overflow-auto space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="text-[15px] font-semibold">Side-by-Side Equity Comparison</h2>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                className="rounded p-1 hover:bg-[var(--surface-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  <th className="py-2 text-left text-[var(--ink-secondary)]">Metric</th>
                  {comparedStocks.map((s) => (
                    <th key={s.symbol} className="py-2 px-3 text-right font-mono font-semibold">
                      <Link to={`/stock/${s.symbol}`} onClick={() => setCompareOpen(false)} className="hover:text-[var(--accent)]">
                        {s.symbol}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] font-mono tabular-nums">
                {[
                  ['Shariah Status', (s: PublicStockRecord) => s.shariah.status],
                  ['Long-Term Score', (s: PublicStockRecord) => `${s.scores.long_term_score.toFixed(2)} (${s.scores.long_term_grade})`],
                  ['Swing Score', (s: PublicStockRecord) => `${s.scores.swing_score.toFixed(2)} (${s.scores.swing_grade})`],
                  ['Business Quality', (s: PublicStockRecord) => s.scores.quality.score.toFixed(1)],
                  ['3Y Median ROIC', (s: PublicStockRecord) => formatPct(s.scores.key_metrics.roic_3y_median_pct)],
                  ['Revenue Growth YoY', (s: PublicStockRecord) => formatPct(s.scores.key_metrics.revenue_growth_yoy_pct, true)],
                  ['Piotroski F-Score', (s: PublicStockRecord) => `${s.scores.piotroski.score}/${s.scores.piotroski.max_available}`],
                  ['FCF Margin', (s: PublicStockRecord) => formatPct(s.scores.key_metrics.fcf_margin_pct)],
                  ['Base Fair Value', (s: PublicStockRecord) => formatMoney(s.valuation.fair_value_base, currency, usdMyr)],
                  ['Margin of Safety', (s: PublicStockRecord) => formatPct(s.valuation.margin_of_safety_pct, true)],
                  ['Risk Level', (s: PublicStockRecord) => `${s.risk.risk_level} (-${s.risk.total_penalty})`],
                ].map(([label, fn]) => (
                  <tr key={label as string}>
                    <td className="py-2 font-sans text-[var(--ink-secondary)]">{label as string}</td>
                    {comparedStocks.map((s) => (
                      <td key={s.symbol} className="py-2 px-3 text-right">
                        {(fn as (x: PublicStockRecord) => string)(s)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
