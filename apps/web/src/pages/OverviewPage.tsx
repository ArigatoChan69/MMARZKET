import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, AlertTriangle, Calendar, ShieldCheck, TrendingUp } from 'lucide-react';
import { useApp } from '../stores/appStore';
import { formatMoney, formatPct, formatDateShort } from '../lib/format';
import { GradeChip, RiskChip, ShariahBadge } from '../components/StatusBadges';
import { EChartBox } from '../charts/EChartBox';

export const OverviewPage: React.FC = () => {
  const { snapshot, loading, error, profile, currency, usdMyr, theme } = useApp();

  const derived = useMemo(() => {
    if (!snapshot) return null;
    const eligible = snapshot.stocks.filter(
      (s) => s.shariah.eligible_for_primary_lists && !s.risk.excluded_from_primary_rankings
    );
    const topQuality = [...eligible]
      .sort((a, b) => b.scores.quality.score - a.scores.quality.score)
      .slice(0, 6);
    const topDiscounts = [...eligible]
      .filter((s) => s.valuation.margin_of_safety_pct !== null)
      .sort((a, b) => (b.valuation.margin_of_safety_pct ?? -999) - (a.valuation.margin_of_safety_pct ?? -999))
      .slice(0, 6);
    const topMomentum = [...eligible]
      .sort((a, b) => b.scores.earnings_momentum.score - a.scores.earnings_momentum.score)
      .slice(0, 5);
    const upcomingEarnings = [...snapshot.stocks]
      .filter((s) => s.estimates.days_to_earnings !== null && s.estimates.days_to_earnings <= 21)
      .sort((a, b) => (a.estimates.days_to_earnings ?? 99) - (b.estimates.days_to_earnings ?? 99))
      .slice(0, 6);
    const riskAlerts = snapshot.stocks
      .filter((s) => s.risk.total_penalty > 0 || s.risk.excluded_from_primary_rankings)
      .sort((a, b) => b.risk.total_penalty - a.risk.total_penalty)
      .slice(0, 6);

    return { eligible, topQuality, topDiscounts, topMomentum, upcomingEarnings, riskAlerts };
  }, [snapshot]);

  const sectorChartOption = useMemo(() => {
    if (!snapshot) return {};
    const sectors = snapshot.sector_summaries.filter((s) => !s.sector.includes('Non-Shariah'));
    const isDark = theme === 'dark';
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: 120, right: 20, top: 10, bottom: 24 },
      xAxis: {
        type: 'value',
        max: 100,
        axisLabel: { color: isDark ? '#97A59E' : '#66716B', fontSize: 11 },
        splitLine: { lineStyle: { color: isDark ? '#222B27' : '#ECEFEA' } },
      },
      yAxis: {
        type: 'category',
        data: sectors.map((s) => s.sector),
        axisLabel: { color: isDark ? '#EDF2EF' : '#141816', fontSize: 11 },
        axisLine: { lineStyle: { color: isDark ? '#28312D' : '#E2E6E3' } },
      },
      series: [
        {
          name: profile === 'long_term' ? 'Avg Long-Term Score' : 'Avg Swing Score',
          type: 'bar',
          barWidth: 12,
          data: sectors.map((s) =>
            profile === 'long_term' ? s.avg_long_term_score : s.avg_swing_score
          ),
          itemStyle: {
            color: isDark ? '#52C89A' : '#126B50',
            borderRadius: [0, 3, 3, 0],
          },
        },
      ],
    };
  }, [snapshot, profile, theme]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 panel animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-72 panel animate-pulse" />
          <div className="h-72 panel animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !snapshot || !derived) {
    return (
      <div className="panel p-6 text-center space-y-2">
        <p className="text-[14px] font-medium text-[var(--neg)]">Unable to load public research snapshot</p>
        <p className="text-[12px] text-[var(--ink-secondary)]">{error}</p>
      </div>
    );
  }

  const mo = snapshot.market_overview;

  return (
    <div className="space-y-6">
      {/* Editorial Header & Key Regime Telemetry Strip */}
      <section className="border-b border-[var(--border)] pb-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.02em] text-[var(--ink)]">
              US Equity Research Desk
            </h1>
            <p className="mt-1 text-[13px] text-[var(--ink-secondary)] max-w-2xl">
              Shariah-gated fundamental screening, audited SEC EDGAR 10-K financials, and disciplined valuation bands for{' '}
              <span className="text-[var(--ink)] font-medium">
                {profile === 'long_term' ? 'Long-Term Investing (1–5Y)' : 'Swing Research (2–12W)'}
              </span>
              .
            </p>
          </div>
          <div className="flex items-center gap-2 text-[12px]">
            <Link
              to="/screener"
              className="inline-flex items-center gap-1.5 rounded bg-[var(--accent)] px-3 py-1.5 font-medium text-[var(--bg)] hover:opacity-90"
            >
              Open Stock Screener <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/valuation"
              className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
            >
              Valuation Lab
            </Link>
          </div>
        </div>

        {/* Hairline Metric Strip (Swiss ledger — not generic card grid) */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 border border-[var(--border)] rounded bg-[var(--surface)] divide-y sm:divide-y-0 sm:divide-x divide-[var(--border)]">
          <div className="p-3.5">
            <div className="text-[11px] text-[var(--ink-secondary)]">Market Regime</div>
            <div className="mt-1 text-[13px] font-semibold text-[var(--ink)]">{mo.market_regime}</div>
            <div className="mt-0.5 font-mono text-[11px] text-[var(--ink-secondary)]">
              As of {mo.as_of_date}
            </div>
          </div>
          <div className="p-3.5">
            <div className="text-[11px] text-[var(--ink-secondary)]">Shariah Compliant</div>
            <div className="mt-1 font-mono text-[20px] font-semibold tabular-nums text-[var(--pos)]">
              {mo.shariah_compliant_count}
              <span className="text-[12px] font-normal text-[var(--ink-secondary)]"> / {mo.total_universe_count}</span>
            </div>
            <div className="text-[11px] text-[var(--ink-secondary)]">
              {mo.shariah_under_review_count} review · {mo.shariah_non_compliant_count} excluded
            </div>
          </div>
          <div className="p-3.5">
            <div className="text-[11px] text-[var(--ink-secondary)]">Long-Term Ideas</div>
            <div className="mt-1 font-mono text-[20px] font-semibold tabular-nums text-[var(--ink)]">
              {mo.fundamental_opportunity_count}
            </div>
            <div className="text-[11px] text-[var(--ink-secondary)]">Shariah + LT ≥ 75</div>
          </div>
          <div className="p-3.5">
            <div className="text-[11px] text-[var(--ink-secondary)]">Swing Candidates</div>
            <div className="mt-1 font-mono text-[20px] font-semibold tabular-nums text-[var(--ink)]">
              {mo.swing_opportunity_count}
            </div>
            <div className="text-[11px] text-[var(--ink-secondary)]">Shariah + Swing ≥ 75</div>
          </div>
          <div className="p-3.5">
            <div className="text-[11px] text-[var(--ink-secondary)]">Universe Breadth</div>
            <div className="mt-1 font-mono text-[15px] font-semibold tabular-nums text-[var(--ink)]">
              {mo.breadth_above_sma50_pct.toFixed(0)}% <span className="text-[11px] font-normal text-[var(--ink-secondary)]">&gt; SMA50</span>
            </div>
            <div className="font-mono text-[11px] text-[var(--ink-secondary)]">
              {mo.breadth_above_sma200_pct.toFixed(0)}% &gt; SMA200 (Demo)
            </div>
          </div>
          <div className="p-3.5">
            <div className="text-[11px] text-[var(--ink-secondary)]">Latest Snapshot</div>
            <div className="mt-1 font-mono text-[12px] font-semibold text-[var(--ink)] truncate">
              {snapshot.snapshot_id}
            </div>
            <div className="text-[11px] text-[var(--ink-secondary)]">
              SEC 10-K + Demo Prices
            </div>
          </div>
        </div>
      </section>

      {/* Main Two-Column Analytical Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Highest-Quality Shariah Businesses */}
        <section className="xl:col-span-7 panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-[14px] font-semibold">Highest-Quality Shariah Businesses</h2>
            </div>
            <Link to="/screener" className="text-[12px] text-[var(--accent)] hover:underline">
              Full Screener
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-left text-[11px] text-[var(--ink-secondary)]">
                  <th className="py-2 pl-4 pr-2 font-medium">Ticker</th>
                  <th className="py-2 px-2 font-medium">Sector</th>
                  <th className="py-2 px-2 text-right font-medium">Price*</th>
                  <th className="py-2 px-2 text-right font-medium">Quality</th>
                  <th className="py-2 px-2 text-right font-medium">3Y ROIC</th>
                  <th className="py-2 px-2 text-right font-medium">
                    {profile === 'long_term' ? 'LT Score' : 'Swing'}
                  </th>
                  <th className="py-2 pl-2 pr-4 text-right font-medium">MOS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {derived.topQuality.map((s) => (
                  <tr key={s.symbol} className="hover:bg-[var(--surface-subtle)]/70">
                    <td className="py-2.5 pl-4 pr-2">
                      <Link to={`/stock/${s.symbol}`} className="font-mono font-semibold text-[var(--ink)] hover:text-[var(--accent)]">
                        {s.symbol}
                      </Link>
                      <div className="text-[11px] text-[var(--ink-secondary)] truncate max-w-[160px]">{s.name}</div>
                    </td>
                    <td className="py-2.5 px-2 text-[12px] text-[var(--ink-secondary)]">{s.sector}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                      {formatMoney(s.quote.price, currency, usdMyr)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-medium tabular-nums">
                      {s.scores.quality.score.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                      {formatPct(s.scores.key_metrics.roic_3y_median_pct)}
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      <GradeChip
                        grade={profile === 'long_term' ? s.scores.long_term_grade : s.scores.swing_grade}
                        score={profile === 'long_term' ? s.scores.long_term_score : s.scores.swing_score}
                      />
                    </td>
                    <td className={`py-2.5 pl-2 pr-4 text-right font-mono tabular-nums ${
                      (s.valuation.margin_of_safety_pct ?? 0) >= 15
                        ? 'text-[var(--pos)] font-medium'
                        : (s.valuation.margin_of_safety_pct ?? 0) < 0
                          ? 'text-[var(--neg)]'
                          : 'text-[var(--ink)]'
                    }`}>
                      {formatPct(s.valuation.margin_of_safety_pct, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Sector Fundamental Strength Chart */}
        <section className="xl:col-span-5 panel p-4 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-[14px] font-semibold">Sector Score Distribution</h2>
              <p className="text-[11.5px] text-[var(--ink-secondary)]">
                Average {profile === 'long_term' ? 'Long-Term' : 'Swing'} composite across covered sectors
              </p>
            </div>
            <Link to="/sectors" className="text-[12px] text-[var(--accent)] hover:underline">
              Explore
            </Link>
          </div>
          <div className="flex-1 min-h-[260px]">
            <EChartBox option={sectorChartOption} height={275} ariaLabel="Sector score horizontal bar chart" />
          </div>
        </section>
      </div>

      {/* Largest Valuation Discounts + Earnings Momentum */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
            <div>
              <h2 className="text-[14px] font-semibold">Largest Valuation Discounts</h2>
              <p className="text-[11.5px] text-[var(--ink-secondary)]">
                Shariah-eligible stocks ranked by Base-Case FCFF DCF Margin of Safety
              </p>
            </div>
            <Link to="/valuation" className="text-[12px] text-[var(--accent)] hover:underline">
              Valuation Lab
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-left text-[11px] text-[var(--ink-secondary)]">
                  <th className="py-2 pl-4 pr-2 font-medium">Symbol</th>
                  <th className="py-2 px-2 text-right font-medium">Price*</th>
                  <th className="py-2 px-2 text-right font-medium">Base FV</th>
                  <th className="py-2 px-2 text-right font-medium">MOS</th>
                  <th className="py-2 pl-2 pr-4 text-right font-medium">Zone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {derived.topDiscounts.map((s) => (
                  <tr key={s.symbol} className="hover:bg-[var(--surface-subtle)]/70">
                    <td className="py-2.5 pl-4 pr-2">
                      <Link to={`/stock/${s.symbol}`} className="font-mono font-semibold hover:text-[var(--accent)]">
                        {s.symbol}
                      </Link>
                      <span className="ml-2 text-[11px] text-[var(--ink-secondary)]">{s.sector}</span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                      {formatMoney(s.quote.price, currency, usdMyr)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                      {formatMoney(s.valuation.fair_value_base, currency, usdMyr)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-[var(--pos)]">
                      {formatPct(s.valuation.margin_of_safety_pct, true)}
                    </td>
                    <td className="py-2.5 pl-2 pr-4 text-right text-[11.5px] text-[var(--ink-secondary)]">
                      {s.valuation.discount_zone}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[var(--accent)]" />
              <div>
                <h2 className="text-[14px] font-semibold">Improving Earnings Momentum</h2>
                <p className="text-[11.5px] text-[var(--ink-secondary)]">
                  Estimate revisions, surprise streaks, and swing setup posture
                </p>
              </div>
            </div>
            <Link to="/technical" className="text-[12px] text-[var(--accent)] hover:underline">
              Technical View
            </Link>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {derived.topMomentum.map((s) => (
              <div key={s.symbol} className="flex items-center justify-between px-4 py-2.5 text-[12.5px] hover:bg-[var(--surface-subtle)]/70">
                <div>
                  <div className="flex items-center gap-2">
                    <Link to={`/stock/${s.symbol}`} className="font-mono font-semibold hover:text-[var(--accent)]">
                      {s.symbol}
                    </Link>
                    <span className="text-[11.5px] text-[var(--ink-secondary)]">{s.technical.trend}</span>
                  </div>
                  <div className="text-[11px] text-[var(--ink-secondary)] font-mono">
                    30D Rev {formatPct(s.estimates.eps_revision_30d_pct, true)} · {s.estimates.consecutive_beats} beats · Guidance {s.estimates.guidance_trend}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[11px] text-[var(--ink-secondary)]">
                    RS {s.technical.relative_strength_rating.toFixed(0)}
                  </span>
                  <GradeChip grade={s.scores.swing_grade} score={s.scores.swing_score} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Bottom Editorial Row: Material Risk Alerts, Upcoming Earnings, Recent Updates */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-[var(--neg)]" />
              <h2 className="text-[13.5px] font-semibold">Material Risk & Shariah Exclusions</h2>
            </div>
            <Link to="/shariah" className="text-[11.5px] text-[var(--accent)] hover:underline">
              Shariah Centre
            </Link>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {derived.riskAlerts.map((s) => (
              <div key={s.symbol} className="py-2 flex items-start justify-between gap-2 text-[12px]">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Link to={`/stock/${s.symbol}`} className="font-mono font-semibold hover:text-[var(--accent)]">
                      {s.symbol}
                    </Link>
                    <ShariahBadge status={s.shariah.status} compact />
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)] line-clamp-1">
                    {s.risk.critical_overrides[0]?.reason ?? s.risk.penalties[0]?.trigger ?? 'Risk review active'}
                  </p>
                </div>
                <RiskChip level={s.risk.risk_level} penalty={s.risk.total_penalty} />
              </div>
            ))}
          </div>
        </section>

        <section className="panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-[var(--warn)]" />
              <h2 className="text-[13.5px] font-semibold">Upcoming Earnings Window</h2>
            </div>
            <span className="text-[11px] font-mono text-[var(--ink-secondary)]">Next 21d (Demo)</span>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {derived.upcomingEarnings.map((s) => (
              <div key={s.symbol} className="py-2 flex items-center justify-between text-[12px]">
                <div>
                  <Link to={`/stock/${s.symbol}`} className="font-mono font-semibold hover:text-[var(--accent)]">
                    {s.symbol}
                  </Link>
                  <span className="ml-2 text-[11px] text-[var(--ink-secondary)]">{s.name}</span>
                </div>
                <div className="font-mono text-[11.5px] tabular-nums text-[var(--warn)]">
                  {s.estimates.next_earnings_date} ({s.estimates.days_to_earnings}d)
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[13.5px] font-semibold">Recent Research Updates</h2>
            <Link to="/updates" className="text-[11.5px] text-[var(--accent)] hover:underline">
              History
            </Link>
          </div>
          {snapshot.update_history.map((u) => (
            <div key={u.snapshot_id} className="space-y-1.5 text-[12px]">
              <div className="flex items-center justify-between font-mono text-[11px] text-[var(--ink-secondary)]">
                <span>{u.snapshot_id}</span>
                <span>{formatDateShort(u.timestamp)}</span>
              </div>
              <p className="text-[12px] leading-relaxed text-[var(--ink)]">{u.summary}</p>
              <p className="text-[11px] text-[var(--ink-secondary)]">{u.data_availability_note}</p>
            </div>
          ))}
        </section>
      </div>
      <p className="text-[11px] text-[var(--ink-secondary)]">
        * Share prices and technical price series on this public static site are explicitly labelled Synthetic Reference Series anchored to live audited SEC EDGAR 10-K financials, because raw Moomoo broker quotes are excluded from public redistribution.
      </p>
    </div>
  );
};
