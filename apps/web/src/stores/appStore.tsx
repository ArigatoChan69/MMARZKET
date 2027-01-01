import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { OhlcvBar, PublicSnapshot, PublicSnapshotGuard, PublicStockRecord } from '../types/snapshot';
import { CurrencyCode, InvestmentProfile } from '../lib/format';

export interface PersonalWatchlistItem {
  symbol: string;
  group: string;
  note: string;
  targetEntryUsd: number | null;
  addedAt: string;
}

export interface ScreenerFilterState {
  search: string;
  sector: string;
  shariah: string;
  preset: string;
  minScore: number;
  minMos: number | null;
  minRoic: number | null;
  onlyPrimaryEligible: boolean;
}

interface AppContextValue {
  snapshot: PublicSnapshot | null;
  loading: boolean;
  error: string | null;
  reloadSnapshot: () => void;
  stockBySymbol: Record<string, PublicStockRecord>;
  loadOhlcv: (symbol: string) => Promise<OhlcvBar[]>;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  profile: InvestmentProfile;
  setProfile: (p: InvestmentProfile) => void;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  usdMyr: number;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  commandOpen: boolean;
  setCommandOpen: (v: boolean) => void;
  personalWatchlist: PersonalWatchlistItem[];
  toggleWatchlistSymbol: (symbol: string, group?: string) => void;
  updateWatchlistItem: (symbol: string, patch: Partial<PersonalWatchlistItem>) => void;
  importWatchlistJson: (raw: string) => { ok: boolean; error?: string };
  screenerFilters: ScreenerFilterState;
  setScreenerFilters: React.Dispatch<React.SetStateAction<ScreenerFilterState>>;
  resetScreenerFilters: () => void;
}

export const DEFAULT_SCREENER_FILTERS: ScreenerFilterState = {
  search: '',
  sector: 'ALL',
  shariah: 'ALL',
  preset: 'NONE',
  minScore: 0,
  minMos: null,
  minRoic: null,
  onlyPrimaryEligible: false,
};

const AppContext = createContext<AppContextValue | null>(null);

const LS_THEME = 'mmarzket_theme_v1';
const LS_PROFILE = 'mmarzket_profile_v1';
const LS_CURRENCY = 'mmarzket_currency_v1';
const LS_WATCHLIST = 'mmarzket_personal_watchlist_v1';
const LS_FILTERS = 'mmarzket_screener_filters_v1';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [snapshot, setSnapshot] = useState<PublicSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ohlcvCache] = useState(() => new Map<string, OhlcvBar[]>());

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(LS_THEME);
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [profile, setProfileState] = useState<InvestmentProfile>(() => {
    const saved = localStorage.getItem(LS_PROFILE);
    return saved === 'swing' ? 'swing' : 'long_term';
  });
  const [currency, setCurrencyState] = useState<CurrencyCode>(() => {
    const saved = localStorage.getItem(LS_CURRENCY);
    return saved === 'MYR' ? 'MYR' : 'USD';
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const [personalWatchlist, setPersonalWatchlist] = useState<PersonalWatchlistItem[]>(() => {
    try {
      const raw = localStorage.getItem(LS_WATCHLIST);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore corrupted local storage
    }
    return [
      {
        symbol: 'MSFT',
        group: 'Core Compounders',
        note: 'High ROIC cloud compounder — track Azure CapEx payback.',
        targetEntryUsd: null,
        addedAt: '2027-01-01',
      },
      {
        symbol: 'NVDA',
        group: 'AI Infrastructure',
        note: 'Monitor BIS export rules and hyperscaler CapEx trajectory.',
        targetEntryUsd: null,
        addedAt: '2027-01-01',
      },
    ];
  });

  const [screenerFilters, setScreenerFilters] = useState<ScreenerFilterState>(() => {
    try {
      const raw = localStorage.getItem(LS_FILTERS);
      if (raw) return { ...DEFAULT_SCREENER_FILTERS, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return DEFAULT_SCREENER_FILTERS;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem(LS_THEME, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(LS_WATCHLIST, JSON.stringify(personalWatchlist));
  }, [personalWatchlist]);

  useEffect(() => {
    localStorage.setItem(LS_FILTERS, JSON.stringify(screenerFilters));
  }, [screenerFilters]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const fetchSnapshot = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const base = import.meta.env.BASE_URL || '/';
      const url = `${base}data/v1/snapshot.json`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
      const json = await res.json();
      PublicSnapshotGuard.parse(json);
      setSnapshot(json as PublicSnapshot);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load public snapshot');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSnapshot();
  }, [fetchSnapshot]);

  const loadOhlcv = useCallback(
    async (symbol: string): Promise<OhlcvBar[]> => {
      const key = symbol.toUpperCase();
      const cached = ohlcvCache.get(key);
      if (cached) return cached;
      const base = import.meta.env.BASE_URL || '/';
      const res = await fetch(`${base}data/v1/ohlcv/${key}.json`);
      if (!res.ok) return [];
      const bars = (await res.json()) as OhlcvBar[];
      ohlcvCache.set(key, bars);
      return bars;
    },
    [ohlcvCache]
  );

  const stockBySymbol = useMemo(() => {
    const map: Record<string, PublicStockRecord> = {};
    if (snapshot) {
      for (const s of snapshot.stocks) {
        map[s.symbol] = s;
      }
    }
    return map;
  }, [snapshot]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'light' ? 'dark' : 'light'));
  }, []);

  const setProfile = useCallback((p: InvestmentProfile) => {
    setProfileState(p);
    localStorage.setItem(LS_PROFILE, p);
  }, []);

  const setCurrency = useCallback((c: CurrencyCode) => {
    setCurrencyState(c);
    localStorage.setItem(LS_CURRENCY, c);
  }, []);

  const toggleWatchlistSymbol = useCallback((symbol: string, group = 'Core Research') => {
    setPersonalWatchlist((prev) => {
      if (prev.some((x) => x.symbol === symbol)) {
        return prev.filter((x) => x.symbol !== symbol);
      }
      return [
        ...prev,
        {
          symbol,
          group,
          note: '',
          targetEntryUsd: null,
          addedAt: new Date().toISOString().slice(0, 10),
        },
      ];
    });
  }, []);

  const updateWatchlistItem = useCallback((symbol: string, patch: Partial<PersonalWatchlistItem>) => {
    setPersonalWatchlist((prev) =>
      prev.map((item) => (item.symbol === symbol ? { ...item, ...patch } : item))
    );
  }, []);

  const importWatchlistJson = useCallback((raw: string) => {
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return { ok: false, error: 'Expected JSON array of watchlist entries.' };
      const cleaned: PersonalWatchlistItem[] = parsed
        .filter((x) => x && typeof x.symbol === 'string')
        .map((x) => ({
          symbol: String(x.symbol).toUpperCase(),
          group: typeof x.group === 'string' ? x.group : 'Imported',
          note: typeof x.note === 'string' ? x.note : '',
          targetEntryUsd: typeof x.targetEntryUsd === 'number' ? x.targetEntryUsd : null,
          addedAt: typeof x.addedAt === 'string' ? x.addedAt : new Date().toISOString().slice(0, 10),
        }));
      setPersonalWatchlist(cleaned);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'Invalid JSON' };
    }
  }, []);

  const resetScreenerFilters = useCallback(() => {
    setScreenerFilters(DEFAULT_SCREENER_FILTERS);
  }, []);

  const usdMyr = snapshot?.market_overview.usd_myr_reference ?? 4.42;

  return (
    <AppContext.Provider
      value={{
        snapshot,
        loading,
        error,
        reloadSnapshot: () => void fetchSnapshot(),
        stockBySymbol,
        loadOhlcv,
        theme,
        toggleTheme,
        profile,
        setProfile,
        currency,
        setCurrency,
        usdMyr,
        sidebarCollapsed,
        setSidebarCollapsed,
        commandOpen,
        setCommandOpen,
        personalWatchlist,
        toggleWatchlistSymbol,
        updateWatchlistItem,
        importWatchlistJson,
        screenerFilters,
        setScreenerFilters,
        resetScreenerFilters,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
