<p align="center">
  <img src="docs/screenshots/mmarzket-banner.svg" alt="MMARZKET — Shariah-Compliant US Equity Research Platform" width="100%" />
</p>

<p align="center">
  <a href="https://arigatochan69.github.io/MMARZKET/"><img src="https://img.shields.io/badge/Live_Site-arigatochan69.github.io%2FMMARZKET-126B50?style=flat" alt="Live Website" /></a>
  <a href="https://github.com/ArigatoChan69/MMARZKET/actions/workflows/ci.yml"><img src="https://github.com/ArigatoChan69/MMARZKET/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
  <img src="https://img.shields.io/badge/version-0.1.0-141816?style=flat" alt="Version 0.1.0" />
  <img src="https://img.shields.io/badge/Rust-Cargo_Workspace-B7410E?style=flat" alt="Rust" />
  <img src="https://img.shields.io/badge/React_19-TypeScript_Strict-126B50?style=flat" alt="React 19 TypeScript" />
  <img src="https://img.shields.io/badge/License-MIT_(Code_Only)-66716B?style=flat" alt="MIT License" />
</p>

**MMARZKET** is a local-first, static-published Shariah-compliant US equity research platform engineered for a Malaysian investor evaluating long-only US equities across both **Long-Term Investing (1–5 years)** and **Swing Research (2–12 weeks)**. Powered by a deterministic 10-crate **Rust** financial engine and a Swiss-editorial **React + TypeScript** analytical interface, MMARZKET combines live audited **SEC EDGAR Form 10-K XBRL** filings with strict Shariah compliance gating, transparent formula inspection, FCFF DCF valuation, non-repainting technical analysis, and MYR-aware position sizing—with zero automatic trading and zero permanent cloud backend.

> **Live Website:** [https://arigatochan69.github.io/MMARZKET/](https://arigatochan69.github.io/MMARZKET/)

---

## Product Screenshots

### Desktop — Overview (Light & Dark Modes)

| Editorial Light Mode (Default) | Calm Institutional Dark Mode |
|---|---|
| ![Overview Light](docs/screenshots/desktop-overview-light.png) | ![Overview Dark](docs/screenshots/desktop-overview-dark.png) |

### Core Analytical Workbenches

| Virtualized Stock Screener | Stock Research Dossier & Interactive Chart |
|---|---|
| ![Stock Screener](docs/screenshots/desktop-screener.png) | ![Stock Research](docs/screenshots/desktop-stock-research.png) |

| Interactive Valuation Lab (FCFF DCF + Sensitivity) | Shariah Compliance Centre & Risk Calculator |
|---|---|
| ![Valuation Lab](docs/screenshots/desktop-valuation-lab.png) | ![Shariah Centre](docs/screenshots/desktop-shariah-centre.png) |

### Mobile Experience (`390 × 844`)

| Mobile Overview | Mobile Screener (Ticker · Score · MOS · Risk) |
|---|---|
| <img src="docs/screenshots/mobile-overview.png" width="280" alt="Mobile Overview" /> | <img src="docs/screenshots/mobile-screener.png" width="280" alt="Mobile Screener" /> |

---

## System Architecture & Data Pipeline

MMARZKET enforces a hard boundary between **private local brokerage processing** and **approved public static exports**:

```mermaid
flowchart LR
    SEC["SEC EDGAR XBRL\n(data.sec.gov — Public Domain)"] --> CLI["mmarzket_cli (Rust)"]
    MM["Moomoo CLI\n(Read-Only Local Session)"] --> CLI
    CLI --> DB[("Private Local SQLite\n~/.mmarzket/private.db\nNever Committed")]
    CLI --> ENG["Rust Engines\nShariah · Fundamental · Valuation\nTechnical · Risk · Backtesting"]
    ENG --> VAL["data_validation\nBounds & Secret Leak Scanner"]
    VAL --> EXP["public_export\nStrict Allowlist\nStrips Broker Fields"]
    EXP --> SNAP["apps/web/public/data/v1/\nsnapshot.json + ohlcv/*.json"]
    SNAP --> WEB["React 19 + Vite Static App\nGitHub Pages"]
```

### Repository Layout

```text
MMARZKET/
├── apps/web/                 # React 19 + TypeScript strict + Vite + Tailwind CSS v4
│   ├── src/pages/            # All 13 research pages (Overview, Screener, Stock, Valuation, etc.)
│   ├── src/charts/           # TradingView Lightweight Charts & Apache ECharts wrappers
│   └── public/data/v1/       # Versioned, allowlist-validated public JSON snapshots
├── crates/                   # 10-crate Rust financial & data workspace
│   ├── market_data/          # Read-only Moomoo CLI adapter, SEC EDGAR XBRL parser, SQLite store
│   ├── shariah_engine/       # S&P Shariah (36M Avg MCap) & AAOIFI Standard 21 screening
│   ├── fundamental_engine/   # Business Quality, Growth, Piotroski F-Score, Altman Z, Cash Flow, Confidence
│   ├── valuation_engine/     # FCFF DCF, Reverse DCF, EPV, Multiples, Sensitivity Matrix
│   ├── technical_engine/     # Non-repainting MAs, RSI, MACD, ATR, ADX, VWAP, Minervini/VCP setups
│   ├── risk_engine/          # Deduplicated risk penalties (max 40 pts) & critical Shariah overrides
│   ├── backtesting/          # Point-in-time evaluation framework with anti-look-ahead guards
│   ├── data_validation/      # Bounds verification & secret/broker-leak scanner
│   ├── public_export/        # Strict allowlist exporter, diff preview, atomic swap + rollback
│   └── mmarzket_cli/         # Unified `mmarzket` CLI binary
├── config/                   # Versioned scoring weights, sector defaults, universe & allowlist
├── schemas/                  # JSON Schema contract for public snapshots
├── fixtures/                 # Deterministic scoring (ALPHA/NOVA/ORBIT/ZEN) & DCF test fixtures
├── scripts/                  # Cross-platform Linux, PowerShell & Node manual update runners
└── docs/                     # Architecture, methodology, Moomoo capability audit & screenshots
```

---

## Key Features

- **13 Dedicated Research Pages**: Overview, Virtualized Stock Screener (28 configurable columns, sticky ticker column, multi-column sorting, 11 quick presets, CSV export, 4-stock comparison), Stock Research Dossier (with per-metric **Inspect Formula** modal), Interactive Valuation Lab (5Y/10Y DCF + 5×5 WACC/Terminal Growth sensitivity heatmap), Technical Analysis (TradingView candlesticks + Volume Profile), Shariah Centre, Market & Geopolitical Intelligence, Sector Explorer, Watchlists (9 automated Shariah-gated lists + browser-local personal watchlist with JSON import/export), Malaysian MYR/USD Risk & Position Size Calculator, Strategy Lab, Methodology, and Update History.
- **Deterministic Financial Calculations**: All metrics are computed in Rust with verified unit-test fixtures (`ALPHA 88.00/84.00`, `NOVA 78.00/86.50`, `ORBIT 83.75/69.00`, `ZEN 41.75/54.50`; DCF Bear `$59.07`, Base `$86.01`, Bull `$120.41`).
- **Offline-Resilient Static Deployment**: Hosted on GitHub Pages with SPA deep-linking (`404.html` redirect) and self-hosted Geist Sans/Mono fonts—works even when the owner's computer is offline.

---

## Installation & Local Development

### Prerequisites
- **Rust** stable (`rustc` / `cargo`, edition 2021)
- **Node.js 22+** and **pnpm 12+**
- Optional (for owner local private refreshes): authenticated **Moomoo CLI** (`v0.10.0+`, read-only market data only)

```bash
git clone https://github.com/ArigatoChan69/MMARZKET.git
cd MMARZKET
pnpm install

# Run all Rust financial engine unit tests + deterministic fixtures + frontend tests
pnpm test
cargo run --bin mmarzket -- run-fixtures

# Start local development server
pnpm dev
```

---

## Moomoo Integration & Manual Update Workflow

MMARZKET connects to an existing local Moomoo CLI session in **strictly read-only mode**. Brokerage account, position, balance, order, deal, and simulated-trading subcommands are explicitly blocked inside `crates/market_data`. See [`docs/moomoo-capabilities.md`](docs/moomoo-capabilities.md) for the complete audited command matrix.

To manually refresh data and publish a validated snapshot (see [`UPDATE_GUIDE.md`](UPDATE_GUIDE.md) for Linux & Windows PowerShell instructions):

```bash
pnpm refresh                       # Fetch live SEC EDGAR 10-K + private Moomoo snapshots into ~/.mmarzket/private.db
pnpm refresh --symbols AAPL,MSFT   # Targeted symbol refresh
pnpm preview:update                # Review changed companies, Shariah shifts & excluded broker fields
pnpm validate                      # Run schema, score bounds & secret/broker-leak scanner
pnpm publish:snapshot              # Atomically publish to apps/web/public/data/v1 (with rollback)
pnpm build:gh-pages                # Build static site for GitHub Pages
```

---

## Calculation & Shariah Methodology

- **Long-Term Score (1–5Y)**: `clamp(0.25Q + 0.15G + 0.15H + 0.15C + 0.10E + 0.20V - P, 0, 100)`
- **Swing Score (2–12W)**: `clamp(0.15Q + 0.20G + 0.10H + 0.10C + 0.35E + 0.10V - P, 0, 100)`
- **Shariah Screening Profiles**:
  - **S&P Shariah Indices Methodology (Current)**: Business activity screen + Interest-Bearing Debt / 36M Avg Market Cap `< 30%` + Cash & Interest-Bearing Securities / 36M Avg Market Cap `< 30%` + Non-Permissible Revenue `< 5%`.
  - **AAOIFI Standard No. 21**: Evaluated separately using spot market capitalization without mixing thresholds or denominators.
  - Missing evidence produces `UNKNOWN` or `UNDER_REVIEW`—never fabricated compliance. All results are transparently tagged `INDEPENDENT_CALCULATION`.

---

## Data Licensing, Backtesting & Security Limitations

- **Market Data Licensing**: Audited financial statements are sourced live from **US SEC EDGAR (`data.sec.gov`)** public-domain Form 10-K XBRL filings. Because Moomoo brokerage access does not grant public website redistribution rights, raw broker quotes, OHLCV bars, analyst feeds, and third-party news are kept exclusively in `~/.mmarzket/private.db` and stripped by `crates/public_export`. The public GitHub Pages site uses explicitly labelled **Synthetic Reference Market Prices** anchored to SEC fundamentals.
- **Backtesting Honesty**: The Strategy Lab displays `INSUFFICIENT DATA FOR VALIDATED BACKTEST` until a survivorship-bias-free delisted US security archive and historical point-in-time Shariah constituent history are connected. MMARZKET never fabricates backtest equity curves.
- **Security**: No credentials, tokens, private SQLite databases, or broker fetches ever enter Git or GitHub Actions. See [`SECURITY.md`](SECURITY.md).

---

## Roadmap

- [ ] Integrate authorized third-party Shariah certification feed alongside independent SEC 10-K calculations
- [ ] Add Form 10-Q quarterly XBRL parsing for TTM fundamentals
- [ ] Connect survivorship-bias-free historical delisted dataset to unlock validated walk-forward Strategy Lab metrics
- [ ] Expand curated US equity coverage beyond the initial 33-company multi-sector universe

---

## Contributing & License

Contributions are welcome—see [`CONTRIBUTING.md`](CONTRIBUTING.md). Original source code is licensed under the [MIT License](LICENSE), which covers code only and does not grant rights to third-party financial market data.

---

## Financial Research Disclaimer

MMARZKET is an educational and personal equity research tool. It is strictly **long-only** and **research-only**, does not provide investment advice, does not issue formal Shariah board certification, and does not execute trades. All investment decisions remain the sole responsibility of the user.
