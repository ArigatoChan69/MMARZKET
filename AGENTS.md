# AGENTS.md — MMARZKET Engineering Context

## Project Identity
- **Name**: MMARZKET (`v0.1.0`)
- **Purpose**: Shariah-Compliant US Equity Research Platform for a Malaysian investor (long-only, research-only).
- **Repository**: `/data/workspace/MMARZKET` -> `https://github.com/ArigatoChan69/MMARZKET`
- **Pages URL**: `https://ArigatoChan69.github.io/MMARZKET/`

## Hard Safety Boundaries
- Strictly read-only & research-only. Never invoke Moomoo trading/account/order/position/deal/sim commands.
- Never commit private databases, OAuth tokens, raw broker JSON, or copyrighted news feeds.
- Keep `public_export` allowlist strict: public GitHub Pages snapshots contain only `PUBLIC_DOMAIN_SEC_EDGAR` fundamentals + derived transparent calculations + explicitly labelled `SYNTHETIC_DEMO_MARKET_PRICE` series where broker redistribution is restricted.
- Never alter other repositories, `marzuki.win`, or Cloudflare configurations.

## Workspace Layout
- `crates/`: Rust Cargo workspace (10 crates: `market_data`, `shariah_engine`, `fundamental_engine`, `valuation_engine`, `technical_engine`, `risk_engine`, `backtesting`, `data_validation`, `public_export`, `mmarzket_cli`)
- `apps/web/`: React 19 + TypeScript strict + Vite + Tailwind CSS v4 + TanStack Table/Virtual + TradingView Lightweight Charts + Apache ECharts + Motion + Zod
- `config/`: Versioned JSON scoring weights, sector models, Shariah profiles, universe config, publication allowlist
- `schemas/`: JSON Schema contracts for public snapshots
- `fixtures/`: Deterministic scoring & DCF test fixtures
- `scripts/`: Cross-platform Linux/PowerShell/Node manual workflow wrappers
