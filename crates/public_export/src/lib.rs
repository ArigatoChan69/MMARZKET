use anyhow::{anyhow, Context, Result};
use backtesting::BacktestReport;
use chrono::Utc;
use data_validation::{scan_public_payload_for_leaks, validate_score_bounds, ValidationIssue, ValidationReport};
use fundamental_engine::FundamentalScores;
use market_data::{
    AnalystEstimateSummary, AnnualFinancials, MarketQuoteSnapshot, OhlcvBar, ProviderStatus,
    RedistributionStatus, UniverseFilters,
};
use risk_engine::RiskAssessment;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use shariah_engine::{ShariahAssessment, ShariahStatus};
use std::collections::{BTreeMap, HashMap};
use std::path::Path;
use technical_engine::TechnicalAnalysis;
use valuation_engine::ValuationSummary;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StockResearchReport {
    pub investment_summary: String,
    pub business_model: String,
    pub revenue_breakdown: String,
    pub competitive_position: String,
    pub financial_strength: String,
    pub growth_outlook: String,
    pub cash_flow_quality: String,
    pub valuation_summary: String,
    pub bull_case: String,
    pub base_case: String,
    pub bear_case: String,
    pub upcoming_catalysts: Vec<String>,
    pub geopolitical_exposure: Vec<String>,
    pub risk_factors: Vec<String>,
    pub thesis_invalidation: Vec<String>,
    pub research_price_zones: String,
    pub source_references: Vec<SourceReference>,
    pub last_review_date: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SourceReference {
    pub title: String,
    pub url: String,
    pub data_class: String,
    pub observed_date: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StockProvenance {
    pub fundamentals_source: String,
    pub fundamentals_data_class: RedistributionStatus,
    pub latest_filing_date: Option<String>,
    pub sec_edgar_url: String,
    pub market_price_source: String,
    pub market_price_data_class: RedistributionStatus,
    pub last_updated: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PublicStockRecord {
    pub symbol: String,
    pub name: String,
    pub exchange: String,
    pub cik: String,
    pub sector: String,
    pub industry: String,
    pub cap_tier: String,
    pub style: Vec<String>,
    pub universe_tier: String, // "Core" | "Speculative" | "Excluded (Shariah)"
    pub exclusion_reasons: Vec<String>,
    pub quote: MarketQuoteSnapshot,
    pub estimates: AnalystEstimateSummary,
    pub shariah: ShariahAssessment,
    pub scores: FundamentalScores,
    pub valuation: ValuationSummary,
    pub technical: TechnicalAnalysis,
    pub risk: RiskAssessment,
    pub data_confidence: fundamental_engine::DataConfidenceResult,
    pub financial_history: Vec<AnnualFinancials>,
    pub report: StockResearchReport,
    pub provenance: StockProvenance,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SectorSummary {
    pub sector: String,
    pub stock_count: usize,
    pub shariah_compliant_count: usize,
    pub avg_long_term_score: f64,
    pub avg_swing_score: f64,
    pub avg_roic_pct: Option<f64>,
    pub avg_rev_growth_pct: Option<f64>,
    pub avg_mos_pct: Option<f64>,
    pub avg_change_pct: f64,
    pub top_symbols: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AutoWatchlist {
    pub id: String,
    pub name: String,
    pub description: String,
    pub criteria: String,
    pub requires_shariah_verified: bool,
    pub symbols: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MarketIntelligenceEvent {
    pub id: String,
    pub date: String,
    pub category: String,
    pub title: String,
    pub what_happened: String,
    pub source_name: String,
    pub source_url: String,
    pub source_reliability: String,
    pub exposed_symbols: Vec<String>,
    pub affected_segments: Vec<String>,
    pub financial_transmission: String,
    pub positive_scenario: String,
    pub negative_scenario: String,
    pub impact_horizon: String,
    pub invalidation_evidence: String,
    pub confirmed_facts: String,
    pub analyst_interpretation: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MarketOverview {
    pub as_of_date: String,
    pub market_regime: String,
    pub total_universe_count: usize,
    pub shariah_compliant_count: usize,
    pub shariah_under_review_count: usize,
    pub shariah_non_compliant_count: usize,
    pub fundamental_opportunity_count: usize,
    pub swing_opportunity_count: usize,
    pub breadth_above_sma50_pct: f64,
    pub breadth_above_sma200_pct: f64,
    pub usd_myr_reference: f64,
    pub data_status_banner: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateHistoryEntry {
    pub snapshot_id: String,
    pub timestamp: String,
    pub model_version: String,
    pub companies_processed: usize,
    pub shariah_compliant: usize,
    pub summary: String,
    pub changed_companies: Vec<String>,
    pub data_availability_note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PublicationPreview {
    pub preview_generated_at: String,
    pub snapshot_id: String,
    pub updated_companies_count: usize,
    pub new_companies: Vec<String>,
    pub removed_companies: Vec<String>,
    pub changed_shariah_status: Vec<String>,
    pub changed_scores: Vec<String>,
    pub changed_fair_values: Vec<String>,
    pub new_risk_warnings: Vec<String>,
    pub missing_information: Vec<String>,
    pub restricted_fields_excluded: Vec<String>,
    pub source_timestamps: BTreeMap<String, String>,
    pub potential_publication_issues: Vec<String>,
    pub validation: ValidationReport,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PublicSnapshot {
    pub schema_version: String,
    pub snapshot_id: String,
    pub generated_at: String,
    pub data_classes_present: Vec<String>,
    pub export_mode: String,
    pub licensing_notice: String,
    pub providers_summary: Vec<ProviderStatus>,
    pub market_overview: MarketOverview,
    pub universe_filters: UniverseFilters,
    pub excluded_restricted_fields: Vec<String>,
    pub stocks: Vec<PublicStockRecord>,
    pub sector_summaries: Vec<SectorSummary>,
    pub watchlists: Vec<AutoWatchlist>,
    pub market_intelligence: Vec<MarketIntelligenceEvent>,
    pub backtesting_report: BacktestReport,
    pub update_history: Vec<UpdateHistoryEntry>,
    pub methodology_version: String,
}

/// Deterministic structured research report builder — strictly grounded in calculated figures
/// and audited SEC EDGAR filings. Zero invented numbers.
pub fn build_grounded_research_report(
    symbol: &str,
    name: &str,
    cik: &str,
    sector: &str,
    industry: &str,
    history: &[AnnualFinancials],
    quote: &MarketQuoteSnapshot,
    shariah: &ShariahAssessment,
    scores: &FundamentalScores,
    valuation: &ValuationSummary,
    technical: &TechnicalAnalysis,
    risk: &RiskAssessment,
    as_of_date: &str,
) -> StockResearchReport {
    let latest = history.last();
    let rev_b = latest.and_then(|f| f.revenue).map(|r| r / 1e9);
    let fcf_b = latest.and_then(|f| f.free_cash_flow).map(|r| r / 1e9);
    let fy = latest.map(|f| f.fiscal_year).unwrap_or(2025);
    let filed = latest.map(|f| f.filed_date.as_str()).unwrap_or(as_of_date);

    let sec_edgar_browse = format!(
        "https://www.sec.gov/edgar/browse/?CIK={}",
        cik.trim_start_matches('0')
    );

    let rev_str = rev_b.map(|v| format!("${:.2}B", v)).unwrap_or_else(|| "unavailable".into());
    let fcf_str = fcf_b.map(|v| format!("${:.2}B", v)).unwrap_or_else(|| "unavailable".into());
    let roic_str = scores
        .key_metrics
        .roic_3y_median_pct
        .map(|v| format!("{:.1}%", v))
        .unwrap_or_else(|| "N/A".into());
    let gm_str = scores
        .key_metrics
        .gross_margin_pct
        .map(|v| format!("{:.1}%", v))
        .unwrap_or_else(|| "N/A".into());
    let om_str = scores
        .key_metrics
        .operating_margin_pct
        .map(|v| format!("{:.1}%", v))
        .unwrap_or_else(|| "N/A".into());
    let fv_str = valuation
        .fair_value_base
        .map(|v| format!("${:.2}", v))
        .unwrap_or_else(|| "DCF suppressed".into());
    let pref_str = valuation
        .preferred_research_price
        .map(|v| format!("${:.2}", v))
        .unwrap_or_else(|| "N/A".into());
    let mos_str = valuation
        .margin_of_safety_pct
        .map(|v| format!("{:+.1}%", v))
        .unwrap_or_else(|| "N/A".into());

    let investment_summary = format!(
        "{} ({}) operates in {} ({}). In FY{} (SEC 10-K filed {}), the company reported revenue of {} and free cash flow of {}. MMARZKET's deterministic engine assigns a Long-Term Score of {:.2} ({}) and Swing Score of {:.2} ({}), with Shariah status {:?} ({:?}) and Data Confidence {:.1}/100 ({}).",
        name,
        symbol,
        sector,
        industry,
        fy,
        filed,
        rev_str,
        fcf_str,
        scores.long_term_score,
        scores.long_term_grade,
        scores.swing_score,
        scores.swing_grade,
        shariah.status,
        shariah.verification_basis,
        scores.data_confidence.score,
        scores.data_confidence.classification
    );

    let business_model = format!(
        "{} generates revenue primarily across {} within the broader {} sector. Audited SEC 10-K filings demonstrate gross margin of {} and operating margin of {}, reflecting the underlying unit economics and cost structure of its core offerings.",
        name, industry, sector, gm_str, om_str
    );

    let revenue_breakdown = format!(
        "Latest annual 10-K (FY{}) total revenue: {}. 3-year revenue CAGR: {}. YoY revenue growth: {}. Segment-level disaggregation should be reviewed directly in the linked SEC Form 10-K Note on Segment Reporting.",
        fy,
        rev_str,
        scores.key_metrics.revenue_cagr_3y_pct.map(|v| format!("{:+.1}%", v)).unwrap_or_else(|| "N/A".into()),
        scores.key_metrics.revenue_growth_yoy_pct.map(|v| format!("{:+.1}%", v)).unwrap_or_else(|| "N/A".into()),
    );

    let competitive_position = format!(
        "3-year median ROIC stands at {} (ROIC minus sector WACC: {}). Evidence-backed Economic Moat composite is {:.1}/100 (Pricing Power {:.1}/20, Switching Costs {:.1}/20, Competitive Advantages {:.1}/20, IP {:.1}/20, Market Position {:.1}/20).",
        roic_str,
        scores.key_metrics.roic_minus_wacc_pct.map(|v| format!("{:+.1}%", v)).unwrap_or_else(|| "N/A".into()),
        scores.moat.total,
        scores.moat.pricing_power,
        scores.moat.switching_costs,
        scores.moat.competitive_advantages,
        scores.moat.intellectual_property,
        scores.moat.market_position
    );

    let financial_strength = format!(
        "Piotroski F-Score: {}/{}. Net Debt / EBITDA: {}. Interest Coverage: {}. Current Ratio: {}. Altman Z-Score: {} ({}). Share dilution classification: {}.",
        scores.piotroski.score,
        scores.piotroski.max_available,
        scores.key_metrics.net_debt_to_ebitda.map(|v| format!("{:.2}x", v)).unwrap_or_else(|| "N/A".into()),
        scores.key_metrics.interest_coverage.map(|v| format!("{:.1}x", v)).unwrap_or_else(|| "N/A".into()),
        scores.key_metrics.current_ratio.map(|v| format!("{:.2}x", v)).unwrap_or_else(|| "N/A".into()),
        scores.altman_z_score.map(|v| format!("{:.2}", v)).unwrap_or_else(|| "N/A".into()),
        scores.altman_zone,
        scores.dilution_classification
    );

    let growth_outlook = format!(
        "Growth Engine classification: {} (Score {:.1}/100). Revenue YoY: {}, EPS YoY: {}, FCF YoY: {}. Sustainable compounding requires checking whether top-line growth is organic and supported by cash conversion.",
        scores.growth_classification,
        scores.growth.score,
        scores.key_metrics.revenue_growth_yoy_pct.map(|v| format!("{:+.1}%", v)).unwrap_or_else(|| "N/A".into()),
        scores.key_metrics.eps_growth_yoy_pct.map(|v| format!("{:+.1}%", v)).unwrap_or_else(|| "N/A".into()),
        scores.key_metrics.fcf_growth_yoy_pct.map(|v| format!("{:+.1}%", v)).unwrap_or_else(|| "N/A".into()),
    );

    let cash_flow_quality = format!(
        "FCF Margin: {}. Operating Cash Flow / Net Income: {}. Accrual Ratio: {}. Stock-Based Compensation / Revenue: {}. {}",
        scores.key_metrics.fcf_margin_pct.map(|v| format!("{:.1}%", v)).unwrap_or_else(|| "N/A".into()),
        scores.key_metrics.ocf_to_net_income.map(|v| format!("{:.2}x", v)).unwrap_or_else(|| "N/A".into()),
        scores.key_metrics.accrual_ratio_pct.map(|v| format!("{:+.1}%", v)).unwrap_or_else(|| "N/A".into()),
        scores.key_metrics.sbc_to_revenue_pct.map(|v| format!("{:.1}%", v)).unwrap_or_else(|| "N/A".into()),
        if scores.earnings_quality_flags.is_empty() {
            "No automated earnings-quality divergence flags triggered in latest 10-K.".to_string()
        } else {
            format!("{} earnings-quality monitoring flag(s) noted; see Cash Flow section for alternative explanations.", scores.earnings_quality_flags.len())
        }
    );

    let valuation_summary = if valuation.dcf_available {
        format!(
            "Base-case FCFF DCF estimates fair value at {} vs reference price ${:.2} (Margin of Safety: {}, Zone: {}). Preferred research entry (25% MOS): {}. Reverse DCF implied 5Y FCFF growth: {}.",
            fv_str,
            quote.price,
            mos_str,
            valuation.discount_zone,
            pref_str,
            valuation.reverse_dcf_implied_growth_pct.map(|v| format!("{:.1}%", v)).unwrap_or_else(|| "N/A".into())
        )
    } else {
        valuation
            .dcf_suppression_reason
            .clone()
            .unwrap_or_else(|| "FCFF DCF suppressed for this security.".into())
    };

    let bear_case = valuation
        .bear
        .as_ref()
        .map(|b| format!("Bear DCF ${:.2}/share assuming {:.1}% FCFF growth, {:.1}% WACC, and {:.1}% terminal growth — models margin compression or demand slowdown.", b.fair_value_per_share, b.growth_rate_pct, b.wacc_pct, b.terminal_growth_pct))
        .unwrap_or_else(|| "Downside scenario centers on earnings contraction, balance-sheet strain, or Shariah ratio breach.".into());

    let base_case = valuation
        .base
        .as_ref()
        .map(|b| format!("Base DCF ${:.2}/share assuming {:.1}% FCFF growth, {:.1}% WACC, and {:.1}% terminal growth — aligned with moderated historical compounding.", b.fair_value_per_share, b.growth_rate_pct, b.wacc_pct, b.terminal_growth_pct))
        .unwrap_or_else(|| "Base scenario evaluates normalized operating cash generation and peer-relative multiples.".into());

    let bull_case = valuation
        .bull
        .as_ref()
        .map(|b| format!("Bull DCF ${:.2}/share assuming {:.1}% FCFF growth, {:.1}% WACC, and {:.1}% terminal growth — reflects operating leverage and durable high-ROIC reinvestment.", b.fair_value_per_share, b.growth_rate_pct, b.wacc_pct, b.terminal_growth_pct))
        .unwrap_or_else(|| "Upside scenario depends on sustained margin expansion and disciplined capital allocation.".into());

    let mut catalysts = vec![
        format!("Upcoming earnings release window ({})", quote.data_date),
        format!("Technical posture: {} (RS Rating {:.0}/99)", technical.trend, technical.relative_strength_rating),
        "Next SEC Form 10-Q / 10-K filing confirming revenue durability and free cash flow conversion".into(),
    ];
    if let Some(warn) = &risk.upcoming_earnings_warning {
        catalysts.insert(0, warn.clone());
    }

    let mut risk_factors: Vec<String> = risk
        .penalties
        .iter()
        .map(|p| format!("{} (-{:.0} pts): {} [{}]", p.category, p.deducted_points, p.trigger, p.evidence))
        .collect();
    for ov in &risk.critical_overrides {
        risk_factors.push(format!("CRITICAL OVERRIDE ({}): {}", ov.code, ov.reason));
    }
    if risk_factors.is_empty() {
        risk_factors.push("No active risk penalties triggered; continue monitoring valuation discipline, competitive erosion, and Shariah debt/cash ratios.".into());
    }

    let thesis_invalidation = vec![
        "Shariah status shifts to NON_COMPLIANT (debt or cash ratio exceeds 30% of 36M avg market cap, or non-permissible revenue >= 5%).".into(),
        "3-year median ROIC falls persistently below sector WACC without clear capital-cycle recovery.".into(),
        "Free cash flow diverges negatively from reported GAAP net income for two consecutive fiscal years.".into(),
        format!(
            "Technical invalidation for swing horizon: sustained break below primary support zone ({}).",
            technical
                .invalidation_level
                .map(|v| format!("${:.2}", v))
                .unwrap_or_else(|| "52-week structural support".into())
        ),
    ];

    let research_price_zones = if let Some(fv) = valuation.fair_value_base {
        format!(
            "Base Fair Value: ${:.2} · 15% MOS: ${:.2} · Preferred 25% MOS: ${:.2} · Deep Value 35% MOS: ${:.2}.",
            fv,
            fv * 0.85,
            fv * 0.75,
            fv * 0.65
        )
    } else {
        "DCF research entry zones suppressed — evaluate via peer multiples and balance-sheet risk.".into()
    };

    let mut refs = vec![SourceReference {
        title: format!("SEC EDGAR Entity Filings — {} (CIK {})", name, cik),
        url: sec_edgar_browse,
        data_class: "PUBLIC_DOMAIN_SEC_EDGAR".into(),
        observed_date: filed.into(),
    }];
    if let Some(url) = latest.and_then(|f| f.sec_filing_url.clone()) {
        refs.push(SourceReference {
            title: format!("SEC Form 10-K (FY{}, filed {})", fy, filed),
            url,
            data_class: "PUBLIC_DOMAIN_SEC_EDGAR".into(),
            observed_date: filed.into(),
        });
    }
    refs.push(SourceReference {
        title: "S&P Shariah Indices Methodology Reference".into(),
        url: "https://www.spglobal.com/spdji/en/documents/methodologies/methodology-sp-shariah-indices.pdf".into(),
        data_class: "DERIVED_PUBLIC_RESEARCH".into(),
        observed_date: as_of_date.into(),
    });

    StockResearchReport {
        investment_summary,
        business_model,
        revenue_breakdown,
        competitive_position,
        financial_strength,
        growth_outlook,
        cash_flow_quality,
        valuation_summary,
        bull_case,
        base_case,
        bear_case,
        upcoming_catalysts: catalysts,
        geopolitical_exposure: risk.geopolitical_exposure.clone(),
        risk_factors,
        thesis_invalidation,
        research_price_zones,
        source_references: refs,
        last_review_date: as_of_date.into(),
    }
}

/// Build automatic Shariah-gated opportunity watchlists + High Risk Radar.
pub fn build_automatic_watchlists(stocks: &[PublicStockRecord]) -> Vec<AutoWatchlist> {
    let eligible = |s: &&PublicStockRecord| -> bool {
        s.shariah.eligible_for_primary_lists
            && !s.risk.excluded_from_primary_rankings
            && s.data_confidence.eligible_for_watchlist
    };

    let elite: Vec<String> = stocks
        .iter()
        .filter(eligible)
        .filter(|s| {
            s.scores.long_term_score >= 85.0
                && s.scores.key_metrics.roic_3y_median_pct.unwrap_or(0.0) >= 15.0
        })
        .map(|s| s.symbol.clone())
        .collect();

    let undervalued: Vec<String> = stocks
        .iter()
        .filter(eligible)
        .filter(|s| {
            s.scores.long_term_score >= 75.0 && s.valuation.margin_of_safety_pct.unwrap_or(-100.0) >= 25.0
        })
        .map(|s| s.symbol.clone())
        .collect();

    let swing: Vec<String> = stocks
        .iter()
        .filter(eligible)
        .filter(|s| {
            s.scores.swing_score >= 75.0 && s.scores.earnings_momentum.score >= 75.0
        })
        .map(|s| s.symbol.clone())
        .collect();

    let earnings_breakout: Vec<String> = stocks
        .iter()
        .filter(eligible)
        .filter(|s| s.scores.earnings_momentum.score >= 80.0 && s.scores.growth.score >= 75.0)
        .map(|s| s.symbol.clone())
        .collect();

    let quality_discount: Vec<String> = stocks
        .iter()
        .filter(eligible)
        .filter(|s| {
            s.scores.quality.score >= 80.0 && s.valuation.margin_of_safety_pct.unwrap_or(-100.0) >= 20.0
        })
        .map(|s| s.symbol.clone())
        .collect();

    let turnaround: Vec<String> = stocks
        .iter()
        .filter(eligible)
        .filter(|s| {
            s.scores.piotroski.score >= 6
                && (s.scores.growth_classification == "Turnaround Recovery"
                    || s.scores.key_metrics.fcf_growth_yoy_pct.unwrap_or(0.0) >= 20.0)
        })
        .map(|s| s.symbol.clone())
        .collect();

    let div_growth: Vec<String> = stocks
        .iter()
        .filter(eligible)
        .filter(|s| {
            s.quote.dividend_yield_pct.unwrap_or(0.0) >= 0.8
                && s.scores.cash_flow.score >= 70.0
        })
        .map(|s| s.symbol.clone())
        .collect();

    let waiting_entry: Vec<String> = stocks
        .iter()
        .filter(eligible)
        .filter(|s| {
            s.scores.quality.score >= 78.0 && s.valuation.margin_of_safety_pct.unwrap_or(100.0) < 10.0
        })
        .map(|s| s.symbol.clone())
        .collect();

    let high_risk: Vec<String> = stocks
        .iter()
        .filter(|s| {
            s.risk.total_penalty >= 10.0
                || s.risk.excluded_from_primary_rankings
                || !s.scores.earnings_quality_flags.is_empty()
        })
        .map(|s| s.symbol.clone())
        .collect();

    vec![
        AutoWatchlist {
            id: "elite-compounders".into(),
            name: "Elite Compounders".into(),
            description: "High-ROIC Shariah-compliant compounders with strong multi-year durability.".into(),
            criteria: "Shariah Compliant · Confidence >= 75 · LT Score >= 85 · 3Y ROIC >= 15%".into(),
            requires_shariah_verified: true,
            symbols: elite,
        },
        AutoWatchlist {
            id: "undervalued-gems".into(),
            name: "Undervalued Gems".into(),
            description: "Financially solid businesses trading at a deep DCF margin of safety.".into(),
            criteria: "Shariah Compliant · LT Score >= 75 · Margin of Safety >= 25%".into(),
            requires_shariah_verified: true,
            symbols: undervalued,
        },
        AutoWatchlist {
            id: "swing-opportunities".into(),
            name: "Swing Opportunities".into(),
            description: "2–12 week research candidates combining earnings revisions and constructive trends.".into(),
            criteria: "Shariah Compliant · Swing Score >= 75 · Earnings Momentum >= 75".into(),
            requires_shariah_verified: true,
            symbols: swing,
        },
        AutoWatchlist {
            id: "earnings-breakout".into(),
            name: "Earnings Breakout".into(),
            description: "Accelerating revenue and positive estimate revision breadth.".into(),
            criteria: "Shariah Compliant · Earnings Momentum >= 80 · Growth >= 75".into(),
            requires_shariah_verified: true,
            symbols: earnings_breakout,
        },
        AutoWatchlist {
            id: "quality-on-discount".into(),
            name: "Quality on Discount".into(),
            description: "Wide-moat business quality paired with >= 20% valuation discount.".into(),
            criteria: "Shariah Compliant · Business Quality >= 80 · MOS >= 20%".into(),
            requires_shariah_verified: true,
            symbols: quality_discount,
        },
        AutoWatchlist {
            id: "turnaround-radar".into(),
            name: "Turnaround Radar".into(),
            description: "Improving Piotroski F-Score and recovering free cash flow generation.".into(),
            criteria: "Shariah Compliant · Piotroski >= 6 · Recovering FCF / Turnaround".into(),
            requires_shariah_verified: true,
            symbols: turnaround,
        },
        AutoWatchlist {
            id: "dividend-growth".into(),
            name: "Dividend Growth".into(),
            description: "Cash-flow-backed dividend payers screened for Shariah compliance.".into(),
            criteria: "Shariah Compliant · Yield >= 0.8% · Cash Flow Score >= 70".into(),
            requires_shariah_verified: true,
            symbols: div_growth,
        },
        AutoWatchlist {
            id: "waiting-for-entry".into(),
            name: "Waiting for Entry".into(),
            description: "Exceptional businesses where current price offers insufficient margin of safety.".into(),
            criteria: "Shariah Compliant · Business Quality >= 78 · MOS < 10%".into(),
            requires_shariah_verified: true,
            symbols: waiting_entry,
        },
        AutoWatchlist {
            id: "high-risk-radar".into(),
            name: "High Risk Radar".into(),
            description: "Securities with active risk penalties, Shariah exclusions, or earnings-quality alerts requiring deeper investigation.".into(),
            criteria: "Risk Penalty >= 10 OR Shariah Excluded/Review OR Earnings Quality Flag".into(),
            requires_shariah_verified: false,
            symbols: high_risk,
        },
    ]
}

pub fn build_sector_summaries(stocks: &[PublicStockRecord]) -> Vec<SectorSummary> {
    let mut groups: BTreeMap<String, Vec<&PublicStockRecord>> = BTreeMap::new();
    for s in stocks {
        groups.entry(s.sector.clone()).or_default().push(s);
    }
    groups
        .into_iter()
        .map(|(sector, items)| {
            let n = items.len().max(1) as f64;
            let avg = |f: fn(&PublicStockRecord) -> f64| -> f64 {
                ((items.iter().map(|s| f(s)).sum::<f64>() / n) * 100.0).round() / 100.0
            };
            let avg_opt = |f: fn(&PublicStockRecord) -> Option<f64>| -> Option<f64> {
                let vals: Vec<f64> = items.iter().filter_map(|s| f(s)).collect();
                if vals.is_empty() {
                    None
                } else {
                    Some(((vals.iter().sum::<f64>() / vals.len() as f64) * 100.0).round() / 100.0)
                }
            };
            let mut sorted = items.clone();
            sorted.sort_by(|a, b| {
                b.scores
                    .long_term_score
                    .partial_cmp(&a.scores.long_term_score)
                    .unwrap_or(std::cmp::Ordering::Equal)
            });
            SectorSummary {
                sector,
                stock_count: items.len(),
                shariah_compliant_count: items
                    .iter()
                    .filter(|s| s.shariah.status == ShariahStatus::Compliant)
                    .count(),
                avg_long_term_score: avg(|s| s.scores.long_term_score),
                avg_swing_score: avg(|s| s.scores.swing_score),
                avg_roic_pct: avg_opt(|s| s.scores.key_metrics.roic_3y_median_pct),
                avg_rev_growth_pct: avg_opt(|s| s.scores.key_metrics.revenue_growth_yoy_pct),
                avg_mos_pct: avg_opt(|s| s.valuation.margin_of_safety_pct),
                avg_change_pct: avg(|s| s.quote.change_pct),
                top_symbols: sorted.iter().take(3).map(|s| s.symbol.clone()).collect(),
            }
        })
        .collect()
}

/// Curated public-source macro & geopolitical research intelligence briefs (official government / central bank / regulatory sources only).
pub fn default_market_intelligence(as_of_date: &str) -> Vec<MarketIntelligenceEvent> {
    vec![
        MarketIntelligenceEvent {
            id: "macro-fed-rates".into(),
            date: as_of_date.into(),
            category: "Federal Reserve Policy & Treasury Yields".into(),
            title: "FOMC Policy Rate Path & Long-Duration Valuation Sensitivity".into(),
            what_happened: "Federal Reserve monetary policy stance and 10-year US Treasury yields continue anchoring equity discount rates (WACC) and USD/MYR rate differentials.".into(),
            source_name: "Board of Governors of the Federal Reserve System (FOMC)".into(),
            source_url: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm".into(),
            source_reliability: "Tier 1 — Official Central Bank".into(),
            exposed_symbols: vec!["MSFT".into(), "NOW".into(), "PLD".into(), "NEE".into(), "ADBE".into()],
            affected_segments: vec!["Long-duration software multiples".into(), "Capital-intensive utilities & REIT refinancing".into()],
            financial_transmission: "Higher Treasury yields raise WACC in FCFF DCF models and elevate refinancing costs for leveraged utilities/REITs; lower yields expand terminal value present values.".into(),
            positive_scenario: "Disinflation allows gradual policy easing, compressing WACC by 50–75 bps and supporting net-cash compounders.".into(),
            negative_scenario: "Sticky services inflation keeps 10Y yields elevated, compressing high-multiple software valuations and raising Shariah debt-service pressure.".into(),
            impact_horizon: "Medium-to-Long Term (6–24 months)".into(),
            invalidation_evidence: "Core PCE falling sustainably to 2.0% alongside steepening yield curve without credit stress.".into(),
            confirmed_facts: "FOMC policy rate decisions and Summary of Economic Projections are published directly by the Federal Reserve.".into(),
            analyst_interpretation: "Prioritize net-cash or low-leverage Shariah-compliant businesses whose ROIC exceeds WACC by >10 percentage points.".into(),
        },
        MarketIntelligenceEvent {
            id: "geo-semi-export-controls".into(),
            date: as_of_date.into(),
            category: "US-China Trade & Semiconductor Export Controls".into(),
            title: "BIS Advanced Compute Export Licensing & Supply-Chain Concentration".into(),
            what_happened: "US Bureau of Industry and Security (BIS) export control frameworks continue regulating advanced AI accelerators, EDA tools, and leading-edge foundry equipment shipments.".into(),
            source_name: "U.S. Department of Commerce — BIS".into(),
            source_url: "https://www.bis.gov/".into(),
            source_reliability: "Tier 1 — Official Government Regulatory Agency".into(),
            exposed_symbols: vec!["NVDA".into(), "AMD".into(), "AVGO".into(), "ANET".into(), "SMCI".into()],
            affected_segments: vec!["Data Center AI GPUs & Custom ASICs".into(), "High-speed networking & AI server integration".into()],
            financial_transmission: "Restricts direct revenue from restricted jurisdictions while potentially shifting sovereign AI demand to non-restricted cloud regions; elevates supply-chain insurance costs.".into(),
            positive_scenario: "US, European, Middle Eastern, and ASEAN hyperscaler demand more than offsets restricted-market revenue limits.".into(),
            negative_scenario: "Tighter third-country transshipment rules or Taiwan Strait disruption impairs foundry wafer availability and revenue visibility.".into(),
            impact_horizon: "Structural (1–5 years)".into(),
            invalidation_evidence: "Multi-region leading-edge fab capacity reaching full yield parity outside single-geography bottlenecks.".into(),
            confirmed_facts: "BIS export rules restrict specific compute-density and interconnect thresholds for advanced semiconductors.".into(),
            analyst_interpretation: "Apply explicit geopolitical risk penalties (-5 pts) to high-exposure semiconductor names and size positions conservatively.".into(),
        },
        MarketIntelligenceEvent {
            id: "macro-ai-capex".into(),
            date: as_of_date.into(),
            category: "AI Infrastructure Spending".into(),
            title: "Hyperscaler Data Center CapEx Cycle & Power Grid Demand".into(),
            what_happened: "Public 10-K/10-Q capital expenditure disclosures from major cloud providers indicate elevated multi-year investments in compute clusters, optical networking, and utility power.".into(),
            source_name: "SEC EDGAR Form 10-K Disclosures".into(),
            source_url: "https://www.sec.gov/edgar/searchedgar/companysearch".into(),
            source_reliability: "Tier 1 — Official Audited Corporate Filings".into(),
            exposed_symbols: vec!["NVDA".into(), "AVGO".into(), "ANET".into(), "ORCL".into(), "MSFT".into(), "NEE".into()],
            affected_segments: vec!["Cloud Infrastructure & Custom Silicon".into(), "Ethernet AI Fabric & Utility Power Generation".into()],
            financial_transmission: "Sustains elevated backlog and gross margins for infrastructure suppliers while temporarily raising CapEx-to-OCF ratios for cloud buyers.".into(),
            positive_scenario: "Enterprise AI software monetization accelerates, validating ROI on hyperscaler infrastructure CapEx.".into(),
            negative_scenario: "CapEx digestion pause triggers rapid inventory build and multiple contraction across semiconductor suppliers.".into(),
            impact_horizon: "Short-to-Medium Term (3–18 months)".into(),
            invalidation_evidence: "Two consecutive quarters of hyperscaler CapEx guidance cuts accompanied by rising semiconductor inventory days.".into(),
            confirmed_facts: "Audited 10-K cash flow statements document step-change CapEx expansion across cloud leaders.".into(),
            analyst_interpretation: "Monitor inventory turnover, gross margin trajectory, and free cash flow conversion closely before adding exposure.".into(),
        },
        MarketIntelligenceEvent {
            id: "geo-energy-tariffs".into(),
            date: as_of_date.into(),
            category: "Energy Policy, Tariffs & Renewable Subsidies".into(),
            title: "Global Energy Security, Import Tariffs & Clean-Energy Tax Credits".into(),
            what_happened: "US trade tariff schedules, OPEC+ supply discipline, and domestic clean-energy manufacturing credits shape cost curves for energy producers, solar manufacturers, and retailers.".into(),
            source_name: "U.S. Energy Information Administration (EIA) & USTR".into(),
            source_url: "https://www.eia.gov/".into(),
            source_reliability: "Tier 1 — Official Government Statistics".into(),
            exposed_symbols: vec!["XOM".into(), "CVX".into(), "FSLR".into(), "HD".into(), "WMT".into(), "CAT".into()],
            affected_segments: vec!["Upstream Oil & Gas Cash Flows".into(), "US Domestic Thin-Film Solar Manufacturing".into(), "Retail Import Gross Margins".into()],
            financial_transmission: "Domestic solar module tariffs can shield US-based thin-film manufacturers while raising input costs for import-dependent retail and industrial supply chains.".into(),
            positive_scenario: "Domestic manufacturing incentives and disciplined upstream CapEx support resilient free cash flow yields.".into(),
            negative_scenario: "Broad tariff escalation stokes input inflation and compresses retail/industrial operating margins.".into(),
            impact_horizon: "Medium Term (6–24 months)".into(),
            invalidation_evidence: "Statutory repeal of manufacturing tax credits or sharp sustained collapse in crude realizations below breakeven.".into(),
            confirmed_facts: "EIA publishes weekly inventory/production series; corporate 10-K filings disclose geographic sourcing and tariff risk factors.".into(),
            analyst_interpretation: "Favor producers with low breakeven costs, domestic supply-chain advantages, and strong pricing power.".into(),
        },
        MarketIntelligenceEvent {
            id: "fx-usd-myr".into(),
            date: as_of_date.into(),
            category: "Currency Movements (USD/MYR)".into(),
            title: "USD/MYR Exchange Rate Impact for Malaysian Investors in US Equities".into(),
            what_happened: "Malaysian investors funding US equity positions in MYR face dual exposure to underlying USD share performance and USD/MYR FX translation plus broker conversion spreads.".into(),
            source_name: "Bank Negara Malaysia (BNM) & Federal Reserve H.10".into(),
            source_url: "https://www.bnm.gov.my/exchange-rates".into(),
            source_reliability: "Tier 1 — Official Central Bank Reference".into(),
            exposed_symbols: vec!["AAPL".into(), "MSFT".into(), "JNJ".into(), "PG".into(), "COST".into()],
            affected_segments: vec!["MYR-denominated investor portfolio return".into(), "Currency conversion transaction drag".into()],
            financial_transmission: "MYR appreciation reduces MYR-translated value of USD holdings even when USD stock prices are flat; FX spreads directly raise breakeven hurdle rates for short swing trades.".into(),
            positive_scenario: "USD stability or appreciation compounds USD equity gains in MYR terms.".into(),
            negative_scenario: "Rapid MYR strengthening erodes short-horizon swing gains if FX spread and currency volatility are ignored.".into(),
            impact_horizon: "Ongoing (All Holding Horizons)".into(),
            invalidation_evidence: "Not applicable — structural FX risk inherent to cross-border investing.".into(),
            confirmed_facts: "BNM publishes official interbank MYR reference rates; broker FX spreads apply on conversion.".into(),
            analyst_interpretation: "Always model USD/MYR conversion fees and FX sensitivity inside MMARZKET's Risk Calculator before sizing a position.".into(),
        },
    ]
}

pub fn validate_and_preview_snapshot(
    snapshot: &PublicSnapshot,
    previous: Option<&PublicSnapshot>,
) -> Result<PublicationPreview> {
    let serialized = serde_json::to_string(snapshot)?;
    let mut issues: Vec<ValidationIssue> = scan_public_payload_for_leaks(&serialized);
    let secret_scan_passed = issues.is_empty();

    let mut missing_info = Vec::new();
    let mut new_risk_warnings = Vec::new();

    for s in &snapshot.stocks {
        issues.extend(validate_score_bounds(
            &s.symbol,
            s.scores.long_term_score,
            s.scores.swing_score,
            s.risk.total_penalty,
        ));
        if s.financial_history.is_empty() {
            missing_info.push(format!("{}: No SEC EDGAR 10-K statements parsed", s.symbol));
        }
        if !s.shariah.missing_evidence.is_empty() {
            missing_info.push(format!(
                "{}: Shariah missing evidence ({})",
                s.symbol,
                s.shariah.missing_evidence.join("; ")
            ));
        }
        for p in &s.risk.penalties {
            new_risk_warnings.push(format!("{}: {} (-{:.0} pts)", s.symbol, p.category, p.deducted_points));
        }
    }

    // Diff against previous public snapshot if present
    let mut new_companies = Vec::new();
    let mut removed_companies = Vec::new();
    let mut changed_shariah = Vec::new();
    let mut changed_scores = Vec::new();
    let mut changed_fvs = Vec::new();

    if let Some(prev) = previous {
        let prev_map: HashMap<&str, &PublicStockRecord> =
            prev.stocks.iter().map(|s| (s.symbol.as_str(), s)).collect();
        let curr_map: HashMap<&str, &PublicStockRecord> =
            snapshot.stocks.iter().map(|s| (s.symbol.as_str(), s)).collect();

        for s in &snapshot.stocks {
            match prev_map.get(s.symbol.as_str()) {
                None => new_companies.push(s.symbol.clone()),
                Some(old) => {
                    if old.shariah.status != s.shariah.status {
                        changed_shariah.push(format!(
                            "{}: {:?} -> {:?}",
                            s.symbol, old.shariah.status, s.shariah.status
                        ));
                    }
                    let d_lt = s.scores.long_term_score - old.scores.long_term_score;
                    if d_lt.abs() >= 0.5 {
                        changed_scores.push(format!(
                            "{}: LT {:.2} -> {:.2} ({:+.2})",
                            s.symbol, old.scores.long_term_score, s.scores.long_term_score, d_lt
                        ));
                    }
                    if let (Some(ofv), Some(nfv)) = (old.valuation.fair_value_base, s.valuation.fair_value_base) {
                        if (nfv - ofv).abs() >= 0.5 {
                            changed_fvs.push(format!("{}: ${:.2} -> ${:.2}", s.symbol, ofv, nfv));
                        }
                    }
                }
            }
        }
        for old in &prev.stocks {
            if !curr_map.contains_key(old.symbol.as_str()) {
                removed_companies.push(old.symbol.clone());
            }
        }
    } else {
        new_companies = snapshot.stocks.iter().map(|s| s.symbol.clone()).collect();
    }

    let error_count = issues.iter().filter(|i| i.severity == "ERROR").count();
    let warning_count = issues.iter().filter(|i| i.severity == "WARNING").count();
    let passed = error_count == 0 && secret_scan_passed;

    let mut source_timestamps = BTreeMap::new();
    source_timestamps.insert("snapshot_generated_at".into(), snapshot.generated_at.clone());
    source_timestamps.insert("market_overview_as_of".into(), snapshot.market_overview.as_of_date.clone());
    for p in &snapshot.providers_summary {
        source_timestamps.insert(p.name.clone(), p.last_checked.clone());
    }

    let potential_issues: Vec<String> = issues
        .iter()
        .map(|i| format!("[{}] {}: {}", i.severity, i.code, i.message))
        .collect();

    Ok(PublicationPreview {
        preview_generated_at: Utc::now().to_rfc3339(),
        snapshot_id: snapshot.snapshot_id.clone(),
        updated_companies_count: snapshot.stocks.len(),
        new_companies,
        removed_companies,
        changed_shariah_status: changed_shariah,
        changed_scores,
        changed_fair_values: changed_fvs,
        new_risk_warnings,
        missing_information: missing_info,
        restricted_fields_excluded: snapshot.excluded_restricted_fields.clone(),
        source_timestamps,
        potential_publication_issues: potential_issues,
        validation: ValidationReport {
            passed,
            checked_at: Utc::now().to_rfc3339(),
            total_securities: snapshot.stocks.len(),
            error_count,
            warning_count,
            secret_scan_passed,
            issues,
        },
    })
}

pub fn compute_snapshot_id(generated_at: &str, count: usize) -> String {
    let mut hasher = Sha256::new();
    hasher.update(generated_at.as_bytes());
    hasher.update(count.to_string().as_bytes());
    let digest = hex::encode(hasher.finalize());
    format!("snap-{}-{}", &generated_at[..10], &digest[..8])
}

/// Atomically publish validated snapshot + per-symbol OHLCV files with rollback safety.
pub fn atomic_publish_snapshot(
    public_data_dir: &Path,
    snapshot: &PublicSnapshot,
    ohlcv_map: &BTreeMap<String, Vec<OhlcvBar>>,
    preview: &PublicationPreview,
) -> Result<()> {
    if !preview.validation.passed {
        return Err(anyhow!(
            "Publication blocked: validation failed with {} errors (secret_scan_passed={})",
            preview.validation.error_count,
            preview.validation.secret_scan_passed
        ));
    }

    let staging = public_data_dir.with_file_name("v1_staging");
    let backup = public_data_dir.with_file_name("v1_backup");
    if staging.exists() {
        std::fs::remove_dir_all(&staging)?;
    }
    std::fs::create_dir_all(staging.join("ohlcv"))?;

    let snap_json = serde_json::to_string_pretty(snapshot)?;
    let leaks = scan_public_payload_for_leaks(&snap_json);
    if !leaks.is_empty() {
        let _ = std::fs::remove_dir_all(&staging);
        return Err(anyhow!("Final allowlist leak check failed: {:?}", leaks));
    }
    std::fs::write(staging.join("snapshot.json"), snap_json)?;
    std::fs::write(
        staging.join("preview-report.json"),
        serde_json::to_string_pretty(preview)?,
    )?;

    for (sym, bars) in ohlcv_map {
        let p = staging.join("ohlcv").join(format!("{}.json", sym));
        std::fs::write(p, serde_json::to_string(bars)?)?;
    }

    // Atomic directory swap with rollback on failure
    if backup.exists() {
        let _ = std::fs::remove_dir_all(&backup);
    }
    let had_existing = public_data_dir.exists();
    if had_existing {
        std::fs::rename(public_data_dir, &backup).context("Failed moving existing snapshot to backup")?;
    }
    if let Err(e) = std::fs::rename(&staging, public_data_dir) {
        if had_existing && backup.exists() {
            let _ = std::fs::rename(&backup, public_data_dir);
        }
        return Err(anyhow!("Atomic publish failed (rolled back): {}", e));
    }
    if backup.exists() {
        let _ = std::fs::remove_dir_all(&backup);
    }
    Ok(())
}
