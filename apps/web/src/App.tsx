import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AppProvider } from './stores/appStore';
import { AppShell } from './layouts/AppShell';
import { OverviewPage } from './pages/OverviewPage';

// Lazy-load heavier analytical pages for crisp initial load on modest hardware
const ScreenerPage = lazy(() => import('./pages/ScreenerPage').then((m) => ({ default: m.ScreenerPage })));
const StockResearchPage = lazy(() => import('./pages/StockResearchPage').then((m) => ({ default: m.StockResearchPage })));
const ValuationLabPage = lazy(() => import('./pages/ValuationLabPage').then((m) => ({ default: m.ValuationLabPage })));
const TechnicalAnalysisPage = lazy(() => import('./pages/TechnicalAnalysisPage').then((m) => ({ default: m.TechnicalAnalysisPage })));
const ShariahCentrePage = lazy(() => import('./pages/ShariahCentrePage').then((m) => ({ default: m.ShariahCentrePage })));
const MarketIntelligencePage = lazy(() => import('./pages/MarketIntelligencePage').then((m) => ({ default: m.MarketIntelligencePage })));
const SectorExplorerPage = lazy(() => import('./pages/SectorExplorerPage').then((m) => ({ default: m.SectorExplorerPage })));
const WatchlistPage = lazy(() => import('./pages/WatchlistPage').then((m) => ({ default: m.WatchlistPage })));
const RiskCalculatorPage = lazy(() => import('./pages/RiskCalculatorPage').then((m) => ({ default: m.RiskCalculatorPage })));
const StrategyLabPage = lazy(() => import('./pages/StrategyLabPage').then((m) => ({ default: m.StrategyLabPage })));
const MethodologyPage = lazy(() => import('./pages/MethodologyPage').then((m) => ({ default: m.MethodologyPage })));
const UpdateHistoryPage = lazy(() => import('./pages/UpdateHistoryPage').then((m) => ({ default: m.UpdateHistoryPage })));

const PageLoader: React.FC = () => (
  <div className="space-y-4">
    <div className="h-16 panel animate-pulse" />
    <div className="h-64 panel animate-pulse" />
  </div>
);

export const App: React.FC = () => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <BrowserRouter basename={base === '/' ? undefined : base}>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/" element={<OverviewPage />} />
                <Route path="/screener" element={<ScreenerPage />} />
                <Route path="/stock" element={<StockResearchPage />} />
                <Route path="/stock/:symbol" element={<StockResearchPage />} />
                <Route path="/valuation" element={<ValuationLabPage />} />
                <Route path="/technical" element={<TechnicalAnalysisPage />} />
                <Route path="/shariah" element={<ShariahCentrePage />} />
                <Route path="/intelligence" element={<MarketIntelligencePage />} />
                <Route path="/sectors" element={<SectorExplorerPage />} />
                <Route path="/watchlist" element={<WatchlistPage />} />
                <Route path="/risk-calculator" element={<RiskCalculatorPage />} />
                <Route path="/strategy-lab" element={<StrategyLabPage />} />
                <Route path="/methodology" element={<MethodologyPage />} />
                <Route path="/updates" element={<UpdateHistoryPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AppProvider>
    </MotionConfig>
  );
};

export default App;
