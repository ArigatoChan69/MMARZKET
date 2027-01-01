# Changelog

All notable changes to **MMARZKET** will be documented in this file.
This project adheres to [Semantic Versioning](https://semver.org/).

## [0.1.0] - 2027-01-01

### Added
- **Rust Financial Engine Workspace (`crates/*`)**:
  - `market_data`: Read-only Moomoo CLI adapter (blocking all brokerage trading/account commands), live SEC EDGAR XBRL Form 10-K parser (`data.sec.gov`), private local SQLite store, and deterministic public-safe synthetic market series generator.
  - `shariah_engine`: Multi-profile quantitative Shariah compliance engine supporting S&P Shariah Indices Methodology (36-month avg market cap denominator) and AAOIFI Standard No. 21 separately, with explicit `INDEPENDENT_CALCULATION` labelling, dividend purification notes, and `UNKNOWN`/`UNDER_REVIEW` handling for missing evidence.
  - `fundamental_engine`: Independent Long-Term (1–5Y) and Swing (2–12W) scoring profiles, Business Quality (ROIC, ROIC-WACC, Gross Profit/Assets, Moat, Management), Growth (with safe CAGR handling), Financial Health (complete 9-component Piotroski F-Score, Altman Z-Score, share dilution bands), Cash Flow Quality, Earnings Momentum, sector percentile blending (60/40), and Data Confidence Engine.
  - `valuation_engine`: FCFF Discounted Cash Flow (Bear/Base/Bull), Reverse DCF, Earnings Power Value, Historical & Comparable multiples, Margin of Safety vs. Potential Upside, 10%–40% entry ladder, and 5×5 WACC × Terminal Growth sensitivity matrix.
  - `technical_engine`: Non-repainting daily indicators (SMA 20/50/100/150/200, EMA 9/20/21/50, RSI 14, MACD, ATR 14, ADX 14, Bollinger Bands, OBV, Anchored VWAP, Volume Profile) and rule-based Minervini, MA Pullback, RS Leadership, and experimental VCP setups.
  - `risk_engine`: Deduplicated risk penalties capped at 40 points with critical Shariah/data overrides.
  - `backtesting`: Point-in-time evaluation framework enforcing `filed_date <= signal_date` and honest `INSUFFICIENT DATA FOR VALIDATED BACKTEST` gating when survivorship-free delisted archives are unavailable.
  - `data_validation` & `public_export`: Strict public redistribution allowlist, secret/token/broker-leak scanner, publication preview diffing, and atomic snapshot publishing with rollback.
- **Web Application (`apps/web`)**:
  - React 19 + strict TypeScript + Vite + Tailwind CSS v4 + self-hosted Geist Sans/Mono Swiss editorial workstation in Light and Dark themes.
  - All 13 research pages: Overview, Stock Screener (TanStack Table + Virtual + CSV export + 4-stock comparison), Stock Research Dossier (with TradingView Lightweight Charts, Apache ECharts, and per-metric Formula Inspector), Valuation Lab, Technical Analysis, Shariah Centre, Market Intelligence, Sector Explorer, Watchlist (9 automated + browser-local personal list with JSON import/export), Risk Calculator (MYR/USD), Strategy Lab, Methodology, and Update History.
- **Manual Workflow & CI/CD**:
  - Cross-platform Linux/PowerShell/Node update commands (`pnpm refresh`, `pnpm preview:update`, `pnpm publish:snapshot`, `pnpm validate`, `pnpm deploy`).
  - GitHub Actions CI and GitHub Pages static deployment workflows.
