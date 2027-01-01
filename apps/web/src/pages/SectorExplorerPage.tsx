import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../stores/appStore';
import { formatPct } from '../lib/format';
import { EChartBox } from '../charts/EChartBox';
import { GradeChip, ShariahBadge } from '../components/StatusBadges';

export const SectorExplorerPage: React.FC = () => {
  const { snapshot, theme } = useApp();
  const [selectedSector, setSelectedSector] = useState<string>('ALL');

  const scatterOption = useMemo(() => {
    if (!snapshot) return {};
    const isDark = theme === 'dark';
    const eligible = snapshot.stocks.filter((s) => s.valuation.margin_of_safety_pct !== null);
    return {
      tooltip: {
        trigger: 'item',
        formatter: (p: { data: [number, number, string, string] }) =>
          `<strong>${p.data[2]}</strong> (${p.data[3]})<br/>Quality: ${p.data[0].toFixed(1)}<br/>MOS: ${p.data[1].toFixed(1)}%`,
      },
      grid: { left: 52, right: 20, top: 20, bottom: 38 },
      xAxis: {
        name: 'Business Quality Score',
        nameLocation: 'middle',
        nameGap: 24,
        min: 30,
        max: 100,
        axisLabel: { color: isDark ? '#97A59E' : '#66716B', fontSize: 11 },
        splitLine: { lineStyle: { color: isDark ? '#222B27' : '#ECEFEA' } },
      },
      yAxis: {
        name: 'Margin of Safety (%)',
        axisLabel: { color: isDark ? '#97A59E' : '#66716B', fontSize: 11, formatter: '{value}%' },
        splitLine: { lineStyle: { color: isDark ? '#222B27' : '#ECEFEA' } },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: 10,
          data: eligible.map((s) => [
            s.scores.quality.score,
            Math.max(-60, Math.min(60, s.valuation.margin_of_safety_pct ?? 0)),
            s.symbol,
            s.sector,
          ]),
          itemStyle: { color: isDark ? '#52C89A' : '#126B50' },
        },
      ],
    };
  }, [snapshot, theme]);

  if (!snapshot) return <div className="panel p-6">Loading Sector Explorer...</div>;

  const sectorStocks = snapshot.stocks.filter(
    (s) => selectedSector === 'ALL' || s.sector === selectedSector
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[20px] font-semibold tracking-[-0.02em]">Sector Explorer</h1>
        <p className="text-[12.5px] text-[var(--ink-secondary)]">
          Sector-relative quality, ROIC, growth, and margin-of-safety distributions. Peer percentile blending activates at &gt;= 3 peers per sector.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-7 panel overflow-hidden">
          <div className="border-b border-[var(--border)] px-4 py-3 text-[13.5px] font-semibold">
            Sector Comparison Matrix (Click a row to inspect peers)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-left text-[11px] text-[var(--ink-secondary)]">
                  <th className="py-2 pl-4 pr-2">Sector</th>
                  <th className="py-2 px-2 text-right">Shariah / Total</th>
                  <th className="py-2 px-2 text-right">Avg LT</th>
                  <th className="py-2 px-2 text-right">Avg ROIC</th>
                  <th className="py-2 px-2 text-right">Rev YoY</th>
                  <th className="py-2 pl-2 pr-4 text-right">Avg MOS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {snapshot.sector_summaries.map((sec) => (
                  <tr
                    key={sec.sector}
                    onClick={() => setSelectedSector(selectedSector === sec.sector ? 'ALL' : sec.sector)}
                    className={`cursor-pointer hover:bg-[var(--surface-subtle)] ${
                      selectedSector === sec.sector ? 'bg-[var(--accent-soft)]' : ''
                    }`}
                  >
                    <td className="py-2.5 pl-4 pr-2 font-medium">{sec.sector}</td>
                    <td className="py-2.5 px-2 text-right font-mono">{sec.shariah_compliant_count}/{sec.stock_count}</td>
                    <td className="py-2.5 px-2 text-right font-mono font-semibold">{sec.avg_long_term_score.toFixed(1)}</td>
                    <td className="py-2.5 px-2 text-right font-mono">{formatPct(sec.avg_roic_pct)}</td>
                    <td className="py-2.5 px-2 text-right font-mono">{formatPct(sec.avg_rev_growth_pct, true)}</td>
                    <td className="py-2.5 pl-2 pr-4 text-right font-mono">{formatPct(sec.avg_mos_pct, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="xl:col-span-5 panel p-4">
          <h2 className="text-[13.5px] font-semibold mb-1">Quality vs. Margin of Safety Map</h2>
          <p className="text-[11.5px] text-[var(--ink-secondary)] mb-2">
            Upper-right quadrant highlights wide-moat businesses trading below estimated base DCF fair value.
          </p>
          <EChartBox option={scatterOption} height={310} ariaLabel="Quality vs margin of safety scatter plot" />
        </section>
      </div>

      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <h2 className="text-[13.5px] font-semibold">
            {selectedSector === 'ALL' ? 'All Covered Peers' : `${selectedSector} Peers`} ({sectorStocks.length})
          </h2>
          {selectedSector !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedSector('ALL')}
              className="text-[12px] text-[var(--accent)] hover:underline"
            >
              Show All Sectors
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:gap-px bg-[var(--border)]">
          {sectorStocks.map((s) => (
            <Link
              key={s.symbol}
              to={`/stock/${s.symbol}`}
              className="bg-[var(--surface)] p-3.5 hover:bg-[var(--surface-subtle)] transition-colors space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold text-[13.5px]">{s.symbol}</span>
                <ShariahBadge status={s.shariah.status} compact />
              </div>
              <div className="text-[11.5px] text-[var(--ink-secondary)] truncate">{s.name}</div>
              <div className="flex items-center justify-between pt-1">
                <GradeChip grade={s.scores.long_term_grade} score={s.scores.long_term_score} />
                <span className="font-mono text-[11.5px] text-[var(--ink-secondary)]">
                  ROIC {formatPct(s.scores.key_metrics.roic_3y_median_pct)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};
