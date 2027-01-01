# MMARZKET System Architecture

## Overview

MMARZKET is a **local-first, static-published** Shariah-compliant US equity research platform. Financial ingestion, Shariah screening, fundamental scoring, valuation, technical analysis, risk evaluation, and allowlist validation run deterministically in Rust on the owner's machine. Only validated, licensing-compliant JSON snapshots are exported to the static React/Vite application hosted on GitHub Pages.

## Data Flow & Privacy Boundary

```mermaid
flowchart LR
    SEC["SEC EDGAR XBRL\n(data.sec.gov — Public Domain)"] --> CLI["mmarzket_cli (Rust)"]
    MM["Moomoo CLI\n(Read-Only Local Session)"] --> CLI
    CLI --> DB[("Private Local SQLite\n~/.mmarzket/private.db\nNEVER COMMITTED")]
    CLI --> ENG["Deterministic Rust Engines\nShariah · Fundamental · Valuation\nTechnical · Risk · Backtesting"]
    ENG --> VAL["data_validation\nBounds + Secret/Leak Scanner"]
    VAL --> EXP["public_export\nStrict Allowlist\nStrips Broker Fields"]
    EXP --> SNAP["apps/web/public/data/v1/\nsnapshot.json + ohlcv/*.json"]
    SNAP --> WEB["React + Vite + Tailwind\nGitHub Pages Static Site"]
```

## Four Strict Data Classes

1. **Private Local Research Data** (`PRIVATE_ONLY_RESTRICTED`): Live Moomoo snapshots, OHLCV bars, analyst estimates, and local SQLite cache. Kept strictly outside Git in `~/.mmarzket/private.db`.
2. **Approved Public Research Outputs** (`PUBLIC_DOMAIN_SEC_EDGAR` / `DERIVED_PUBLIC_RESEARCH`): Audited SEC Form 10-K financials, ratios, Piotroski F-Score, Altman Z-Score, DCF fair values, Shariah quantitative ratios, and grounded research summaries.
3. **Synthetic Demonstration Data** (`SYNTHETIC_DEMO_MARKET_PRICE`): Deterministic reference market prices and 260-day OHLCV series used in public static snapshots whenever brokerage market data cannot be publicly redistributed. Always explicitly labelled in UI and JSON.
4. **Browser-Local Personal Preferences**: Personal watchlists, notes, valuation target alerts, MYR Risk Calculator inputs, currency, profile, and theme preferences persisted solely in `localStorage`.
