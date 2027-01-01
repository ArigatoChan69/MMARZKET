import React, { useMemo, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  SlidersHorizontal,
  FileSearch,
  Calculator,
  CandlestickChart,
  ShieldCheck,
  Globe2,
  Grid2x2,
  Bookmark,
  Scale,
  FlaskConical,
  BookOpen,
  History,
  Search,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Database,
  Menu,
  X,
} from 'lucide-react';
import { useApp } from '../stores/appStore';
import { BrandMark } from '../components/BrandMark';
import { ShariahBadge } from '../components/StatusBadges';
import { formatDateShort } from '../lib/format';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/screener', label: 'Stock Screener', icon: SlidersHorizontal },
  { to: '/stock', label: 'Stock Research', icon: FileSearch },
  { to: '/valuation', label: 'Valuation Lab', icon: Calculator },
  { to: '/technical', label: 'Technical Analysis', icon: CandlestickChart },
  { to: '/shariah', label: 'Shariah Centre', icon: ShieldCheck },
  { to: '/intelligence', label: 'Market Intelligence', icon: Globe2 },
  { to: '/sectors', label: 'Sector Explorer', icon: Grid2x2 },
  { to: '/watchlist', label: 'Watchlist', icon: Bookmark },
  { to: '/risk-calculator', label: 'Risk Calculator', icon: Scale },
  { to: '/strategy-lab', label: 'Strategy Lab', icon: FlaskConical },
  { to: '/methodology', label: 'Methodology', icon: BookOpen },
  { to: '/updates', label: 'Update History', icon: History },
];

export const AppShell: React.FC = () => {
  const {
    snapshot,
    theme,
    toggleTheme,
    profile,
    setProfile,
    currency,
    setCurrency,
    sidebarCollapsed,
    setSidebarCollapsed,
    commandOpen,
    setCommandOpen,
  } = useApp();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [query, setQuery] = useState('');

  const searchResults = useMemo(() => {
    if (!snapshot) return [];
    const q = query.trim().toLowerCase();
    if (!q) return snapshot.stocks.slice(0, 8);
    return snapshot.stocks
      .filter(
        (s) =>
          s.symbol.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.sector.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [snapshot, query]);

  const handleSelectSymbol = (symbol: string) => {
    setCommandOpen(false);
    setQuery('');
    navigate(`/stock/${symbol}`);
  };

  return (
    <div className="flex min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-[var(--border)] bg-[var(--surface)] transition-[width] duration-150 shrink-0 ${
          sidebarCollapsed ? 'w-[64px]' : 'w-[232px]'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-3.5">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-left focus:outline-none"
            aria-label="MMARZKET Home"
          >
            <BrandMark compact={sidebarCollapsed} />
          </button>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              className="rounded p-1 text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={sidebarCollapsed ? label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded px-2.5 py-2 text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-[var(--border)] p-2.5">
          {sidebarCollapsed ? (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              className="flex w-full items-center justify-center rounded p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          ) : (
            <div className="space-y-1 px-1 text-[11px] text-[var(--ink-secondary)]">
              <div className="flex items-center justify-between">
                <span>Long-only · Research</span>
                <span className="font-mono">v0.1.0</span>
              </div>
              <div className="truncate font-mono text-[10px]">
                Snapshot: {formatDateShort(snapshot?.generated_at)}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-[260px] flex-col bg-[var(--surface)] border-r border-[var(--border)]">
            <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-4">
              <BrandMark />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="rounded p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMobileNavOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded px-3 py-2 text-[13px] font-medium ${
                      isActive
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 sm:px-5">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="flex items-center gap-2 rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-[12px] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] sm:w-[260px] md:w-[300px]"
              aria-label="Search tickers and pages"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate flex-1 text-left">Search ticker, company, sector...</span>
              <kbd className="hidden sm:inline rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ink-secondary)]">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Investment Profile Toggle */}
            <div
              className="hidden sm:flex items-center rounded border border-[var(--border)] bg-[var(--bg)] p-0.5 text-[11px]"
              role="group"
              aria-label="Investment profile"
            >
              <button
                type="button"
                onClick={() => setProfile('long_term')}
                className={`rounded px-2 py-1 font-medium transition-colors ${
                  profile === 'long_term'
                    ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                }`}
              >
                Long-Term
              </button>
              <button
                type="button"
                onClick={() => setProfile('swing')}
                className={`rounded px-2 py-1 font-medium transition-colors ${
                  profile === 'swing'
                    ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                }`}
              >
                Swing
              </button>
            </div>

            {/* Currency Toggle */}
            <div
              className="flex items-center rounded border border-[var(--border)] bg-[var(--bg)] p-0.5 text-[11px] font-mono"
              role="group"
              aria-label="Display currency"
            >
              <button
                type="button"
                onClick={() => setCurrency('USD')}
                className={`rounded px-1.5 py-1 font-medium ${
                  currency === 'USD'
                    ? 'bg-[var(--surface)] text-[var(--ink)]'
                    : 'text-[var(--ink-secondary)]'
                }`}
              >
                USD
              </button>
              <button
                type="button"
                onClick={() => setCurrency('MYR')}
                className={`rounded px-1.5 py-1 font-medium ${
                  currency === 'MYR'
                    ? 'bg-[var(--surface)] text-[var(--ink)]'
                    : 'text-[var(--ink-secondary)]'
                }`}
              >
                MYR
              </button>
            </div>

            {/* Data Provenance / Snapshot Status Button (No fake LIVE badge) */}
            <button
              type="button"
              onClick={() => setSourceModalOpen(true)}
              className="hidden md:flex items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-[11px] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
              title="Inspect data provenance and snapshot timestamp"
            >
              <Database className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span className="font-mono tabular-nums">
                Static · {snapshot?.market_overview.as_of_date ?? '—'}
              </span>
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded border border-[var(--border)] bg-[var(--bg)] p-1.5 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              title={theme === 'light' ? 'Dark mode' : 'Light mode'}
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Honest Static Snapshot Provenance Strip */}
        {snapshot && (
          <div className="border-b border-[var(--border)] bg-[var(--surface-subtle)] px-3 sm:px-5 py-1.5 text-[11px] text-[var(--ink-secondary)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 truncate">
              <span className="font-medium text-[var(--ink)] shrink-0">Static Snapshot</span>
              <span>·</span>
              <span className="truncate">
                SEC EDGAR 10-K (Live) + Synthetic Demo Prices
              </span>
            </div>
            <div className="flex items-center gap-2.5 font-mono text-[11px] shrink-0">
              <span className="hidden sm:inline">USD/MYR {snapshot.market_overview.usd_myr_reference.toFixed(2)}</span>
              <button
                type="button"
                onClick={() => setSourceModalOpen(true)}
                className="underline decoration-[var(--border-strong)] underline-offset-2 hover:text-[var(--ink)]"
              >
                Sources
              </button>
            </div>
          </div>
        )}

        {/* Page Outlet */}
        <main className="flex-1 px-3 py-4 sm:px-6 sm:py-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>

        <footer className="border-t border-[var(--border)] px-4 sm:px-6 py-4 text-[11px] text-[var(--ink-secondary)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div>
            <strong className="font-medium text-[var(--ink)]">MMARZKET</strong> — Research with evidence. Invest with discipline. Research-only & long-only; not financial advice or formal Shariah board certification.
          </div>
          <div className="font-mono">
            {snapshot ? `Snapshot ${snapshot.snapshot_id} · ${snapshot.generated_at.slice(0, 16).replace('T', ' ')} UTC` : ''}
          </div>
        </footer>
      </div>

      {/* Command Palette Overlay (Ctrl/Cmd + K) */}
      {commandOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-20">
          <div
            className="w-full max-w-lg rounded-md border border-[var(--border-strong)] bg-[var(--surface)] shadow-xl overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Global ticker search"
          >
            <div className="flex items-center gap-2 border-b border-[var(--border)] px-3.5 py-2.5">
              <Search className="h-4 w-4 text-[var(--ink-secondary)]" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchResults[0]) {
                    handleSelectSymbol(searchResults[0].symbol);
                  }
                }}
                placeholder="Jump to ticker (e.g. MSFT, NVDA, LLY) or sector..."
                className="w-full bg-transparent text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-secondary)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCommandOpen(false)}
                className="rounded px-1.5 py-0.5 font-mono text-[10px] border border-[var(--border)] text-[var(--ink-secondary)]"
              >
                ESC
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border)]">
              {searchResults.map((s) => (
                <button
                  key={s.symbol}
                  type="button"
                  onClick={() => handleSelectSymbol(s.symbol)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left hover:bg-[var(--surface-subtle)]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[13px] font-semibold text-[var(--ink)]">
                        {s.symbol}
                      </span>
                      <span className="truncate text-[12px] text-[var(--ink-secondary)]">
                        {s.name}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--ink-secondary)]">
                      {s.sector} · {s.exchange}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <ShariahBadge status={s.shariah.status} compact />
                    <span className="font-mono text-[12px] font-semibold tabular-nums">
                      {(profile === 'long_term' ? s.scores.long_term_score : s.scores.swing_score).toFixed(1)}
                    </span>
                  </div>
                </button>
              ))}
              {searchResults.length === 0 && (
                <div className="px-4 py-6 text-center text-[12px] text-[var(--ink-secondary)]">
                  No matching securities in current snapshot.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Data Provenance & Licensing Modal */}
      {sourceModalOpen && snapshot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4">
          <div
            className="w-full max-w-xl rounded-md border border-[var(--border-strong)] bg-[var(--surface)] p-5 shadow-xl space-y-4"
            role="dialog"
            aria-modal="true"
            aria-label="Data Provenance and Licensing"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div>
                <h2 className="text-[15px] font-semibold">Data Provenance & Redistribution Boundary</h2>
                <p className="text-[12px] text-[var(--ink-secondary)] font-mono">
                  {snapshot.snapshot_id} · Generated {snapshot.generated_at}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSourceModalOpen(false)}
                className="rounded p-1 text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
              {snapshot.licensing_notice}
            </p>
            <div className="space-y-2">
              <div className="text-[12px] font-semibold text-[var(--ink)]">Connected Providers</div>
              {snapshot.providers_summary.map((p) => (
                <div key={p.name} className="panel-subtle p-2.5 text-[12px] space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[var(--ink)]">{p.name}</span>
                    <span className="font-mono text-[11px] text-[var(--accent)]">
                      {p.public_redistribution}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[var(--ink-secondary)]">{p.notes}</p>
                </div>
              ))}
            </div>
            <div className="space-y-1">
              <div className="text-[12px] font-semibold text-[var(--ink)]">
                Restricted Fields Excluded from Public Export
              </div>
              <ul className="list-disc pl-5 text-[11.5px] text-[var(--ink-secondary)] space-y-0.5">
                {snapshot.excluded_restricted_fields.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
