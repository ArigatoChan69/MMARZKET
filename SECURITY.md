# Security Policy — MMARZKET

## Core Security & Privacy Principles

1. **Read-Only Research Platform**: MMARZKET never executes trades, places orders (live or paper), accesses brokerage account balances/holdings/IDs, or requests trading permissions.
2. **Strict Private vs. Public Data Boundary**:
   - Private SQLite databases (`~/.mmarzket/private.db`), Moomoo OAuth tokens (`~/.moomoo/token.json`), `.env` files, and raw broker API responses MUST NEVER be committed to Git.
   - All public website JSON snapshots pass through `crates/public_export` using a strict field allowlist and `crates/data_validation` secret/PII/broker-leak scanning before export.
3. **No Secrets in GitHub Actions**: GitHub Actions workflows only run static typecheck, lint, Rust unit tests, schema validation, build, and static GitHub Pages deployment. No brokerage credentials or scheduled broker fetches exist in CI.
4. **Browser-Local Personal Preferences**: Personal watchlists, MYR capital inputs in the Risk Calculator, notes, and UI preferences remain strictly in `localStorage` and are never transmitted or synchronized to the repository.

## Reporting a Vulnerability

If you discover a potential secret leak, data-licensing violation, or security issue, please open a private security advisory on GitHub or contact the repository owner directly.
