# MMARZKET Manual Update Guide

MMARZKET uses a **local-first, manual-update** architecture. There is no paid server, no permanent cloud backend, and no scheduled brokerage polling. The public GitHub Pages site stays online 24/7 using the latest approved static snapshot.

## Quick Commands

| Action | Command |
|---|---|
| Check Moomoo CLI & SEC EDGAR connectivity | `cargo run --bin mmarzket -- check-providers` |
| Refresh full universe into private local SQLite | `pnpm refresh` |
| Refresh specific tickers only | `pnpm refresh --symbols AAPL,MSFT,NVDA` |
| Refresh Quality/Growth watchlist subset | `pnpm refresh --watchlist` |
| Verify grounded research summaries | `pnpm research` |
| Inspect publication preview diff & excluded fields | `pnpm preview:update` |
| Validate schema, score bounds & zero secret leaks | `pnpm validate` |
| Atomically publish staged snapshot to `apps/web/public/data/v1` | `pnpm publish:snapshot` |
| Build static site for GitHub Pages | `pnpm build:gh-pages` |
| Run pre-deploy validation & build check | `pnpm deploy` |

## Step-by-Step Routine (Linux / macOS)

```bash
# 1. Refresh private local SQLite (~/.mmarzket/private.db) and stage preview
./scripts/update-mmarzket.sh

# 2. Review the preview diff (new/removed companies, Shariah shifts, excluded restricted fields)
# 3. When satisfied, publish atomically and build
./scripts/update-mmarzket.sh --publish

# 4. Inspect git status and push approved public snapshot
git status
git add apps/web/public/data/v1
git commit -m "data: publish validated research snapshot"
git push origin main
```

## Step-by-Step Routine (Windows PowerShell)

```powershell
# 1. Refresh & preview
.\scripts\update-mmarzket.ps1

# 2. Publish validated snapshot & build
.\scripts\update-mmarzket.ps1 -Publish
```

## Safety & Rollback Guarantees

- **Private vs. Public Separation**: Raw Moomoo quotes, snapshots, OHLCV bars, and news remain strictly inside `~/.mmarzket/private.db` (outside this repository). `public_export` strips all restricted fields before staging.
- **Atomic Snapshot Swap**: `pnpm publish:snapshot` writes to a staging directory first, runs a final secret/leak scan, and swaps `apps/web/public/data/v1` atomically with automatic rollback if anything fails.
- **Offline Resilience**: Once pushed to `main`, GitHub Actions deploys the static build to GitHub Pages; the site continues working when your computer is turned off.
