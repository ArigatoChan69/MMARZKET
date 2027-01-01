# Moomoo CLI Capability Discovery

**Audit Date:** 2027-01-01  
**CLI Binary:** `/data/home/.moomoo/bin/moomoo`  
**CLI Version:** `v0.10.0 (linux/amd64)`  
**API Endpoint Observed:** `https://webapi.moomoo.com` (`moomoo check` latency: `159 ms`)  
**Authentication State:** Valid local OAuth2 token (`local quote or trade permission available`); system keyring unavailable in headless sandbox so token file is encrypted using host-derived key.  
**Operational Policy:** Strictly **READ-ONLY** market data queries only. Brokerage account, balance, position, order, deal, simulated trade, and watchlist-mutation commands are **explicitly prohibited** and blocked in `MoomooCliAdapter`.

## Capability Matrix (Verified on `US.AAPL` & `US.NVDA`)

| Capability | Command Tested | Status | JSON Fields Verified | Public Redistribution Policy |
|---|---|---|---|---|
| Connectivity & Auth Check | `moomoo check` | **Available** | Token validity, CN/US API status & latency | Never exported |
| Real-Time / Latest Quotes | `moomoo quote US.AAPL US.NVDA --format json` | **Available** | `last_price`, `open_price`, `high_price`, `low_price`, `prev_close_price`, `volume`, `turnover`, `pre_market`, `after_market`, `overnight`, `data_date`, `sec_status` | **PRIVATE ONLY** — excluded from public export |
| Batch Market Snapshots | `moomoo snapshot US.AAPL --format json` | **Available** (up to 400 symbols/req) | `circular_market_val`, `earning_per_share`, `beta`, `dividend_ttm`, `dividend_ratio_ttm`, `close_price_5day..3year`, `bid_price`, `ask_price` | **PRIVATE ONLY** — excluded from public export |
| Static Symbol Basic Info | `moomoo basicinfo US.AAPL --format json` | **Available** (up to 400 symbols/req) | `code`, `exchange`, `name`, `stock_type`, `listing_date`, `lot_size`, `state`, `suspension` | **PRIVATE ONLY** (use SEC EDGAR submissions for public entity metadata) |
| Company Profile | `moomoo company US.AAPL --format json` | **Available** | `Symbol`, `Company Name`, `Listing Date`, `ISIN`, `Founded`, `CEO`, `Market`, `Employees`, `Fiscal Year` | **PRIVATE ONLY** — excluded from public export |
| Financial Statements | `moomoo financials US.AAPL --statement-type 1\|2\|3 --format json` | **Available** | Income (`1`), Balance Sheet (`2`), Cash Flow (`3`), `accounting_standards`, `auditor_report`, `fiscal_year`, `item_list` with YoY | **PRIVATE ONLY** — SEC EDGAR XBRL (`data.sec.gov`) is primary public-domain source |
| Historical OHLCV K-Lines | `moomoo history-kline US.AAPL --num N --autype 1 --format json` | **Available** | `date`, `open`, `high`, `low`, `close`, `volume`, `turnover`, `change_rate`, `pe_ratio`, forward-adjusted (`autype=1`) | **PRIVATE ONLY** — excluded from public export |
| Corporate Actions | `moomoo corporate-actions US.AAPL --format json` | **Available** | `dividend_list` (`ex_date`, `pub_date`, `dividend_per_share`, `currency`, `statement`) | **PRIVATE ONLY** — excluded from public export |
| Earnings Calendar | `moomoo earnings-calendar --market US --format json` | **Limited / Empty Response** | Returned `{}` for `--market US` on 2027-01-01 (holiday / date-window dependent) | Marked unavailable/optional when empty |
| Analyst Estimates | `moomoo financials-estimate US.AAPL --format json` | **Available** | `future_estimates` & `historical_estimates` (`consensus_mean`, `actual_value`, `num_analysts`, `fiscal_year`, `fiscal_quarter`) | **PRIVATE ONLY** — excluded from public export |
| Earnings History / Moves | `moomoo financials US.AAPL --view earnings-history --format json` | **Available** | `pub_time_str`, `close_price`, `open_price`, `option_iv_crush`, `period_text` | **PRIVATE ONLY** — excluded from public export |
| Company News | `moomoo news-by-security --symbol US.AAPL --format json` | **Available (Restricted)** | Returned localized Chinese third-party article HTML/abstracts | **STRICTLY PROHIBITED FROM PUBLIC EXPORT** (copyrighted third-party news) |
| Stock Screening | `moomoo stock-screen --format json` | **Available** | Paginated market screen items (default query returns HK unless US filter JSON supplied) | **PRIVATE ONLY** |
| Trading Session / Market State | `moomoo market-state US.AAPL --format json` | **Available** | `market_state` (e.g. `AFTER_HOURS_END`), `trade_section`, `time_date`, `traded_seconds` | **PRIVATE ONLY** |
| Valuation Distributions | `moomoo valuation US.AAPL --format json` | **Available** | `market_distribution`, `plate_distribution`, sector peers, median/avg multiples | **PRIVATE ONLY** |
| Research Consensus | `moomoo research US.AAPL --format json` | **Available** | `average`, `highest`, `lowest` target price, `num_of_target_analysts`, `strong_buy`, `hold`, `sell` | **PRIVATE ONLY** |

## Explicitly Prohibited Commands (Never Invoked by MMARZKET)

- `moomoo account`
- `moomoo position`
- `moomoo order`
- `moomoo deal`
- `moomoo sim`
- `moomoo crypto` (trade subcommands)
- `moomoo watchlist` (write/modify subcommands)

## Public-Domain Alternative Used for Public GitHub Pages Snapshots

- **SEC EDGAR (`https://data.sec.gov/`)**: Verified HTTP 200 live access. Provides official US federal public-domain 10-K/10-Q XBRL financial statements (`companyfacts`), entity metadata (`submissions`), SIC codes, filing dates, and accession links.
- **Public Demonstration Market Series**: Because Moomoo brokerage data does not grant public website redistribution rights, `public_export` enforces a strict allowlist that strips all Moomoo-sourced fields when building the public GitHub Pages snapshot and pairs audited SEC EDGAR fundamentals with explicitly labelled `SYNTHETIC_DEMO_MARKET_PRICE` series. In private local mode on the owner's workstation, live Moomoo quotes, snapshots, OHLCV bars, and analyst estimates are persisted in the local gitignored SQLite database (`~/.mmarzket/private.db`).
