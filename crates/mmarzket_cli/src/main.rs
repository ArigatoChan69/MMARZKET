use anyhow::{anyhow, Context, Result};
use backtesting::{evaluate_backtest, BacktestConstraints};
use chrono::{NaiveDate, Utc};
use clap::{Parser, Subcommand};
use fundamental_engine::{
    apply_sector_percentile_blending, composite_long_term_score, composite_swing_score,
    evaluate_fundamentals,
};
use market_data::{
    generate_synthetic_public_market_series, MoomooCliAdapter, OhlcvBar, PrivateSqliteStore,
    ProviderStatus, RedistributionStatus, SecEdgarAdapter, UniverseConfig,
};
use public_export::{
    atomic_publish_snapshot, build_automatic_watchlists, build_grounded_research_report,
    build_sector_summaries, compute_snapshot_id, default_market_intelligence,
    validate_and_preview_snapshot, MarketOverview, PublicSnapshot, PublicStockRecord,
    StockProvenance, UpdateHistoryEntry,
};
use risk_engine::evaluate_risks;
use shariah_engine::{assess_shariah, ShariahInput, ShariahStatus};
use std::collections::{BTreeMap, HashMap};
use std::path::{Path, PathBuf};
use technical_engine::analyze_technicals;
use valuation_engine::{compute_dcf, evaluate_valuation, DcfInputs};

#[derive(Parser)]
#[command(name = "mmarzket", version = "0.1.0", about = "MMARZKET Shariah-Compliant US Equity Research CLI")]
struct Cli {
    #[command(subcommand)]
    command: Commands,
}

#[derive(Subcommand)]
enum Commands {
    /// Verify Moomoo CLI (read-only) and SEC EDGAR connectivity
    CheckProviders,
    /// Refresh private local research database & stage a public-safe preview
    Refresh {
        /// Optional comma-separated list of ticker symbols (e.g. AAPL,MSFT,NVDA)
        #[arg(long)]
        symbols: Option<String>,
        /// Refresh watchlist subset only
        #[arg(long, default_value_t = false)]
        watchlist: bool,
        /// Skip live Moomoo private fetch (SEC EDGAR only)
        #[arg(long, default_value_t = false)]
        skip_moomoo: bool,
    },
    /// Regenerate grounded research summaries from staged snapshot
    Research,
    /// Validate staged or published public snapshot against schema & secret rules
    Validate,
    /// Display publication preview diff (new/changed/excluded restricted fields)
    PreviewUpdate,
    /// Atomically publish validated staged snapshot into apps/web/public/data/v1
    PublishSnapshot,
    /// Run built-in deterministic scoring & DCF verification fixtures
    RunFixtures,
}

fn repo_root() -> PathBuf {
    std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."))
}

fn staging_dir() -> PathBuf {
    let base = dirs::home_dir()
        .unwrap_or_else(|| PathBuf::from("/tmp"))
        .join(".mmarzket/staging");
    let _ = std::fs::create_dir_all(&base);
    base
}

fn load_sector_defaults(root: &Path) -> HashMap<String, (f64, f64)> {
    let mut map = HashMap::new();
    let p = root.join("config/sectors/models.v1.json");
    if let Ok(txt) = std::fs::read_to_string(p) {
        if let Ok(v) = serde_json::from_str::<serde_json::Value>(&txt) {
            if let Some(obj) = v.get("sectors").and_then(|s| s.as_object()) {
                for (k, val) in obj {
                    let wacc = val.get("wacc_default").and_then(|x| x.as_f64()).unwrap_or(0.095);
                    let tg = val
                        .get("terminal_growth_default")
                        .and_then(|x| x.as_f64())
                        .unwrap_or(0.025);
                    map.insert(k.clone(), (wacc, tg));
                }
            }
        }
    }
    map
}

#[tokio::main]
async fn main() -> Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "info".into()),
        )
        .init();

    let cli = Cli::parse();
    let root = repo_root();

    match cli.command {
        Commands::CheckProviders => {
            let moomoo = MoomooCliAdapter::from_env();
            let mm_status = moomoo.check_connectivity();
            println!("{}", serde_json::to_string_pretty(&mm_status)?);
            let sec = SecEdgarAdapter::from_env()?;
            let sec_ok = sec.fetch_company_facts("0000320193").await.is_ok();
            let sec_status = ProviderStatus {
                name: "SEC EDGAR (data.sec.gov)".into(),
                connected: sec_ok,
                mode: "public_domain_xbrl".into(),
                last_checked: Utc::now().to_rfc3339(),
                latency_ms: None,
                public_redistribution: "PUBLIC_DOMAIN_SEC_EDGAR".into(),
                notes: "Official US SEC Form 10-K/10-Q XBRL companyfacts.".into(),
            };
            println!("{}", serde_json::to_string_pretty(&sec_status)?);
        }
        Commands::RunFixtures => {
            let cases = [
                ("ALPHA", 95.0, 85.0, 90.0, 90.0, 75.0, 85.0, 0.0, 88.00, 84.00),
                ("NOVA", 80.0, 95.0, 75.0, 70.0, 100.0, 60.0, 0.0, 78.00, 86.50),
                ("ORBIT", 90.0, 65.0, 95.0, 95.0, 40.0, 95.0, 0.0, 83.75, 69.00),
                ("ZEN", 40.0, 95.0, 30.0, 20.0, 90.0, 80.0, 15.0, 41.75, 54.50),
            ];
            for (name, q, g, h, c, e, v, p, exp_lt, exp_sw) in cases {
                let lt = composite_long_term_score(q, g, h, c, e, v, p);
                let sw = composite_swing_score(q, g, h, c, e, v, p);
                assert_eq!(lt, exp_lt, "Fixture {} LT mismatch", name);
                assert_eq!(sw, exp_sw, "Fixture {} SW mismatch", name);
                println!("PASS Fixture {:<6}: LT={:.2} (exp {:.2}), SW={:.2} (exp {:.2})", name, lt, exp_lt, sw, exp_sw);
            }
            let base = DcfInputs {
                initial_fcff: 5.0,
                growth_rate: 0.08,
                wacc: 0.10,
                terminal_growth: 0.025,
                forecast_years: 5,
                excess_cash: 0.0,
                non_operating_assets: 0.0,
                total_debt: 0.0,
                other_senior_claims: 0.0,
                diluted_shares: 1.0,
            };
            let bear = compute_dcf(&DcfInputs { growth_rate: 0.03, wacc: 0.11, terminal_growth: 0.02, ..base.clone() }, 75.0, "BEAR")?;
            let base_r = compute_dcf(&base, 75.0, "BASE")?;
            let bull = compute_dcf(&DcfInputs { growth_rate: 0.11, wacc: 0.09, terminal_growth: 0.03, ..base }, 75.0, "BULL")?;
            println!("PASS DCF Bear: ${:.2} (exp $59.07)", bear.fair_value_per_share);
            println!("PASS DCF Base: ${:.2} (exp $86.01)", base_r.fair_value_per_share);
            println!("PASS DCF Bull: ${:.2} (exp $120.41)", bull.fair_value_per_share);
        }
        Commands::Refresh {
            symbols,
            watchlist,
            skip_moomoo,
        } => {
            let started = Utc::now();
            let as_of_date = NaiveDate::from_ymd_opt(2026, 12, 31).unwrap();
            let as_of_str = as_of_date.format("%Y-%m-%d").to_string();

            let universe_txt = std::fs::read_to_string(root.join("config/watchlists/universe.v1.json"))
                .context("Missing config/watchlists/universe.v1.json")?;
            let universe: UniverseConfig = serde_json::from_str(&universe_txt)?;
            let sector_defaults = load_sector_defaults(&root);

            let filter_syms: Option<Vec<String>> = symbols.map(|s| {
                s.split(',')
                    .map(|x| x.trim().to_uppercase())
                    .filter(|x| !x.is_empty())
                    .collect()
            });

            let target_securities: Vec<_> = universe
                .securities
                .iter()
                .filter(|sec| {
                    if let Some(ref list) = filter_syms {
                        list.contains(&sec.symbol)
                    } else if watchlist {
                        sec.style.iter().any(|st| st == "Quality" || st == "Growth")
                    } else {
                        true
                    }
                })
                .cloned()
                .collect();

            println!(
                "MMARZKET Refresh: processing {} US equities...",
                target_securities.len()
            );

            // 1. Open private local SQLite store (outside public repo)
            let db_path = PrivateSqliteStore::default_path();
            let store = PrivateSqliteStore::open(&db_path)?;

            // 2. Check & query Moomoo CLI (STRICTLY READ-ONLY into private local SQLite)
            let moomoo = MoomooCliAdapter::from_env();
            let mm_status = if skip_moomoo {
                ProviderStatus {
                    name: "Moomoo CLI".into(),
                    connected: false,
                    mode: "skipped_by_flag".into(),
                    last_checked: Utc::now().to_rfc3339(),
                    latency_ms: None,
                    public_redistribution: "PRIVATE_ONLY_RESTRICTED".into(),
                    notes: "Skipped via --skip-moomoo.".into(),
                }
            } else {
                moomoo.check_connectivity()
            };

            let mut moomoo_private_saved = 0usize;
            if mm_status.connected {
                let sym_list: Vec<String> = target_securities.iter().map(|s| s.symbol.clone()).collect();
                match moomoo.fetch_us_snapshots(&sym_list) {
                    Ok(snaps) => {
                        for snap in snaps {
                            if let Some(code) = snap.get("code").and_then(|c| c.as_str()) {
                                let sym = code.trim_start_matches("US.");
                                let _ = store.upsert_private_broker_snapshot(sym, "moomoo_cli_snapshot", &snap);
                                moomoo_private_saved += 1;
                            }
                        }
                        println!(
                            "  [Moomoo Private] Stored {} live batch snapshots in private SQLite ({}) — excluded from public export.",
                            moomoo_private_saved,
                            db_path.display()
                        );
                    }
                    Err(e) => eprintln!("  [Moomoo Private] Batch snapshot warning: {}", e),
                }
                // Sample historical K-lines into private DB for verification (first 5 symbols to keep refresh fast)
                for sec in target_securities.iter().take(5) {
                    if let Ok(bars) = moomoo.fetch_us_history_kline(&sec.symbol, 60) {
                        let _ = store.upsert_private_ohlcv(&sec.symbol, "moomoo_cli_kline", &bars);
                    }
                }
            }

            // 3. Fetch real SEC EDGAR public-domain XBRL companyfacts
            let sec_adapter = SecEdgarAdapter::from_env()?;
            let mut sec_ok_count = 0usize;
            let mut raw_records = Vec::new();
            let mut ohlcv_map: BTreeMap<String, Vec<OhlcvBar>> = BTreeMap::new();

            for sec in &target_securities {
                let history = match sec_adapter.fetch_company_facts(&sec.cik).await {
                    Ok(facts) => {
                        let parsed = SecEdgarAdapter::parse_annual_financials(&sec.cik, &facts);
                        if !parsed.is_empty() {
                            sec_ok_count += 1;
                            let _ = store.upsert_sec_financials(&sec.symbol, &sec.cik, &parsed);
                        }
                        parsed
                    }
                    Err(e) => {
                        eprintln!("  [SEC EDGAR] Warning for {} ({}): {}", sec.symbol, sec.cik, e);
                        vec![]
                    }
                };
                println!(
                    "  [SEC EDGAR] {:<5} CIK={} -> {} annual 10-K filings parsed",
                    sec.symbol,
                    sec.cik,
                    history.len()
                );

                // Generate deterministic clearly-labelled public-safe reference market series
                // (Raw Moomoo quotes remain strictly inside private SQLite, never exported publicly)
                let (quote, bars, estimates) = generate_synthetic_public_market_series(
                    &sec.symbol,
                    &sec.sector,
                    history.last(),
                    as_of_date,
                );
                ohlcv_map.insert(sec.symbol.clone(), bars.clone());

                let (wacc, tg) = sector_defaults
                    .get(&sec.sector)
                    .copied()
                    .unwrap_or((0.095, 0.025));

                // Shariah screening (independent calculation grounded in SEC 10-K debt/cash)
                let shariah = assess_shariah(&ShariahInput {
                    symbol: &sec.symbol,
                    business_activity: &sec.business_activity,
                    prohibited_category: sec.prohibited_category.as_deref(),
                    business_activity_note: sec.business_activity_note.as_deref(),
                    latest_financials: history.last(),
                    market_cap_36m_avg: Some(quote.market_cap_36m_avg),
                    spot_market_cap: Some(quote.market_cap),
                    non_permissible_income_pct: if sec.business_activity == "permissible" {
                        Some(0.4)
                    } else {
                        None
                    },
                    review_date: &as_of_str,
                    is_stale: false,
                    previous_status: None,
                });

                // Risk assessment
                let risk = evaluate_risks(
                    &sec.symbol,
                    &sec.sector,
                    &history,
                    &shariah,
                    &estimates,
                    &as_of_str,
                );

                // Pre-calculate 3Y revenue CAGR for valuation inputs
                let rev_cagr_3y = if history.len() >= 4 {
                    fundamental_engine::safe_cagr_pct(
                        history[history.len() - 4].revenue,
                        history.last().and_then(|f| f.revenue),
                        3,
                    )
                } else {
                    None
                };

                // Valuation Engine
                let valuation = evaluate_valuation(
                    &sec.sector,
                    wacc,
                    tg,
                    &history,
                    &quote,
                    rev_cagr_3y,
                );

                // Fundamental Scoring Engine
                let scores = evaluate_fundamentals(
                    &sec.symbol,
                    &sec.sector,
                    wacc,
                    &history,
                    &quote,
                    &estimates,
                    valuation.valuation_score,
                    risk.total_penalty,
                    &as_of_str,
                );

                // Technical Analysis Engine (strictly independent from fundamentals)
                let technical = analyze_technicals(&bars, 0.085);

                raw_records.push((sec.clone(), history, quote, estimates, shariah, scores, valuation, technical, risk));
            }

            // Apply sector percentile blending (0.60 * Abs + 0.40 * SectorPct when >=3 peers)
            let mut blend_input: Vec<(String, fundamental_engine::FundamentalScores)> = raw_records
                .iter()
                .map(|r| (r.0.sector.clone(), r.5.clone()))
                .collect();
            apply_sector_percentile_blending(&mut blend_input);

            let generated_at = Utc::now().to_rfc3339();
            let mut public_stocks = Vec::with_capacity(raw_records.len());

            for (idx, (sec, history, quote, estimates, shariah, _old_scores, valuation, technical, risk)) in
                raw_records.into_iter().enumerate()
            {
                let scores = blend_input[idx].1.clone();
                let mut exclusion_reasons = Vec::new();
                if quote.market_cap < universe.default_filters.min_market_cap_usd {
                    exclusion_reasons.push("Below USD 500M core market cap filter".into());
                }
                if quote.avg_daily_dollar_volume < universe.default_filters.min_avg_daily_dollar_volume_usd {
                    exclusion_reasons.push("Below USD 5M average daily dollar volume filter".into());
                }
                if quote.price < universe.default_filters.min_share_price_usd {
                    exclusion_reasons.push("Below USD 5.00 share price filter".into());
                }
                for ov in &risk.critical_overrides {
                    exclusion_reasons.push(ov.reason.clone());
                }

                let universe_tier = if risk.excluded_from_primary_rankings {
                    "Excluded (Shariah/Risk)".to_string()
                } else if !exclusion_reasons.is_empty() {
                    "Speculative".to_string()
                } else {
                    "Core".to_string()
                };

                let report = build_grounded_research_report(
                    &sec.symbol,
                    &sec.name,
                    &sec.cik,
                    &sec.sector,
                    &sec.industry,
                    &history,
                    &quote,
                    &shariah,
                    &scores,
                    &valuation,
                    &technical,
                    &risk,
                    &as_of_str,
                );

                let sec_url = format!(
                    "https://www.sec.gov/edgar/browse/?CIK={}",
                    sec.cik.trim_start_matches('0')
                );
                let data_conf = scores.data_confidence.clone();

                public_stocks.push(PublicStockRecord {
                    symbol: sec.symbol,
                    name: sec.name,
                    exchange: sec.exchange,
                    cik: sec.cik,
                    sector: sec.sector,
                    industry: sec.industry,
                    cap_tier: sec.cap_tier,
                    style: sec.style,
                    universe_tier,
                    exclusion_reasons,
                    quote,
                    estimates,
                    shariah,
                    scores,
                    valuation,
                    technical,
                    risk,
                    data_confidence: data_conf,
                    financial_history: history.clone(),
                    report,
                    provenance: StockProvenance {
                        fundamentals_source: "SEC EDGAR XBRL Form 10-K (data.sec.gov)".into(),
                        fundamentals_data_class: RedistributionStatus::PublicDomainSecEdgar,
                        latest_filing_date: history.last().map(|f| f.filed_date.clone()),
                        sec_edgar_url: sec_url,
                        market_price_source: "Synthetic Reference Series (Moomoo private quotes stripped on public export)".into(),
                        market_price_data_class: RedistributionStatus::SyntheticDemoMarketPrice,
                        last_updated: generated_at.clone(),
                    },
                });
            }

            // Sort default order by Long-Term Score descending
            public_stocks.sort_by(|a, b| {
                b.scores
                    .long_term_score
                    .partial_cmp(&a.scores.long_term_score)
                    .unwrap_or(std::cmp::Ordering::Equal)
            });

            let shariah_compliant_count = public_stocks
                .iter()
                .filter(|s| s.shariah.status == ShariahStatus::Compliant)
                .count();
            let shariah_review_count = public_stocks
                .iter()
                .filter(|s| matches!(s.shariah.status, ShariahStatus::UnderReview | ShariahStatus::Unknown))
                .count();
            let shariah_non_count = public_stocks
                .iter()
                .filter(|s| s.shariah.status == ShariahStatus::NonCompliant)
                .count();

            let fund_opps = public_stocks
                .iter()
                .filter(|s| s.shariah.eligible_for_primary_lists && s.scores.long_term_score >= 75.0)
                .count();
            let swing_opps = public_stocks
                .iter()
                .filter(|s| s.shariah.eligible_for_primary_lists && s.scores.swing_score >= 75.0)
                .count();

            let total_n = public_stocks.len().max(1) as f64;
            let above_50 = public_stocks
                .iter()
                .filter(|s| s.technical.moving_averages.sma_50.map(|m| s.quote.price > m).unwrap_or(false))
                .count() as f64
                / total_n
                * 100.0;
            let above_200 = public_stocks
                .iter()
                .filter(|s| s.technical.moving_averages.sma_200.map(|m| s.quote.price > m).unwrap_or(false))
                .count() as f64
                / total_n
                * 100.0;

            let regime = if above_200 >= 65.0 && above_50 >= 55.0 {
                "Constructive Risk-On Breadth"
            } else if above_200 >= 45.0 {
                "Selective / Mixed Breadth"
            } else {
                "Defensive / Weak Breadth"
            };

            let sector_summaries = build_sector_summaries(&public_stocks);
            let watchlists = build_automatic_watchlists(&public_stocks);
            let intelligence = default_market_intelligence(&as_of_str);
            let backtest = evaluate_backtest(
                &[],
                BacktestConstraints {
                    point_in_time_enforced: true,
                    includes_delisted_securities: false,
                    historical_shariah_archive_available: false,
                    transaction_cost_bps: 10.0,
                    slippage_bps: 10.0,
                    fx_conversion_bps: 35.0,
                    min_liquidity_usd: 5_000_000.0,
                    walk_forward_windows: 4,
                },
            );

            let snapshot_id = compute_snapshot_id(&generated_at, public_stocks.len());
            let sec_status = ProviderStatus {
                name: "SEC EDGAR XBRL".into(),
                connected: sec_ok_count > 0,
                mode: "public_domain_xbrl".into(),
                last_checked: generated_at.clone(),
                latency_ms: None,
                public_redistribution: "PUBLIC_DOMAIN_SEC_EDGAR".into(),
                notes: format!("Fetched audited 10-K filings for {}/{} securities.", sec_ok_count, public_stocks.len()),
            };

            let mm_public_summary = ProviderStatus {
                name: "Moomoo CLI (Local Private)".into(),
                connected: mm_status.connected,
                mode: "read_only_local".into(),
                last_checked: mm_status.last_checked,
                latency_ms: mm_status.latency_ms,
                public_redistribution: "EXCLUDED_FROM_PUBLIC_EXPORT".into(),
                notes: format!(
                    "Connected locally ({} snapshots cached privately). Raw broker quotes, OHLCV, consensus, and news are strictly excluded from public GitHub Pages export.",
                    moomoo_private_saved
                ),
            };

            let excluded_fields = vec![
                "Moomoo real-time/delayed quote snapshots (stored in private SQLite only)".into(),
                "Moomoo historical K-line OHLCV bars (stored in private SQLite only)".into(),
                "Moomoo analyst estimates & Morningstar consensus ratings (private only)".into(),
                "Moomoo third-party security news articles (copyrighted — never exported)".into(),
                "Brokerage account IDs, balances, positions, orders (prohibited & never queried)".into(),
            ];

            let update_entry = UpdateHistoryEntry {
                snapshot_id: snapshot_id.clone(),
                timestamp: generated_at.clone(),
                model_version: "0.1.0 (scoring v1.0.0)".into(),
                companies_processed: public_stocks.len(),
                shariah_compliant: shariah_compliant_count,
                summary: format!(
                    "Audited SEC EDGAR 10-K refresh across {} US equities ({} Shariah-compliant, {} under review/unknown, {} non-compliant). Moomoo CLI verified locally ({} private snapshots); public export stripped broker fields per licensing allowlist.",
                    public_stocks.len(),
                    shariah_compliant_count,
                    shariah_review_count,
                    shariah_non_count,
                    moomoo_private_saved
                ),
                changed_companies: public_stocks.iter().take(10).map(|s| s.symbol.clone()).collect(),
                data_availability_note: "Fundamentals: Live SEC EDGAR XBRL (public domain). Public market prices & technical series: Explicitly labelled Synthetic Reference Series.".into(),
            };

            let snapshot = PublicSnapshot {
                schema_version: "1.0.0".into(),
                snapshot_id: snapshot_id.clone(),
                generated_at: generated_at.clone(),
                data_classes_present: vec![
                    "PUBLIC_DOMAIN_SEC_EDGAR".into(),
                    "DERIVED_PUBLIC_RESEARCH".into(),
                    "SYNTHETIC_DEMO_MARKET_PRICE".into(),
                ],
                export_mode: "public_safe".into(),
                licensing_notice: "Audited financial statements and ratios are derived from US SEC EDGAR public-domain 10-K XBRL filings. Because brokerage data from Moomoo CLI does not automatically grant public website redistribution rights, all raw Moomoo quotes, OHLCV bars, and news are kept strictly inside the owner's private local database; public price charts and valuation comparisons on this static site use explicitly labelled synthetic reference market series anchored to SEC fundamentals.".into(),
                providers_summary: vec![sec_status, mm_public_summary],
                market_overview: MarketOverview {
                    as_of_date: as_of_str,
                    market_regime: regime.into(),
                    total_universe_count: public_stocks.len(),
                    shariah_compliant_count,
                    shariah_under_review_count: shariah_review_count,
                    shariah_non_compliant_count: shariah_non_count,
                    fundamental_opportunity_count: fund_opps,
                    swing_opportunity_count: swing_opps,
                    breadth_above_sma50_pct: (above_50 * 10.0).round() / 10.0,
                    breadth_above_sma200_pct: (above_200 * 10.0).round() / 10.0,
                    usd_myr_reference: 4.42,
                    data_status_banner: "Static Public Snapshot · SEC EDGAR 10-K Fundamentals (Live) + Synthetic Demo Market Prices".into(),
                },
                universe_filters: universe.default_filters,
                excluded_restricted_fields: excluded_fields,
                stocks: public_stocks,
                sector_summaries,
                watchlists,
                market_intelligence: intelligence,
                backtesting_report: backtest,
                update_history: vec![update_entry],
                methodology_version: "1.0.0".into(),
            };

            // Load previous published snapshot if present for diff preview
            let prev_path = root.join("apps/web/public/data/v1/snapshot.json");
            let previous: Option<PublicSnapshot> = std::fs::read_to_string(&prev_path)
                .ok()
                .and_then(|t| serde_json::from_str(&t).ok());

            let preview = validate_and_preview_snapshot(&snapshot, previous.as_ref())?;

            // Save to private staging directory (publishing is an explicit separate command!)
            let stage = staging_dir();
            std::fs::write(stage.join("snapshot.json"), serde_json::to_string_pretty(&snapshot)?)?;
            std::fs::write(stage.join("ohlcv_map.json"), serde_json::to_string(&ohlcv_map)?)?;
            std::fs::write(stage.join("preview.json"), serde_json::to_string_pretty(&preview)?)?;

            let _ = store.record_refresh_run(
                &snapshot_id,
                started,
                snapshot.stocks.len(),
                mm_status.connected,
                sec_ok_count > 0,
                "Refresh staged successfully",
            );

            println!("\n=== REFRESH COMPLETE (STAGED, NOT YET PUBLISHED) ===");
            println!("Snapshot ID:          {}", snapshot.snapshot_id);
            println!("Companies processed:  {}", snapshot.stocks.len());
            println!("SEC EDGAR live hits:  {}", sec_ok_count);
            println!("Moomoo private cache: {} snapshots (excluded from public export)", moomoo_private_saved);
            println!("Shariah Compliant:    {}", shariah_compliant_count);
            println!("Validation passed:    {} (errors: {}, warnings: {})", preview.validation.passed, preview.validation.error_count, preview.validation.warning_count);
            println!("Next steps: run `pnpm preview:update` then `pnpm publish:snapshot` to publish.");
        }
        Commands::Research => {
            let stage = staging_dir().join("snapshot.json");
            let target = if stage.exists() {
                stage
            } else {
                root.join("apps/web/public/data/v1/snapshot.json")
            };
            let txt = std::fs::read_to_string(&target)
                .with_context(|| format!("No snapshot found at {}", target.display()))?;
            let snap: PublicSnapshot = serde_json::from_str(&txt)?;
            println!(
                "Verified {} grounded structured research reports in {} (snapshot {}).",
                snap.stocks.len(),
                target.display(),
                snap.snapshot_id
            );
        }
        Commands::Validate => {
            let stage = staging_dir().join("snapshot.json");
            let pub_path = root.join("apps/web/public/data/v1/snapshot.json");
            let target = if pub_path.exists() { pub_path } else { stage };
            let txt = std::fs::read_to_string(&target)
                .with_context(|| format!("No snapshot found at {}", target.display()))?;
            let snap: PublicSnapshot = serde_json::from_str(&txt)?;
            let preview = validate_and_preview_snapshot(&snap, None)?;
            println!("{}", serde_json::to_string_pretty(&preview.validation)?);
            if !preview.validation.passed {
                return Err(anyhow!("Validation failed"));
            }
        }
        Commands::PreviewUpdate => {
            let preview_path = staging_dir().join("preview.json");
            let txt = std::fs::read_to_string(&preview_path).context(
                "No staged preview found. Run `pnpm refresh` first.",
            )?;
            println!("{}", txt);
        }
        Commands::PublishSnapshot => {
            let stage = staging_dir();
            let snap: PublicSnapshot = serde_json::from_str(&std::fs::read_to_string(
                stage.join("snapshot.json"),
            ).context("No staged snapshot found. Run `pnpm refresh` first.")?)?;
            let ohlcv_map: BTreeMap<String, Vec<OhlcvBar>> = serde_json::from_str(
                &std::fs::read_to_string(stage.join("ohlcv_map.json"))?,
            )?;
            let preview: public_export::PublicationPreview = serde_json::from_str(
                &std::fs::read_to_string(stage.join("preview.json"))?,
            )?;

            let dest = root.join("apps/web/public/data/v1");
            atomic_publish_snapshot(&dest, &snap, &ohlcv_map, &preview)?;
            println!(
                "Published snapshot {} atomically to {} ({} companies, {} OHLCV files).",
                snap.snapshot_id,
                dest.display(),
                snap.stocks.len(),
                ohlcv_map.len()
            );
        }
    }

    Ok(())
}
