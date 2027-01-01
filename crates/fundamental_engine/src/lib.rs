use market_data::{AnalystEstimateSummary, AnnualFinancials, MarketQuoteSnapshot};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScoreTrace {
    pub metric: String,
    pub value: Option<f64>,
    pub formatted_value: String,
    pub raw_score: Option<f64>,
    pub weight_original: f64,
    pub weight_effective: f64,
    pub formula: String,
    pub calculation_detail: String,
    pub source: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CategoryScore {
    pub name: String,
    pub score: f64,
    pub coverage_pct: f64,
    pub excluded_metrics: Vec<String>,
    pub traces: Vec<ScoreTrace>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PiotroskiComponent {
    pub id: u8,
    pub name: String,
    pub passed: Option<bool>,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PiotroskiResult {
    pub score: u8,
    pub max_available: u8,
    pub components: Vec<PiotroskiComponent>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MoatBreakdown {
    pub pricing_power: f64,
    pub switching_costs: f64,
    pub competitive_advantages: f64,
    pub intellectual_property: f64,
    pub market_position: f64,
    pub total: f64,
    pub evidence_date: String,
    pub evidence_summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EarningsQualityFlag {
    pub flag: String,
    pub severity: String,
    pub observation: String,
    pub reasonable_alternatives: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DataConfidenceResult {
    pub score: f64,
    pub classification: String, // High | Good | Limited | Insufficient
    pub weighted_coverage_pct: f64,
    pub completeness: f64,
    pub source_reliability: f64,
    pub freshness: f64,
    pub cross_source_consistency: f64,
    pub historical_coverage: f64,
    pub eligible_for_official_score: bool,
    pub eligible_for_watchlist: bool,
    pub excluded_metrics: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FundamentalScores {
    pub long_term_score: f64,
    pub long_term_grade: String,
    pub long_term_grade_label: String,
    pub swing_score: f64,
    pub swing_grade: String,
    pub swing_grade_label: String,
    pub quality: CategoryScore,
    pub growth: CategoryScore,
    pub financial_health: CategoryScore,
    pub cash_flow: CategoryScore,
    pub earnings_momentum: CategoryScore,
    pub valuation_score: f64,
    pub risk_penalty: f64,
    pub piotroski: PiotroskiResult,
    pub altman_z_score: Option<f64>,
    pub altman_zone: String,
    pub moat: MoatBreakdown,
    pub growth_classification: String,
    pub dilution_classification: String,
    pub earnings_quality_flags: Vec<EarningsQualityFlag>,
    pub key_metrics: KeyFundamentalMetrics,
    pub sector_peer_count: usize,
    pub sector_blended: bool,
    pub data_confidence: DataConfidenceResult,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KeyFundamentalMetrics {
    pub roic_pct: Option<f64>,
    pub roic_3y_median_pct: Option<f64>,
    pub roic_minus_wacc_pct: Option<f64>,
    pub roe_pct: Option<f64>,
    pub roa_pct: Option<f64>,
    pub gross_margin_pct: Option<f64>,
    pub operating_margin_pct: Option<f64>,
    pub net_margin_pct: Option<f64>,
    pub gross_profit_to_assets_pct: Option<f64>,
    pub revenue_growth_yoy_pct: Option<f64>,
    pub revenue_cagr_3y_pct: Option<f64>,
    pub eps_growth_yoy_pct: Option<f64>,
    pub eps_cagr_3y_pct: Option<f64>,
    pub fcf_growth_yoy_pct: Option<f64>,
    pub fcf_margin_pct: Option<f64>,
    pub fcf_yield_pct: Option<f64>,
    pub ocf_to_net_income: Option<f64>,
    pub accrual_ratio_pct: Option<f64>,
    pub sbc_to_revenue_pct: Option<f64>,
    pub net_debt_to_ebitda: Option<f64>,
    pub interest_coverage: Option<f64>,
    pub current_ratio: Option<f64>,
    pub quick_ratio: Option<f64>,
    pub debt_to_equity: Option<f64>,
    pub share_dilution_yoy_pct: Option<f64>,
}

pub fn round2(v: f64) -> f64 {
    (v * 100.0).round() / 100.0
}

pub fn composite_long_term_score(
    q: f64,
    g: f64,
    h: f64,
    c: f64,
    e: f64,
    v: f64,
    penalty: f64,
) -> f64 {
    let raw = 0.25 * q + 0.15 * g + 0.15 * h + 0.15 * c + 0.10 * e + 0.20 * v - penalty;
    round2(raw.clamp(0.0, 100.0))
}

pub fn composite_swing_score(
    q: f64,
    g: f64,
    h: f64,
    c: f64,
    e: f64,
    v: f64,
    penalty: f64,
) -> f64 {
    let raw = 0.15 * q + 0.20 * g + 0.10 * h + 0.10 * c + 0.35 * e + 0.10 * v - penalty;
    round2(raw.clamp(0.0, 100.0))
}

pub fn grade_for_score(score: f64) -> (&'static str, &'static str) {
    if score >= 90.0 {
        ("S", "Exceptional")
    } else if score >= 85.0 {
        ("A+", "Excellent")
    } else if score >= 80.0 {
        ("A", "Strong")
    } else if score >= 75.0 {
        ("B+", "Attractive")
    } else if score >= 70.0 {
        ("B", "Worth Monitoring")
    } else if score >= 60.0 {
        ("C", "Neutral")
    } else if score >= 50.0 {
        ("D", "Weak")
    } else {
        ("F", "High Concern")
    }
}

pub fn score_roic(roic_pct: f64) -> f64 {
    if roic_pct >= 25.0 {
        100.0
    } else if roic_pct >= 20.0 {
        90.0
    } else if roic_pct >= 15.0 {
        80.0
    } else if roic_pct >= 10.0 {
        60.0
    } else if roic_pct >= 5.0 {
        35.0
    } else if roic_pct >= 0.0 {
        15.0
    } else {
        0.0
    }
}

pub fn score_growth_rate(pct: f64) -> f64 {
    if pct >= 30.0 {
        100.0
    } else if pct >= 20.0 {
        90.0
    } else if pct >= 15.0 {
        80.0
    } else if pct >= 10.0 {
        70.0
    } else if pct >= 5.0 {
        50.0
    } else if pct >= 0.0 {
        30.0
    } else if pct >= -5.0 {
        20.0
    } else if pct >= -15.0 {
        10.0
    } else {
        0.0
    }
}

pub fn score_fcf_margin(pct: f64) -> f64 {
    if pct >= 25.0 {
        100.0
    } else if pct >= 20.0 {
        90.0
    } else if pct >= 15.0 {
        80.0
    } else if pct >= 10.0 {
        65.0
    } else if pct >= 5.0 {
        40.0
    } else if pct >= 0.0 {
        20.0
    } else {
        0.0
    }
}

pub fn classify_dilution(yoy_pct: f64) -> (&'static str, f64) {
    if yoy_pct <= 0.0 {
        ("Excellent", 100.0)
    } else if yoy_pct <= 2.0 {
        ("Acceptable", 80.0)
    } else if yoy_pct <= 5.0 {
        ("Monitor", 60.0)
    } else if yoy_pct <= 10.0 {
        ("Concern", 35.0)
    } else if yoy_pct <= 20.0 {
        ("High Risk", 15.0)
    } else {
        ("Severe Risk", 0.0)
    }
}

/// Safe CAGR: returns None whenever base <= 0 or end <= 0 or years == 0.
pub fn safe_cagr_pct(start: Option<f64>, end: Option<f64>, years: u32) -> Option<f64> {
    if years == 0 {
        return None;
    }
    match (start, end) {
        (Some(s), Some(e)) if s > 0.0 && e > 0.0 => Some(((e / s).powf(1.0 / years as f64) - 1.0) * 100.0),
        _ => None,
    }
}

pub fn safe_yoy_pct(prev: Option<f64>, curr: Option<f64>) -> Option<f64> {
    match (prev, curr) {
        (Some(p), Some(c)) if p > 0.0 => Some(((c - p) / p) * 100.0),
        _ => None,
    }
}

fn compute_roic_for_year(f: &AnnualFinancials) -> Option<f64> {
    let ebit = f.operating_income?;
    let tax_rate = match (f.income_tax_expense, f.pretax_income) {
        (Some(t), Some(pt)) if pt > 0.0 => (t / pt).clamp(0.05, 0.35),
        _ => 0.21,
    };
    let nopat = ebit * (1.0 - tax_rate);
    let debt = f.total_debt.unwrap_or(0.0);
    let eq = f.shareholders_equity?;
    let cash = f.cash_and_short_term_investments.unwrap_or(0.0);
    let invested_capital = (debt + eq - cash).max(eq * 0.5);
    if invested_capital <= 0.0 {
        return None;
    }
    Some((nopat / invested_capital) * 100.0)
}

fn median(mut vals: Vec<f64>) -> Option<f64> {
    if vals.is_empty() {
        return None;
    }
    vals.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    let mid = vals.len() / 2;
    if vals.len() % 2 == 1 {
        Some(vals[mid])
    } else {
        Some((vals[mid - 1] + vals[mid]) / 2.0)
    }
}

fn weighted_category(name: &str, items: Vec<ScoreTrace>) -> CategoryScore {
    let mut total_avail_weight = 0.0;
    let mut excluded = Vec::new();
    for it in &items {
        if it.raw_score.is_some() {
            total_avail_weight += it.weight_original;
        } else {
            excluded.push(it.metric.clone());
        }
    }
    let mut weighted_sum = 0.0;
    let mut traces = Vec::with_capacity(items.len());
    for mut it in items {
        if let Some(s) = it.raw_score {
            let eff = if total_avail_weight > 0.0 {
                it.weight_original / total_avail_weight
            } else {
                0.0
            };
            it.weight_effective = round2(eff * 100.0);
            weighted_sum += s * eff;
        } else {
            it.weight_effective = 0.0;
        }
        traces.push(it);
    }
    CategoryScore {
        name: name.to_string(),
        score: round2(weighted_sum.clamp(0.0, 100.0)),
        coverage_pct: round2((total_avail_weight * 100.0).clamp(0.0, 100.0)),
        excluded_metrics: excluded,
        traces,
    }
}

/// Complete 9-component Piotroski F-Score.
pub fn compute_piotroski(history: &[AnnualFinancials]) -> PiotroskiResult {
    let curr = history.last();
    let prev = if history.len() >= 2 {
        Some(&history[history.len() - 2])
    } else {
        None
    };

    let roa_curr = curr.and_then(|f| match (f.net_income, f.total_assets) {
        (Some(ni), Some(a)) if a > 0.0 => Some(ni / a),
        _ => None,
    });
    let roa_prev = prev.and_then(|f| match (f.net_income, f.total_assets) {
        (Some(ni), Some(a)) if a > 0.0 => Some(ni / a),
        _ => None,
    });
    let ocf_curr = curr.and_then(|f| f.operating_cash_flow);
    let cfo_assets = curr.and_then(|f| match (f.operating_cash_flow, f.total_assets) {
        (Some(o), Some(a)) if a > 0.0 => Some(o / a),
        _ => None,
    });
    let lev_curr = curr.and_then(|f| match (f.long_term_debt, f.total_assets) {
        (Some(d), Some(a)) if a > 0.0 => Some(d / a),
        _ => None,
    });
    let lev_prev = prev.and_then(|f| match (f.long_term_debt, f.total_assets) {
        (Some(d), Some(a)) if a > 0.0 => Some(d / a),
        _ => None,
    });
    let cr_curr = curr.and_then(|f| match (f.current_assets, f.current_liabilities) {
        (Some(ca), Some(cl)) if cl > 0.0 => Some(ca / cl),
        _ => None,
    });
    let cr_prev = prev.and_then(|f| match (f.current_assets, f.current_liabilities) {
        (Some(ca), Some(cl)) if cl > 0.0 => Some(ca / cl),
        _ => None,
    });
    let sh_curr = curr.and_then(|f| f.diluted_shares);
    let sh_prev = prev.and_then(|f| f.diluted_shares);
    let gm_curr = curr.and_then(|f| match (f.gross_profit, f.revenue) {
        (Some(g), Some(r)) if r > 0.0 => Some(g / r),
        _ => None,
    });
    let gm_prev = prev.and_then(|f| match (f.gross_profit, f.revenue) {
        (Some(g), Some(r)) if r > 0.0 => Some(g / r),
        _ => None,
    });
    let at_curr = curr.and_then(|f| match (f.revenue, f.total_assets) {
        (Some(r), Some(a)) if a > 0.0 => Some(r / a),
        _ => None,
    });
    let at_prev = prev.and_then(|f| match (f.revenue, f.total_assets) {
        (Some(r), Some(a)) if a > 0.0 => Some(r / a),
        _ => None,
    });

    let components = vec![
        PiotroskiComponent {
            id: 1,
            name: "Positive ROA".into(),
            passed: roa_curr.map(|r| r > 0.0),
            detail: roa_curr.map(|r| format!("ROA {:.2}%", r * 100.0)).unwrap_or_else(|| "Unavailable".into()),
        },
        PiotroskiComponent {
            id: 2,
            name: "Positive Operating Cash Flow".into(),
            passed: ocf_curr.map(|o| o > 0.0),
            detail: ocf_curr.map(|o| format!("OCF ${:.2}B", o / 1e9)).unwrap_or_else(|| "Unavailable".into()),
        },
        PiotroskiComponent {
            id: 3,
            name: "Improving ROA".into(),
            passed: match (roa_curr, roa_prev) {
                (Some(c), Some(p)) => Some(c > p),
                _ => None,
            },
            detail: match (roa_curr, roa_prev) {
                (Some(c), Some(p)) => format!("{:.2}% vs prior {:.2}%", c * 100.0, p * 100.0),
                _ => "Prior year unavailable".into(),
            },
        },
        PiotroskiComponent {
            id: 4,
            name: "Cash Flow Quality (OCF/Assets > ROA)".into(),
            passed: match (cfo_assets, roa_curr) {
                (Some(o), Some(r)) => Some(o > r),
                _ => None,
            },
            detail: match (cfo_assets, roa_curr) {
                (Some(o), Some(r)) => format!("OCF/Assets {:.2}% vs ROA {:.2}%", o * 100.0, r * 100.0),
                _ => "Unavailable".into(),
            },
        },
        PiotroskiComponent {
            id: 5,
            name: "Decreasing Long-Term Leverage".into(),
            passed: match (lev_curr, lev_prev) {
                (Some(c), Some(p)) => Some(c <= p),
                _ => None,
            },
            detail: match (lev_curr, lev_prev) {
                (Some(c), Some(p)) => format!("LT Debt/Assets {:.2}% vs {:.2}%", c * 100.0, p * 100.0),
                _ => "Unavailable".into(),
            },
        },
        PiotroskiComponent {
            id: 6,
            name: "Improving Current Ratio".into(),
            passed: match (cr_curr, cr_prev) {
                (Some(c), Some(p)) => Some(c >= p),
                _ => None,
            },
            detail: match (cr_curr, cr_prev) {
                (Some(c), Some(p)) => format!("{:.2}x vs prior {:.2}x", c, p),
                _ => "Unavailable".into(),
            },
        },
        PiotroskiComponent {
            id: 7,
            name: "No New Common Equity Dilution".into(),
            passed: match (sh_curr, sh_prev) {
                (Some(c), Some(p)) => Some(c <= p * 1.005),
                _ => None,
            },
            detail: match (sh_curr, sh_prev) {
                (Some(c), Some(p)) => format!("Shares {:.2}M vs {:.2}M ({:+.2}%)", c / 1e6, p / 1e6, ((c - p) / p) * 100.0),
                _ => "Unavailable".into(),
            },
        },
        PiotroskiComponent {
            id: 8,
            name: "Improving Gross Margin".into(),
            passed: match (gm_curr, gm_prev) {
                (Some(c), Some(p)) => Some(c >= p),
                _ => None,
            },
            detail: match (gm_curr, gm_prev) {
                (Some(c), Some(p)) => format!("{:.2}% vs prior {:.2}%", c * 100.0, p * 100.0),
                _ => "Unavailable".into(),
            },
        },
        PiotroskiComponent {
            id: 9,
            name: "Improving Asset Turnover".into(),
            passed: match (at_curr, at_prev) {
                (Some(c), Some(p)) => Some(c >= p),
                _ => None,
            },
            detail: match (at_curr, at_prev) {
                (Some(c), Some(p)) => format!("{:.2}x vs prior {:.2}x", c, p),
                _ => "Unavailable".into(),
            },
        },
    ];

    let score = components.iter().filter(|c| c.passed == Some(true)).count() as u8;
    let max_available = components.iter().filter(|c| c.passed.is_some()).count() as u8;
    PiotroskiResult {
        score,
        max_available,
        components,
    }
}

pub fn compute_altman_z(
    latest: &AnnualFinancials,
    market_cap: f64,
    is_manufacturing: bool,
) -> (Option<f64>, String) {
    let ta = match latest.total_assets.filter(|a| *a > 0.0) {
        Some(a) => a,
        None => return (None, "Unavailable".into()),
    };
    let tl = match latest.total_liabilities.filter(|l| *l > 0.0) {
        Some(l) => l,
        None => return (None, "Unavailable".into()),
    };
    let wc = match (latest.current_assets, latest.current_liabilities) {
        (Some(ca), Some(cl)) => ca - cl,
        _ => return (None, "Unavailable".into()),
    };
    let re = latest.retained_earnings.unwrap_or(0.0);
    let ebit = latest.operating_income.unwrap_or(0.0);
    let sales = latest.revenue.unwrap_or(0.0);

    let x1 = wc / ta;
    let x2 = re / ta;
    let x3 = ebit / ta;
    let x4 = market_cap / tl;
    let x5 = sales / ta;

    if is_manufacturing {
        let z = 1.2 * x1 + 1.4 * x2 + 3.3 * x3 + 0.6 * x4 + 1.0 * x5;
        let zone = if z > 2.99 {
            "Safe Zone"
        } else if z >= 1.81 {
            "Grey Zone"
        } else {
            "Distress Zone"
        };
        (Some(round2(z)), zone.to_string())
    } else {
        // Altman Z''-Score for non-manufacturing firms
        let z = 6.56 * x1 + 3.26 * x2 + 6.72 * x3 + 1.05 * x4;
        let zone = if z > 2.60 {
            "Safe Zone"
        } else if z >= 1.10 {
            "Grey Zone"
        } else {
            "Distress Zone"
        };
        (Some(round2(z)), zone.to_string())
    }
}

pub fn evaluate_fundamentals(
    symbol: &str,
    sector: &str,
    wacc: f64,
    history: &[AnnualFinancials],
    quote: &MarketQuoteSnapshot,
    estimates: &AnalystEstimateSummary,
    valuation_score: f64,
    risk_penalty: f64,
    as_of_date: &str,
) -> FundamentalScores {
    let latest = history.last();
    let prev = if history.len() >= 2 {
        Some(&history[history.len() - 2])
    } else {
        None
    };
    let three_y_ago = if history.len() >= 4 {
        Some(&history[history.len() - 4])
    } else {
        None
    };

    let sec_src = latest
        .and_then(|f| f.sec_filing_url.clone())
        .unwrap_or_else(|| "SEC EDGAR 10-K XBRL".to_string());

    // --- 1. BUSINESS QUALITY ---
    let roic_series: Vec<f64> = history.iter().filter_map(compute_roic_for_year).collect();
    let roic_latest = latest.and_then(compute_roic_for_year);
    let roic_3y_med = if roic_series.len() >= 3 {
        median(roic_series[roic_series.len() - 3..].to_vec())
    } else {
        roic_latest
    };
    let roic_used = roic_3y_med.or(roic_latest);
    let roic_minus_wacc = roic_used.map(|r| r - wacc * 100.0);

    let gp_assets = latest.and_then(|f| match (f.gross_profit, f.total_assets) {
        (Some(g), Some(a)) if a > 0.0 => Some((g / a) * 100.0),
        _ => None,
    });
    let op_margin = latest.and_then(|f| match (f.operating_income, f.revenue) {
        (Some(o), Some(r)) if r > 0.0 => Some((o / r) * 100.0),
        _ => None,
    });
    let gross_margin = latest.and_then(|f| match (f.gross_profit, f.revenue) {
        (Some(g), Some(r)) if r > 0.0 => Some((g / r) * 100.0),
        _ => None,
    });
    let net_margin = latest.and_then(|f| match (f.net_income, f.revenue) {
        (Some(n), Some(r)) if r > 0.0 => Some((n / r) * 100.0),
        _ => None,
    });
    let roe = latest.and_then(|f| match (f.net_income, f.shareholders_equity) {
        (Some(n), Some(e)) if e > 0.0 => Some((n / e) * 100.0),
        _ => None,
    });
    let roa = latest.and_then(|f| match (f.net_income, f.total_assets) {
        (Some(n), Some(a)) if a > 0.0 => Some((n / a) * 100.0),
        _ => None,
    });

    // Operating margin stability (std dev over available years)
    let om_series: Vec<f64> = history
        .iter()
        .filter_map(|f| match (f.operating_income, f.revenue) {
            (Some(o), Some(r)) if r > 0.0 => Some((o / r) * 100.0),
            _ => None,
        })
        .collect();
    let margin_stab_score = if om_series.len() >= 3 {
        let mean = om_series.iter().sum::<f64>() / om_series.len() as f64;
        let var = om_series.iter().map(|x| (x - mean).powi(2)).sum::<f64>() / om_series.len() as f64;
        let sd = var.sqrt();
        Some((100.0 - sd * 7.5).clamp(15.0, 100.0))
    } else {
        None
    };

    // Evidence-backed deterministic Economic Moat proxy grounded in audited margins, ROIC durability, and R&D/scale
    let pricing_power = gross_margin.map(|gm| (gm / 65.0 * 20.0).clamp(4.0, 20.0)).unwrap_or(10.0);
    let switching_costs = match sector {
        "Software" | "AI Infrastructure" | "Healthcare" => 17.5,
        "Semiconductors" | "Biotechnology" => 15.5,
        "Consumer Staples" | "Retail" => 14.0,
        _ => 12.0,
    };
    let comp_adv = roic_used.map(|r| (r / 25.0 * 20.0).clamp(4.0, 20.0)).unwrap_or(10.0);
    let ip_score = latest
        .and_then(|f| match (f.research_development, f.revenue) {
            (Some(rd), Some(r)) if r > 0.0 => Some(((rd / r) * 100.0 / 15.0 * 20.0).clamp(6.0, 20.0)),
            _ => None,
        })
        .unwrap_or(12.0);
    let mkt_pos = if quote.market_cap >= 150e9 {
        18.0
    } else if quote.market_cap >= 40e9 {
        15.0
    } else {
        12.0
    };
    let moat_total = round2((pricing_power + switching_costs + comp_adv + ip_score + mkt_pos).clamp(0.0, 100.0));
    let moat = MoatBreakdown {
        pricing_power: round2(pricing_power),
        switching_costs: round2(switching_costs),
        competitive_advantages: round2(comp_adv),
        intellectual_property: round2(ip_score),
        market_position: round2(mkt_pos),
        total: moat_total,
        evidence_date: as_of_date.to_string(),
        evidence_summary: format!(
            "Grounded in SEC 10-K audited gross margin ({:.1}%), 3Y median ROIC ({:.1}%), and sector positioning ({}).",
            gross_margin.unwrap_or(0.0),
            roic_used.unwrap_or(0.0),
            sector
        ),
    };

    // Management quality grounded in capital allocation (ROIC spread + disciplined share count)
    let dil_yoy = safe_yoy_pct(
        prev.and_then(|f| f.diluted_shares),
        latest.and_then(|f| f.diluted_shares),
    );
    let mgmt_score = Some(
        (50.0
            + roic_minus_wacc.unwrap_or(0.0).clamp(-15.0, 25.0) * 1.4
            + if dil_yoy.unwrap_or(1.0) <= 0.5 { 15.0 } else { -10.0 })
        .clamp(20.0, 96.0),
    );

    let quality = weighted_category(
        "Business Quality",
        vec![
            ScoreTrace {
                metric: "ROIC (3Y Median)".into(),
                value: roic_used.map(round2),
                formatted_value: roic_used.map(|v| format!("{:.2}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: roic_used.map(score_roic),
                weight_original: 0.25,
                weight_effective: 0.0,
                formula: "NOPAT / Invested Capital (3-Year Median)".into(),
                calculation_detail: format!("3Y median across {} annual 10-K observations", roic_series.len()),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "ROIC minus WACC".into(),
                value: roic_minus_wacc.map(round2),
                formatted_value: roic_minus_wacc.map(|v| format!("{:+.2}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: roic_minus_wacc.map(|s| ((s + 5.0) * 4.0).clamp(0.0, 100.0)),
                weight_original: 0.15,
                weight_effective: 0.0,
                formula: "ROIC - Sector WACC".into(),
                calculation_detail: format!("Compared against sector WACC {:.1}%", wacc * 100.0),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Gross Profit / Assets".into(),
                value: gp_assets.map(round2),
                formatted_value: gp_assets.map(|v| format!("{:.2}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: gp_assets.map(|v| (v * 2.2).clamp(0.0, 100.0)),
                weight_original: 0.15,
                weight_effective: 0.0,
                formula: "Gross Profit / Total Assets (Novy-Marx)".into(),
                calculation_detail: "Novy-Marx gross profitability factor".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Operating Margin".into(),
                value: op_margin.map(round2),
                formatted_value: op_margin.map(|v| format!("{:.2}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: op_margin.map(|m| (m * 2.8).clamp(0.0, 100.0)),
                weight_original: 0.10,
                weight_effective: 0.0,
                formula: "Operating Income / Total Revenue".into(),
                calculation_detail: "Latest annual 10-K operating margin".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Margin Stability".into(),
                value: margin_stab_score.map(round2),
                formatted_value: margin_stab_score.map(|v| format!("{:.1}/100", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: margin_stab_score,
                weight_original: 0.10,
                weight_effective: 0.0,
                formula: "100 - 7.5 * StdDev(Operating Margin)".into(),
                calculation_detail: format!("Measured across {} annual filings", om_series.len()),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Economic Moat".into(),
                value: Some(moat.total),
                formatted_value: format!("{:.1}/100", moat.total),
                raw_score: Some(moat.total),
                weight_original: 0.15,
                weight_effective: 0.0,
                formula: "Pricing Power + Switching Costs + Competitive Adv + IP + Market Position (5x20)".into(),
                calculation_detail: moat.evidence_summary.clone(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Management Quality".into(),
                value: mgmt_score.map(round2),
                formatted_value: mgmt_score.map(|v| format!("{:.1}/100", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: mgmt_score,
                weight_original: 0.10,
                weight_effective: 0.0,
                formula: "Capital Allocation (ROIC Spread + Share Count Discipline)".into(),
                calculation_detail: format!("YoY share change: {:.2}%", dil_yoy.unwrap_or(0.0)),
                source: sec_src.clone(),
            },
        ],
    );

    // --- 2. GROWTH ---
    let rev_yoy = safe_yoy_pct(prev.and_then(|f| f.revenue), latest.and_then(|f| f.revenue));
    let rev_yoy_prev = if history.len() >= 3 {
        safe_yoy_pct(history[history.len() - 3].revenue, prev.and_then(|f| f.revenue))
    } else {
        None
    };
    let rev_cagr3 = safe_cagr_pct(
        three_y_ago.and_then(|f| f.revenue),
        latest.and_then(|f| f.revenue),
        3,
    );
    let eps_yoy = safe_yoy_pct(prev.and_then(|f| f.eps_diluted), latest.and_then(|f| f.eps_diluted));
    let eps_cagr3 = safe_cagr_pct(
        three_y_ago.and_then(|f| f.eps_diluted),
        latest.and_then(|f| f.eps_diluted),
        3,
    );
    let fcf_yoy = safe_yoy_pct(
        prev.and_then(|f| f.free_cash_flow),
        latest.and_then(|f| f.free_cash_flow),
    );
    let opinc_yoy = safe_yoy_pct(
        prev.and_then(|f| f.operating_income),
        latest.and_then(|f| f.operating_income),
    );
    let rev_accel = match (rev_yoy, rev_yoy_prev) {
        (Some(c), Some(p)) => Some(c - p),
        _ => None,
    };
    let mut pos_rev_years = 0usize;
    let mut total_rev_pairs = 0usize;
    for w in history.windows(2) {
        if let (Some(a), Some(b)) = (w[0].revenue, w[1].revenue) {
            total_rev_pairs += 1;
            if b > a {
                pos_rev_years += 1;
            }
        }
    }
    let growth_cons = if total_rev_pairs > 0 {
        Some((pos_rev_years as f64 / total_rev_pairs as f64) * 100.0)
    } else {
        None
    };

    let growth_class = match (rev_yoy, rev_accel, latest.and_then(|f| f.net_income), prev.and_then(|f| f.net_income)) {
        (_, _, Some(ni_c), Some(ni_p)) if ni_p <= 0.0 && ni_c > 0.0 => "Turnaround Recovery",
        (Some(r), Some(a), _, _) if r >= 15.0 && a > 2.0 => "Accelerating Growth",
        (Some(r), Some(a), _, _) if r >= 10.0 && a < -3.0 => "Decelerating Growth",
        (Some(r), _, _, _) if r >= 10.0 => "Steady Compounding",
        (Some(r), _, _, _) if r >= 0.0 => "Mature / Moderate",
        _ => "Contraction / Cyclical",
    }
    .to_string();

    let growth = weighted_category(
        "Growth",
        vec![
            ScoreTrace {
                metric: "Revenue Growth YoY".into(),
                value: rev_yoy.map(round2),
                formatted_value: rev_yoy.map(|v| format!("{:+.2}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: rev_yoy.map(score_growth_rate),
                weight_original: 0.15,
                weight_effective: 0.0,
                formula: "(Rev_t - Rev_{t-1}) / Rev_{t-1}".into(),
                calculation_detail: "Annual 10-K revenue change".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Revenue CAGR 3Y".into(),
                value: rev_cagr3.map(round2),
                formatted_value: rev_cagr3.map(|v| format!("{:+.2}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: rev_cagr3.map(score_growth_rate),
                weight_original: 0.15,
                weight_effective: 0.0,
                formula: "(Rev_t / Rev_{t-3})^(1/3) - 1".into(),
                calculation_detail: "Suppressed when base revenue <= 0".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "EPS Growth YoY".into(),
                value: eps_yoy.map(round2),
                formatted_value: eps_yoy.map(|v| format!("{:+.2}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: eps_yoy.map(score_growth_rate),
                weight_original: 0.15,
                weight_effective: 0.0,
                formula: "(EPS_t - EPS_{t-1}) / EPS_{t-1}".into(),
                calculation_detail: "Diluted GAAP EPS YoY".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "EPS CAGR 3Y".into(),
                value: eps_cagr3.map(round2),
                formatted_value: eps_cagr3.map(|v| format!("{:+.2}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: eps_cagr3.map(score_growth_rate),
                weight_original: 0.15,
                weight_effective: 0.0,
                formula: "(EPS_t / EPS_{t-3})^(1/3) - 1".into(),
                calculation_detail: "Suppressed for negative/zero base EPS".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Free Cash Flow Growth".into(),
                value: fcf_yoy.map(round2),
                formatted_value: fcf_yoy.map(|v| format!("{:+.2}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: fcf_yoy.map(score_growth_rate),
                weight_original: 0.15,
                weight_effective: 0.0,
                formula: "(FCF_t - FCF_{t-1}) / FCF_{t-1}".into(),
                calculation_detail: "FCF = OCF - CapEx".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Operating Income Growth".into(),
                value: opinc_yoy.map(round2),
                formatted_value: opinc_yoy.map(|v| format!("{:+.2}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: opinc_yoy.map(score_growth_rate),
                weight_original: 0.10,
                weight_effective: 0.0,
                formula: "(EBIT_t - EBIT_{t-1}) / EBIT_{t-1}".into(),
                calculation_detail: "Core operating earnings expansion".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Revenue Acceleration".into(),
                value: rev_accel.map(round2),
                formatted_value: rev_accel.map(|v| format!("{:+.2} pp", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: rev_accel.map(|a| (55.0 + a * 3.5).clamp(0.0, 100.0)),
                weight_original: 0.10,
                weight_effective: 0.0,
                formula: "RevGrowth_t - RevGrowth_{t-1}".into(),
                calculation_detail: format!("Classification: {}", growth_class),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Growth Consistency".into(),
                value: growth_cons.map(round2),
                formatted_value: growth_cons.map(|v| format!("{:.0}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: growth_cons,
                weight_original: 0.05,
                weight_effective: 0.0,
                formula: "Positive Revenue Growth Years / Observed Transitions".into(),
                calculation_detail: format!("{}/{} positive revenue years", pos_rev_years, total_rev_pairs),
                source: sec_src.clone(),
            },
        ],
    );

    // --- 3. FINANCIAL HEALTH ---
    let piotroski = compute_piotroski(history);
    let piotroski_score = if piotroski.max_available >= 5 {
        Some((piotroski.score as f64 / piotroski.max_available as f64) * 100.0)
    } else {
        None
    };

    let ebitda = latest.and_then(|f| {
        f.operating_income
            .map(|o| o + f.depreciation_amortization.unwrap_or(0.0))
    });
    let net_debt = latest.and_then(|f| {
        f.total_debt
            .map(|d| d - f.cash_and_short_term_investments.unwrap_or(0.0))
    });
    let net_debt_ebitda = match (net_debt, ebitda) {
        (Some(nd), Some(eb)) if eb > 0.0 => Some(nd / eb),
        _ => None,
    };
    let int_cov = latest.and_then(|f| match (f.operating_income, f.interest_expense) {
        (Some(o), Some(i)) if i > 0.0 => Some(o / i),
        (Some(o), None) if o > 0.0 => Some(25.0),
        _ => None,
    });
    let curr_ratio = latest.and_then(|f| match (f.current_assets, f.current_liabilities) {
        (Some(ca), Some(cl)) if cl > 0.0 => Some(ca / cl),
        _ => None,
    });
    let quick_ratio = latest.and_then(|f| match (f.current_assets, f.current_liabilities) {
        (Some(ca), Some(cl)) if cl > 0.0 => Some((ca - f.inventory.unwrap_or(0.0)) / cl),
        _ => None,
    });
    let d_to_e = latest.and_then(|f| match (f.total_debt, f.shareholders_equity) {
        (Some(d), Some(e)) if e > 0.0 => Some(d / e),
        _ => None,
    });
    let (dil_class, dil_score) = dil_yoy
        .map(classify_dilution)
        .unwrap_or(("Unavailable", 60.0));
    let liq_reserves = latest.and_then(|f| match (f.cash_and_short_term_investments, f.total_debt) {
        (Some(c), Some(d)) if d > 0.0 => Some((c / d * 80.0).clamp(15.0, 100.0)),
        (Some(c), _) if c > 0.0 => Some(95.0),
        _ => None,
    });

    let is_mfg = matches!(
        sector,
        "Semiconductors" | "AI Infrastructure" | "Manufacturing" | "Oil & Gas" | "Renewable Energy"
    );
    let (altman_z, altman_zone) = latest
        .map(|f| compute_altman_z(f, quote.market_cap, is_mfg))
        .unwrap_or((None, "Unavailable".into()));

    let financial_health = weighted_category(
        "Financial Health",
        vec![
            ScoreTrace {
                metric: "Piotroski F-Score".into(),
                value: Some(piotroski.score as f64),
                formatted_value: format!("{}/{}", piotroski.score, piotroski.max_available),
                raw_score: piotroski_score,
                weight_original: 0.25,
                weight_effective: 0.0,
                formula: "Sum of 9 binary profitability, leverage & efficiency signals".into(),
                calculation_detail: format!("{} passed out of {} available checks", piotroski.score, piotroski.max_available),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Net Debt / EBITDA".into(),
                value: net_debt_ebitda.map(round2),
                formatted_value: net_debt_ebitda.map(|v| format!("{:.2}x", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: net_debt_ebitda.map(|x| {
                    if x <= 0.0 { 100.0 }
                    else if x <= 1.0 { 90.0 }
                    else if x <= 2.0 { 75.0 }
                    else if x <= 3.0 { 55.0 }
                    else if x <= 4.5 { 30.0 }
                    else { 10.0 }
                }),
                weight_original: 0.20,
                weight_effective: 0.0,
                formula: "(Total Debt - Cash & ST Inv) / (EBIT + D&A)".into(),
                calculation_detail: "Negative value indicates net cash balance sheet".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Interest Coverage".into(),
                value: int_cov.map(round2),
                formatted_value: int_cov.map(|v| format!("{:.1}x", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: int_cov.map(|ic| {
                    if ic >= 15.0 { 100.0 }
                    else if ic >= 8.0 { 85.0 }
                    else if ic >= 4.0 { 65.0 }
                    else if ic >= 2.0 { 40.0 }
                    else { 15.0 }
                }),
                weight_original: 0.15,
                weight_effective: 0.0,
                formula: "Operating Income / Interest Expense".into(),
                calculation_detail: "Debt service safety buffer".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Current Ratio".into(),
                value: curr_ratio.map(round2),
                formatted_value: curr_ratio.map(|v| format!("{:.2}x", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: curr_ratio.map(|cr| {
                    if cr >= 2.0 { 100.0 }
                    else if cr >= 1.5 { 85.0 }
                    else if cr >= 1.1 { 65.0 }
                    else if cr >= 0.85 { 45.0 }
                    else { 20.0 }
                }),
                weight_original: 0.10,
                weight_effective: 0.0,
                formula: "Current Assets / Current Liabilities".into(),
                calculation_detail: "Short-term working capital coverage".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Debt-to-Equity".into(),
                value: d_to_e.map(round2),
                formatted_value: d_to_e.map(|v| format!("{:.2}x", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: d_to_e.map(|de| {
                    if de <= 0.3 { 100.0 }
                    else if de <= 0.7 { 85.0 }
                    else if de <= 1.2 { 65.0 }
                    else if de <= 2.0 { 40.0 }
                    else { 15.0 }
                }),
                weight_original: 0.10,
                weight_effective: 0.0,
                formula: "Total Debt / Shareholders' Equity".into(),
                calculation_detail: "Book leverage structure".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Share Dilution".into(),
                value: dil_yoy.map(round2),
                formatted_value: dil_yoy.map(|v| format!("{:+.2}% ({})", v, dil_class)).unwrap_or_else(|| "N/A".into()),
                raw_score: dil_yoy.map(|_| dil_score),
                weight_original: 0.10,
                weight_effective: 0.0,
                formula: "(DilutedShares_t - DilutedShares_{t-1}) / DilutedShares_{t-1}".into(),
                calculation_detail: format!("Classification: {}", dil_class),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Liquidity & Reserves".into(),
                value: liq_reserves.map(round2),
                formatted_value: liq_reserves.map(|v| format!("{:.1}/100", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: liq_reserves,
                weight_original: 0.10,
                weight_effective: 0.0,
                formula: "Cash & ST Investments relative to Total Debt".into(),
                calculation_detail: "Balance-sheet cash reserve cushion".into(),
                source: sec_src.clone(),
            },
        ],
    );

    // --- 4. CASH FLOW QUALITY ---
    let fcf_margin = latest.and_then(|f| match (f.free_cash_flow, f.revenue) {
        (Some(fcf), Some(r)) if r > 0.0 => Some((fcf / r) * 100.0),
        _ => None,
    });
    let fcf_yield = latest
        .and_then(|f| f.free_cash_flow)
        .filter(|_| quote.market_cap > 0.0)
        .map(|fcf| (fcf / quote.market_cap) * 100.0);
    let ocf_ni = latest.and_then(|f| match (f.operating_cash_flow, f.net_income) {
        (Some(o), Some(ni)) if ni > 0.0 => Some(o / ni),
        _ => None,
    });
    let pos_fcf_years = history
        .iter()
        .filter(|f| f.free_cash_flow.map(|x| x > 0.0).unwrap_or(false))
        .count();
    let fcf_obs = history.iter().filter(|f| f.free_cash_flow.is_some()).count();
    let fcf_cons = if fcf_obs > 0 {
        Some((pos_fcf_years as f64 / fcf_obs as f64) * 100.0)
    } else {
        None
    };
    let accrual_ratio = latest.and_then(|f| match (f.net_income, f.operating_cash_flow, f.total_assets) {
        (Some(ni), Some(o), Some(a)) if a > 0.0 => Some(((ni - o) / a) * 100.0),
        _ => None,
    });
    let cap_eff = latest.and_then(|f| match (f.capex, f.operating_cash_flow) {
        (Some(c), Some(o)) if o > 0.0 => Some(((1.0 - (c / o).clamp(0.0, 1.2)) * 100.0).clamp(0.0, 100.0)),
        _ => None,
    });
    let sbc_rev = latest.and_then(|f| match (f.stock_based_compensation, f.revenue) {
        (Some(s), Some(r)) if r > 0.0 => Some((s / r) * 100.0),
        _ => None,
    });

    // Earnings quality concern flags (never concluding fraud — always providing reasonable alternatives)
    let mut eq_flags = Vec::new();
    if let Some(ratio) = ocf_ni {
        if ratio < 0.75 {
            eq_flags.push(EarningsQualityFlag {
                flag: "Operating Cash Flow Lagging Net Income".into(),
                severity: "Monitor".into(),
                observation: format!("OCF / Net Income is {:.2}x (< 0.75x).", ratio),
                reasonable_alternatives: "May reflect seasonal working-capital investment, rapid order-book expansion, or timing of tax payments rather than earnings distortion.".into(),
            });
        }
    }
    if let Some(sr) = sbc_rev {
        if sr > 10.0 {
            eq_flags.push(EarningsQualityFlag {
                flag: "Elevated Stock-Based Compensation".into(),
                severity: "Monitor".into(),
                observation: format!("SBC equals {:.2}% of revenue (> 10%).", sr),
                reasonable_alternatives: "Common among high-growth software/semiconductor firms competing for engineering talent; inspect net buyback offset and diluted share growth.".into(),
            });
        }
    }
    if let (Some(ar_c), Some(ar_p), Some(r_yoy)) = (
        latest.and_then(|f| f.accounts_receivable),
        prev.and_then(|f| f.accounts_receivable),
        rev_yoy,
    ) {
        if ar_p > 0.0 {
            let ar_g = ((ar_c - ar_p) / ar_p) * 100.0;
            if ar_g > r_yoy + 12.0 {
                eq_flags.push(EarningsQualityFlag {
                    flag: "Receivables Growing Faster Than Revenue".into(),
                    severity: "Monitor".into(),
                    observation: format!("Receivables grew {:+.1}% YoY vs revenue {:+.1}%.", ar_g, r_yoy),
                    reasonable_alternatives: "Can stem from back-end loaded Q4 enterprise billings, multi-year customer contracts, or channel mix shifts.".into(),
                });
            }
        }
    }

    let cash_flow = weighted_category(
        "Cash Flow Quality",
        vec![
            ScoreTrace {
                metric: "Free Cash Flow Margin".into(),
                value: fcf_margin.map(round2),
                formatted_value: fcf_margin.map(|v| format!("{:.2}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: fcf_margin.map(score_fcf_margin),
                weight_original: 0.25,
                weight_effective: 0.0,
                formula: "(Operating Cash Flow - CapEx) / Revenue".into(),
                calculation_detail: "Audited 10-K cash conversion efficiency".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "OCF / Net Income".into(),
                value: ocf_ni.map(round2),
                formatted_value: ocf_ni.map(|v| format!("{:.2}x", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: ocf_ni.map(|r| {
                    if r >= 1.25 { 100.0 }
                    else if r >= 1.0 { 90.0 }
                    else if r >= 0.85 { 75.0 }
                    else if r >= 0.65 { 50.0 }
                    else { 20.0 }
                }),
                weight_original: 0.20,
                weight_effective: 0.0,
                formula: "Operating Cash Flow / Net Income".into(),
                calculation_detail: "Earnings-to-cash conversion ratio".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "FCF Consistency".into(),
                value: fcf_cons.map(round2),
                formatted_value: fcf_cons.map(|v| format!("{:.0}% ({}/{})", v, pos_fcf_years, fcf_obs)).unwrap_or_else(|| "N/A".into()),
                raw_score: fcf_cons,
                weight_original: 0.20,
                weight_effective: 0.0,
                formula: "Positive FCF Years / Total Observed Years".into(),
                calculation_detail: "Multi-year cash generation durability".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Accrual Ratio".into(),
                value: accrual_ratio.map(round2),
                formatted_value: accrual_ratio.map(|v| format!("{:+.2}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: accrual_ratio.map(|a| {
                    if a <= -4.0 { 100.0 }
                    else if a <= 0.0 { 85.0 }
                    else if a <= 4.0 { 65.0 }
                    else if a <= 8.0 { 40.0 }
                    else { 15.0 }
                }),
                weight_original: 0.15,
                weight_effective: 0.0,
                formula: "(Net Income - Operating Cash Flow) / Total Assets".into(),
                calculation_detail: "Lower/negative accrual ratio indicates stronger cash backing".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Capital Efficiency".into(),
                value: cap_eff.map(round2),
                formatted_value: cap_eff.map(|v| format!("{:.1}/100", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: cap_eff,
                weight_original: 0.10,
                weight_effective: 0.0,
                formula: "1 - (CapEx / Operating Cash Flow)".into(),
                calculation_detail: "Share of operating cash retained after maintenance/growth CapEx".into(),
                source: sec_src.clone(),
            },
            ScoreTrace {
                metric: "Stock-Based Compensation".into(),
                value: sbc_rev.map(round2),
                formatted_value: sbc_rev.map(|v| format!("{:.2}% rev", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: sbc_rev.map(|s| {
                    if s <= 2.0 { 100.0 }
                    else if s <= 5.0 { 85.0 }
                    else if s <= 10.0 { 60.0 }
                    else if s <= 15.0 { 35.0 }
                    else { 15.0 }
                }),
                weight_original: 0.10,
                weight_effective: 0.0,
                formula: "Stock-Based Compensation / Revenue".into(),
                calculation_detail: "Lower SBC/Revenue protects real shareholder FCF".into(),
                source: sec_src.clone(),
            },
        ],
    );

    // --- 5. EARNINGS MOMENTUM ---
    let est_src = match estimates.data_class {
        market_data::RedistributionStatus::SyntheticDemoMarketPrice => "Synthetic Reference Consensus (public-safe demo)",
        _ => "Moomoo Private Consensus (local only)",
    };
    let guid_score = match estimates.guidance_trend.as_str() {
        "raised" => Some(90.0),
        "maintained" => Some(65.0),
        "lowered" => Some(25.0),
        _ => None,
    };
    let earnings_momentum = weighted_category(
        "Earnings Momentum",
        vec![
            ScoreTrace {
                metric: "EPS Revision 30D".into(),
                value: estimates.eps_revision_30d_pct,
                formatted_value: estimates.eps_revision_30d_pct.map(|v| format!("{:+.2}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: estimates.eps_revision_30d_pct.map(|v| (55.0 + v * 9.0).clamp(0.0, 100.0)),
                weight_original: 0.25,
                weight_effective: 0.0,
                formula: "30-day consensus EPS estimate revision (%)".into(),
                calculation_detail: "Same fiscal period consensus shift".into(),
                source: est_src.into(),
            },
            ScoreTrace {
                metric: "EPS Revision 90D".into(),
                value: estimates.eps_revision_90d_pct,
                formatted_value: estimates.eps_revision_90d_pct.map(|v| format!("{:+.2}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: estimates.eps_revision_90d_pct.map(|v| (55.0 + v * 6.0).clamp(0.0, 100.0)),
                weight_original: 0.15,
                weight_effective: 0.0,
                formula: "90-day consensus EPS estimate revision (%)".into(),
                calculation_detail: "Medium-term revision trend".into(),
                source: est_src.into(),
            },
            ScoreTrace {
                metric: "Earnings Surprise".into(),
                value: estimates.last_eps_surprise_pct,
                formatted_value: estimates.last_eps_surprise_pct.map(|v| format!("{:+.2}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: estimates.last_eps_surprise_pct.map(|v| (55.0 + v * 5.0).clamp(0.0, 100.0)),
                weight_original: 0.15,
                weight_effective: 0.0,
                formula: "(Actual EPS - Consensus EPS) / |Consensus EPS|".into(),
                calculation_detail: format!("{} consecutive quarterly beats", estimates.consecutive_beats),
                source: est_src.into(),
            },
            ScoreTrace {
                metric: "Revenue Surprise".into(),
                value: estimates.last_revenue_surprise_pct,
                formatted_value: estimates.last_revenue_surprise_pct.map(|v| format!("{:+.2}%", v)).unwrap_or_else(|| "N/A".into()),
                raw_score: estimates.last_revenue_surprise_pct.map(|v| (55.0 + v * 10.0).clamp(0.0, 100.0)),
                weight_original: 0.10,
                weight_effective: 0.0,
                formula: "(Actual Revenue - Consensus Revenue) / Consensus Revenue".into(),
                calculation_detail: "Top-line execution vs consensus".into(),
                source: est_src.into(),
            },
            ScoreTrace {
                metric: "Management Guidance".into(),
                value: guid_score,
                formatted_value: estimates.guidance_trend.clone(),
                raw_score: guid_score,
                weight_original: 0.20,
                weight_effective: 0.0,
                formula: "Raised=90, Maintained=65, Lowered=25".into(),
                calculation_detail: format!("Latest guidance direction: {}", estimates.guidance_trend),
                source: est_src.into(),
            },
            ScoreTrace {
                metric: "Earnings Consistency".into(),
                value: Some((estimates.consecutive_beats as f64 * 22.0 + 12.0).min(100.0)),
                formatted_value: format!("{} beats", estimates.consecutive_beats),
                raw_score: Some((estimates.consecutive_beats as f64 * 22.0 + 12.0).min(100.0)),
                weight_original: 0.10,
                weight_effective: 0.0,
                formula: "Consecutive beat streak consistency".into(),
                calculation_detail: format!("{} consecutive beats observed", estimates.consecutive_beats),
                source: est_src.into(),
            },
            ScoreTrace {
                metric: "Analyst Revision Breadth".into(),
                value: estimates.num_analysts.map(|n| n as f64),
                formatted_value: estimates.num_analysts.map(|n| format!("{} analysts", n)).unwrap_or_else(|| "N/A".into()),
                raw_score: estimates.num_analysts.map(|n| ((n as f64 / 30.0) * 100.0).clamp(35.0, 100.0)),
                weight_original: 0.05,
                weight_effective: 0.0,
                formula: "Analyst coverage depth and revision agreement".into(),
                calculation_detail: "Coverage breadth indicator".into(),
                source: est_src.into(),
            },
        ],
    );

    // --- DATA CONFIDENCE ENGINE ---
    let avg_cov = (quality.coverage_pct
        + growth.coverage_pct
        + financial_health.coverage_pct
        + cash_flow.coverage_pct
        + earnings_momentum.coverage_pct)
        / 5.0;
    let source_rel = if !history.is_empty() { 92.0 } else { 40.0 };
    let freshness = if !history.is_empty() { 88.0 } else { 30.0 };
    let cross_src = if !history.is_empty() && quote.price > 0.0 {
        84.0
    } else {
        50.0
    };
    let hist_cov = ((history.len() as f64 / 5.0) * 100.0).clamp(0.0, 100.0);
    let conf_score = round2(
        0.35 * avg_cov
            + 0.25 * source_rel
            + 0.20 * freshness
            + 0.15 * cross_src
            + 0.05 * hist_cov,
    );
    let conf_class = if conf_score >= 90.0 {
        "High"
    } else if conf_score >= 75.0 {
        "Good"
    } else if conf_score >= 60.0 {
        "Limited"
    } else {
        "Insufficient"
    }
    .to_string();

    let mut all_excluded = Vec::new();
    all_excluded.extend(quality.excluded_metrics.clone());
    all_excluded.extend(growth.excluded_metrics.clone());
    all_excluded.extend(financial_health.excluded_metrics.clone());
    all_excluded.extend(cash_flow.excluded_metrics.clone());
    all_excluded.extend(earnings_momentum.excluded_metrics.clone());

    let data_confidence = DataConfidenceResult {
        score: conf_score,
        classification: conf_class,
        weighted_coverage_pct: round2(avg_cov),
        completeness: round2(avg_cov),
        source_reliability: source_rel,
        freshness,
        cross_source_consistency: cross_src,
        historical_coverage: round2(hist_cov),
        eligible_for_official_score: avg_cov >= 80.0 && !history.is_empty(),
        eligible_for_watchlist: conf_score >= 75.0 && avg_cov >= 80.0,
        excluded_metrics: all_excluded,
    };

    let lt = composite_long_term_score(
        quality.score,
        growth.score,
        financial_health.score,
        cash_flow.score,
        earnings_momentum.score,
        valuation_score,
        risk_penalty,
    );
    let sw = composite_swing_score(
        quality.score,
        growth.score,
        financial_health.score,
        cash_flow.score,
        earnings_momentum.score,
        valuation_score,
        risk_penalty,
    );
    let (lt_g, lt_l) = grade_for_score(lt);
    let (sw_g, sw_l) = grade_for_score(sw);

    let _ = symbol; // retained for tracing hooks

    FundamentalScores {
        long_term_score: lt,
        long_term_grade: lt_g.into(),
        long_term_grade_label: lt_l.into(),
        swing_score: sw,
        swing_grade: sw_g.into(),
        swing_grade_label: sw_l.into(),
        quality,
        growth,
        financial_health,
        cash_flow,
        earnings_momentum,
        valuation_score: round2(valuation_score),
        risk_penalty: round2(risk_penalty),
        piotroski,
        altman_z_score: altman_z,
        altman_zone,
        moat,
        growth_classification: growth_class,
        dilution_classification: dil_class.into(),
        earnings_quality_flags: eq_flags,
        key_metrics: KeyFundamentalMetrics {
            roic_pct: roic_latest.map(round2),
            roic_3y_median_pct: roic_3y_med.map(round2),
            roic_minus_wacc_pct: roic_minus_wacc.map(round2),
            roe_pct: roe.map(round2),
            roa_pct: roa.map(round2),
            gross_margin_pct: gross_margin.map(round2),
            operating_margin_pct: op_margin.map(round2),
            net_margin_pct: net_margin.map(round2),
            gross_profit_to_assets_pct: gp_assets.map(round2),
            revenue_growth_yoy_pct: rev_yoy.map(round2),
            revenue_cagr_3y_pct: rev_cagr3.map(round2),
            eps_growth_yoy_pct: eps_yoy.map(round2),
            eps_cagr_3y_pct: eps_cagr3.map(round2),
            fcf_growth_yoy_pct: fcf_yoy.map(round2),
            fcf_margin_pct: fcf_margin.map(round2),
            fcf_yield_pct: fcf_yield.map(round2),
            ocf_to_net_income: ocf_ni.map(round2),
            accrual_ratio_pct: accrual_ratio.map(round2),
            sbc_to_revenue_pct: sbc_rev.map(round2),
            net_debt_to_ebitda: net_debt_ebitda.map(round2),
            interest_coverage: int_cov.map(round2),
            current_ratio: curr_ratio.map(round2),
            quick_ratio: quick_ratio.map(round2),
            debt_to_equity: d_to_e.map(round2),
            share_dilution_yoy_pct: dil_yoy.map(round2),
        },
        sector_peer_count: 0,
        sector_blended: false,
        data_confidence,
    }
}

/// Apply sector percentile blending (0.60 * Absolute + 0.40 * SectorPercentile)
/// when sector peer sample >= 3.
pub fn apply_sector_percentile_blending(items: &mut [(String, FundamentalScores)]) {
    use std::collections::HashMap;
    let mut by_sector: HashMap<String, Vec<usize>> = HashMap::new();
    for (idx, (sector, _)) in items.iter().enumerate() {
        by_sector.entry(sector.clone()).or_default().push(idx);
    }
    for indices in by_sector.values() {
        let n = indices.len();
        for &idx in indices {
            items[idx].1.sector_peer_count = n;
        }
        if n < 3 {
            continue;
        }
        let blend_field = |vals: Vec<f64>, my_val: f64| -> f64 {
            let below = vals.iter().filter(|&&v| v < my_val).count() as f64;
            let equal = vals.iter().filter(|&&v| (v - my_val).abs() < 1e-9).count() as f64;
            let pct = ((below + 0.5 * equal) / vals.len() as f64) * 100.0;
            round2((0.60 * my_val + 0.40 * pct).clamp(0.0, 100.0))
        };

        let q_vals: Vec<f64> = indices.iter().map(|&i| items[i].1.quality.score).collect();
        let g_vals: Vec<f64> = indices.iter().map(|&i| items[i].1.growth.score).collect();
        let h_vals: Vec<f64> = indices.iter().map(|&i| items[i].1.financial_health.score).collect();
        let c_vals: Vec<f64> = indices.iter().map(|&i| items[i].1.cash_flow.score).collect();

        for &idx in indices {
            let s = &mut items[idx].1;
            s.quality.score = blend_field(q_vals.clone(), s.quality.score);
            s.growth.score = blend_field(g_vals.clone(), s.growth.score);
            s.financial_health.score = blend_field(h_vals.clone(), s.financial_health.score);
            s.cash_flow.score = blend_field(c_vals.clone(), s.cash_flow.score);
            s.sector_blended = true;
            s.long_term_score = composite_long_term_score(
                s.quality.score,
                s.growth.score,
                s.financial_health.score,
                s.cash_flow.score,
                s.earnings_momentum.score,
                s.valuation_score,
                s.risk_penalty,
            );
            s.swing_score = composite_swing_score(
                s.quality.score,
                s.growth.score,
                s.financial_health.score,
                s.cash_flow.score,
                s.earnings_momentum.score,
                s.valuation_score,
                s.risk_penalty,
            );
            let (lt_g, lt_l) = grade_for_score(s.long_term_score);
            let (sw_g, sw_l) = grade_for_score(s.swing_score);
            s.long_term_grade = lt_g.into();
            s.long_term_grade_label = lt_l.into();
            s.swing_grade = sw_g.into();
            s.swing_grade_label = sw_l.into();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deterministic_fixture_alpha() {
        assert_eq!(composite_long_term_score(95.0, 85.0, 90.0, 90.0, 75.0, 85.0, 0.0), 88.00);
        assert_eq!(composite_swing_score(95.0, 85.0, 90.0, 90.0, 75.0, 85.0, 0.0), 84.00);
    }

    #[test]
    fn deterministic_fixture_nova() {
        assert_eq!(composite_long_term_score(80.0, 95.0, 75.0, 70.0, 100.0, 60.0, 0.0), 78.00);
        assert_eq!(composite_swing_score(80.0, 95.0, 75.0, 70.0, 100.0, 60.0, 0.0), 86.50);
    }

    #[test]
    fn deterministic_fixture_orbit() {
        assert_eq!(composite_long_term_score(90.0, 65.0, 95.0, 95.0, 40.0, 95.0, 0.0), 83.75);
        assert_eq!(composite_swing_score(90.0, 65.0, 95.0, 95.0, 40.0, 95.0, 0.0), 69.00);
    }

    #[test]
    fn deterministic_fixture_zen() {
        assert_eq!(composite_long_term_score(40.0, 95.0, 30.0, 20.0, 90.0, 80.0, 15.0), 41.75);
        assert_eq!(composite_swing_score(40.0, 95.0, 30.0, 20.0, 90.0, 80.0, 15.0), 54.50);
    }

    #[test]
    fn edge_cases_zero_and_negative_cagr() {
        assert!(safe_cagr_pct(Some(0.0), Some(100.0), 3).is_none());
        assert!(safe_cagr_pct(Some(-10.0), Some(50.0), 3).is_none());
        assert!(safe_cagr_pct(Some(100.0), Some(-5.0), 3).is_none());
        assert!(safe_cagr_pct(Some(100.0), Some(133.1), 3).is_some());
        assert!(safe_yoy_pct(Some(0.0), Some(10.0)).is_none());
    }

    #[test]
    fn clamping_and_grades() {
        assert_eq!(composite_long_term_score(10.0, 10.0, 10.0, 10.0, 10.0, 10.0, 40.0), 0.0);
        assert_eq!(grade_for_score(90.0).0, "S");
        assert_eq!(grade_for_score(88.0).0, "A+");
        assert_eq!(grade_for_score(80.0).0, "A");
        assert_eq!(grade_for_score(41.75).0, "F");
    }
}
