# Contributing to MMARZKET

Thank you for your interest in MMARZKET.

## Development Setup

1. Install **Rust** (stable, edition 2021) and **Node.js 22+** with **pnpm 12+**.
2. Clone the repository and install web dependencies:
   ```bash
   pnpm install
   ```
3. Run all Rust financial engine unit tests:
   ```bash
   pnpm test:rust
   ```
4. Start the local frontend dev server:
   ```bash
   pnpm dev
   ```

## Contribution Guidelines

- **Deterministic Calculations**: All financial formulas live in `crates/*` and must include deterministic unit tests with edge cases (zero denominators, negative cash flows, missing data, splits).
- **No Fabricated Data**: Never invent financial figures, backtest equity curves, or unsupported Shariah certifications.
- **Data Licensing**: Never commit raw broker responses, copyrighted news articles, or private account data.
- **Design Discipline**: Follow the Swiss editorial financial workstation aesthetic in `apps/web/src/styles/` and verify changes in both light and dark modes across desktop and mobile viewports.
