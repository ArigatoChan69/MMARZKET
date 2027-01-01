import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import { useApp } from '../stores/appStore';
import { ShariahBadge } from '../components/StatusBadges';

export const ShariahCentrePage: React.FC = () => {
  const { snapshot } = useApp();
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [profileView, setProfileView] = useState<'SpShariah2023' | 'AaoifiStandard21'>('SpShariah2023');

  const rows = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.stocks.filter((s) => statusFilter === 'ALL' || s.shariah.status === statusFilter);
  }, [snapshot, statusFilter]);

  if (!snapshot) return <div className="panel p-6">Loading Shariah Centre...</div>;
  const mo = snapshot.market_overview;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[var(--accent)]" /> Shariah Compliance Centre
          </h1>
          <p className="text-[12.5px] text-[var(--ink-secondary)]">
            Mandatory eligibility gate for primary opportunity lists. Independent quantitative screening derived from audited SEC EDGAR 10-K filings — never AI-fabricated religious certification.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[12px]">
          <div className="flex rounded border border-[var(--border)] bg-[var(--surface)] p-0.5">
            <button
              type="button"
              onClick={() => setProfileView('SpShariah2023')}
              className={`rounded px-2.5 py-1 font-medium ${
                profileView === 'SpShariah2023' ? 'bg-[var(--accent)] text-white' : 'text-[var(--ink-secondary)]'
              }`}
            >
              S&P Shariah (36M MCap)
            </button>
            <button
              type="button"
              onClick={() => setProfileView('AaoifiStandard21')}
              className={`rounded px-2.5 py-1 font-medium ${
                profileView === 'AaoifiStandard21' ? 'bg-[var(--accent)] text-white' : 'text-[var(--ink-secondary)]'
              }`}
            >
              AAOIFI Std 21 (Spot MCap)
            </button>
          </div>
        </div>
      </div>

      {/* Methodology Summary Box */}
      <div className="panel p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-[12.5px]">
        <div>
          <div className="text-[11px] font-semibold text-[var(--accent)]">ACTIVE METHODOLOGY PROFILE</div>
          <div className="mt-1 font-semibold">
            {profileView === 'SpShariah2023'
              ? 'S&P Shariah Indices Methodology (Current)'
              : 'AAOIFI Shariah Standard No. 21'}
          </div>
          <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">
            {profileView === 'SpShariah2023'
              ? 'Debt / 36-Month Avg Market Cap < 30%, Cash & Interest-Bearing Securities / 36-Month Avg Market Cap < 30%, Non-Permissible Revenue < 5%, plus core business activity exclusion.'
              : 'Interest-Bearing Debt / Spot Market Cap < 30%, Interest-Bearing Cash & Deposits / Spot Market Cap < 30%, Non-Permissible Revenue < 5%, plus core business activity exclusion.'}
          </p>
        </div>
        <div>
          <div className="text-[11px] font-semibold text-[var(--ink)]">UNIVERSE SCREENING SUMMARY</div>
          <div className="mt-1.5 space-y-1 font-mono text-[12px]">
            <div className="flex justify-between"><span>Compliant (Eligible)</span><span className="text-[var(--pos)] font-semibold">{mo.shariah_compliant_count}</span></div>
            <div className="flex justify-between"><span>Under Review / Unknown</span><span className="text-[var(--warn)] font-semibold">{mo.shariah_under_review_count}</span></div>
            <div className="flex justify-between"><span>Non-Compliant (Excluded)</span><span className="text-[var(--neg)] font-semibold">{mo.shariah_non_compliant_count}</span></div>
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold text-[var(--ink)]">VERIFICATION & GOVERNANCE</div>
          <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">
            All results here are labelled <code className="text-[11px]">INDEPENDENT_CALCULATION</code>. Missing debt, cash, or segment-revenue evidence produces <code className="text-[11px]">UNKNOWN</code> or <code className="text-[11px]">UNDER_REVIEW</code>.
          </p>
          <a
            href="https://www.spglobal.com/spdji/en/documents/methodologies/methodology-sp-shariah-indices.pdf"
            target="_blank"
            rel="noreferrer"
            className="mt-1.5 inline-flex items-center gap-1 text-[12px] text-[var(--accent)] hover:underline"
          >
            Official S&P Shariah Methodology PDF <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-1.5 text-[12px]">
        {['ALL', 'COMPLIANT', 'UNDER_REVIEW', 'NON_COMPLIANT', 'UNKNOWN'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded px-2.5 py-1 border font-medium ${
              statusFilter === st
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)]'
            }`}
          >
            {st.replace('_', ' ')}
          </button>
        ))}
      </div>

      {/* Full Screening Audit Table */}
      <div className="panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-left text-[11px] text-[var(--ink-secondary)]">
                <th className="py-2.5 pl-4 pr-2">Symbol</th>
                <th className="py-2.5 px-2">Status ({profileView === 'SpShariah2023' ? 'S&P' : 'AAOIFI'})</th>
                <th className="py-2.5 px-2">Business Activity</th>
                <th className="py-2.5 px-2 text-right">Debt Ratio (&lt;30%)</th>
                <th className="py-2.5 px-2 text-right">Cash Ratio (&lt;30%)</th>
                <th className="py-2.5 px-2">Basis</th>
                <th className="py-2.5 pl-2 pr-4">Notes & Missing Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {rows.map((s) => {
                const prof =
                  s.shariah.alternative_profiles.find((p) => p.profile_id === profileView) ??
                  s.shariah.alternative_profiles[0];
                const debtCheck = prof?.financial_checks[0];
                const cashCheck = prof?.financial_checks[1];
                return (
                  <tr key={s.symbol} className="hover:bg-[var(--surface-subtle)]/60">
                    <td className="py-2.5 pl-4 pr-2">
                      <Link to={`/stock/${s.symbol}`} className="font-mono font-semibold hover:text-[var(--accent)]">
                        {s.symbol}
                      </Link>
                      <div className="text-[11px] text-[var(--ink-secondary)]">{s.sector}</div>
                    </td>
                    <td className="py-2.5 px-2">
                      <ShariahBadge status={prof?.status ?? s.shariah.status} />
                    </td>
                    <td className="py-2.5 px-2 font-mono text-[11px]">{s.shariah.business_activity_status}</td>
                    <td className={`py-2.5 px-2 text-right font-mono tabular-nums ${
                      debtCheck?.passed === false ? 'text-[var(--neg)] font-semibold' : debtCheck?.passed === true ? 'text-[var(--pos)]' : ''
                    }`}>
                      {debtCheck?.ratio_pct !== null && debtCheck?.ratio_pct !== undefined
                        ? `${debtCheck.ratio_pct.toFixed(2)}%`
                        : 'Missing'}
                    </td>
                    <td className={`py-2.5 px-2 text-right font-mono tabular-nums ${
                      cashCheck?.passed === false ? 'text-[var(--neg)] font-semibold' : cashCheck?.passed === true ? 'text-[var(--pos)]' : ''
                    }`}>
                      {cashCheck?.ratio_pct !== null && cashCheck?.ratio_pct !== undefined
                        ? `${cashCheck.ratio_pct.toFixed(2)}%`
                        : 'Missing'}
                    </td>
                    <td className="py-2.5 px-2 font-mono text-[10.5px] text-[var(--ink-secondary)]">
                      {s.shariah.verification_basis}
                    </td>
                    <td className="py-2.5 pl-2 pr-4 text-[11.5px] text-[var(--ink-secondary)] max-w-md">
                      {s.shariah.business_activity_notes}
                      {s.shariah.missing_evidence.length > 0 && (
                        <div className="text-[var(--warn)] mt-0.5">
                          Missing: {s.shariah.missing_evidence.join('; ')}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
