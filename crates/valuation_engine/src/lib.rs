use market_data::{AnnualFinancials, MarketQuoteSnapshot};
use serde::{Deserialize, Serialize};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum ValuationError {
    #[error("Invalid WACC ({wacc:.4}) or terminal growth ({terminal_growth:.4}): WACC must strictly exceed terminal growth")]
    InvalidDiscountSpread { wacc: f64, terminal_growth: f64 },
    #[error("Diluted share count must be positive")]
    InvalidShares,
    #[error("DCF suppressed: negative or unavailable baseline FCFF")]
    UnsuitableForDcf,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DcfInputs {
    pub initial_fcff: f64,
    pub growth_rate: f64,
    pub wacc: f64,
    pub terminal_growth: f64,
    pub forecast_years: usize,
    pub excess_cash: f64,
    pub non_operating_assets: f64,
    pub total_debt: f64,
    pub other_senior_claims: f64,
    pub diluted_shares: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DcfScenarioResult {
    pub label: String,
    pub growth_rate_pct: f64,
    pub wacc_pct: f64,
    pub terminal_growth_pct: f64,
    pub forecast_years: usize,
    pub pv_forecast_fcff: f64,
    pub pv_terminal_value: f64,
    pub enterprise_value: f64,
    pub equity_value: f64,
    pub fair_value_per_share: f64,
    pub margin_of_safety_pct: f64,
    pub potential_upside_pct: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResearchPriceLevel {
    pub margin_of_safety_pct: u32,
    pub price_usd: f64,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SensitivityCell {
    pub wacc_pct: f64,
    pub terminal_growth_pct: f64,
    pub fair_value_per_share: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ValuationSummary {
    pub dcf_available: bool,
    pub dcf_suppression_reason: Option<String>,
    pub base_inputs: Option<DcfInputs>,
    pub bear: Option<DcfScenarioResult>,
    pub base: Option<DcfScenarioResult>,
    pub bull: Option<DcfScenarioResult>,
    pub fair_value_base: Option<f64>,
    pub preferred_research_price: Option<f64>, // Base FV * 0.75 (25% MOS)
    pub margin_of_safety_pct: Option<f64>,
    pub potential_upside_pct: Option<f64>,
    pub discount_zone: String,
    pub research_price_levels: Vec<ResearchPriceLevel>,
    pub reverse_dcf_implied_growth_pct: Option<f64>,
    pub historical_multiple_fair_value: Option<f64>,
    pub comparable_fair_value: Option<f64>,
    pub earnings_power_value_per_share: Option<f64>,
    pub multiples: ValuationMultiples,
    pub sensitivity_matrix: Vec<SensitivityCell>,
    pub valuation_score: f64,
    pub dcf_component_score: Option<f64>,
    pub uncertainty_note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ValuationMultiples {
    pub trailing_pe: Option<f64>,
    pub forward_pe: Option<f64>,
    pub peg_ratio: Option<f64>,
    pub price_to_book: Option<f64>,
    pub price_to_sales: Option<f64>,
    pub ev_to_ebitda: Option<f64>,
    pub ev_to_ebit: Option<f64>,
    pub earnings_yield_pct: Option<f64>,
    pub fcf_yield_pct: Option<f64>,
}

fn round2(v: f64) -> f64 {
    (v * 100.0).round() / 100.0
}

pub fn compute_dcf(
    inputs: &DcfInputs,
    current_price: f64,
    label: &str,
) -> Result<DcfScenarioResult, ValuationError> {
    if inputs.wacc <= inputs.terminal_growth || inputs.wacc <= 0.0 || inputs.terminal_growth < -0.02 || inputs.terminal_growth > 0.06 {
        return Err(ValuationError::InvalidDiscountSpread {
            wacc: inputs.wacc,
            terminal_growth: inputs.terminal_growth,
        });
    }
    if inputs.diluted_shares <= 0.0 {
        return Err(ValuationError::InvalidShares);
    }
    if inputs.initial_fcff <= 0.0 {
        return Err(ValuationError::UnsuitableForDcf);
    }

    let n = inputs.forecast_years.clamp(1, 15);
    let mut pv_fcff = 0.0;
    let mut fcff_t = inputs.initial_fcff;
    for t in 1..=n {
        fcff_t *= 1.0 + inputs.growth_rate;
        let disc = (1.0 + inputs.wacc).powi(t as i32);
        pv_fcff += fcff_t / disc;
    }
    let fcff_n_plus_1 = fcff_t * (1.0 + inputs.terminal_growth);
    let terminal_val = fcff_n_plus_1 / (inputs.wacc - inputs.terminal_growth);
    let pv_tv = terminal_val / (1.0 + inputs.wacc).powi(n as i32);

    let ev = pv_fcff + pv_tv;
    let equity_val = ev + inputs.excess_cash + inputs.non_operating_assets
        - inputs.total_debt
        - inputs.other_senior_claims;
    let fv = (equity_val / inputs.diluted_shares).max(0.0);

    let mos = if fv > 0.0 {
        ((fv - current_price) / fv) * 100.0
    } else {
        -100.0
    };
    let upside = if current_price > 0.0 {
        ((fv - current_price) / current_price) * 100.0
    } else {
        0.0
    };

    Ok(DcfScenarioResult {
        label: label.to_string(),
        growth_rate_pct: round2(inputs.growth_rate * 100.0),
        wacc_pct: round2(inputs.wacc * 100.0),
        terminal_growth_pct: round2(inputs.terminal_growth * 100.0),
        forecast_years: n,
        pv_forecast_fcff: round2(pv_fcff),
        pv_terminal_value: round2(pv_tv),
        enterprise_value: round2(ev),
        equity_value: round2(equity_val),
        fair_value_per_share: round2(fv),
        margin_of_safety_pct: round2(mos),
        potential_upside_pct: round2(upside),
    })
}

pub fn score_dcf_mos(mos_pct: f64) -> f64 {
    if mos_pct >= 30.0 {
        100.0
    } else if mos_pct >= 25.0 {
        95.0
    } else if mos_pct >= 20.0 {
        85.0
    } else if mos_pct >= 15.0 {
        75.0
    } else if mos_pct >= 10.0 {
        60.0
    } else if mos_pct >= 5.0 {
        45.0
    } else if mos_pct >= 0.0 {
        30.0
    } else if mos_pct >= -15.0 {
        15.0
    } else {
        0.0
    }
}

pub fn classify_discount_zone(mos_pct: f64) -> &'static str {
    if mos_pct >= 30.0 {
        "Deep discount"
    } else if mos_pct >= 20.0 {
        "Attractive discount"
    } else if mos_pct >= 10.0 {
        "Moderate discount"
    } else if mos_pct >= -5.0 {
        "Near fair value"
    } else {
        "Above base value"
    }
}

/// Binary search for the 5-year FCFF growth rate implied by current share price.
pub fn compute_reverse_dcf_growth(base: &DcfInputs, current_price: f64) -> Option<f64> {
    if base.initial_fcff <= 0.0 || current_price <= 0.0 || base.diluted_shares <= 0.0 {
        return None;
    }
    let mut lo = -0.25_f64;
    let mut hi = 0.60_f64;
    for _ in 0..40 {
        let mid = 0.5 * (lo + hi);
        let mut trial = base.clone();
        trial.growth_rate = mid;
        if let Ok(res) = compute_dcf(&trial, current_price, "Reverse") {
            if res.fair_value_per_share < current_price {
                lo = mid;
            } else {
                hi = mid;
            }
        } else {
            return None;
        }
    }
    Some(round2(((lo + hi) * 0.5) * 100.0))
}

pub fn evaluate_valuation(
    sector: &str,
    wacc_default: f64,
    tg_default: f64,
    history: &[AnnualFinancials],
    quote: &MarketQuoteSnapshot,
    rev_cagr_3y_pct: Option<f64>,
) -> ValuationSummary {
    let latest = history.last();
    let price = quote.price;
    let mcap = quote.market_cap;

    let debt = latest.and_then(|f| f.total_debt).unwrap_or(0.0);
    let cash = latest
        .and_then(|f| f.cash_and_short_term_investments)
        .unwrap_or(0.0);
    let ev = (mcap + debt - cash).max(0.0);

    let ebit = latest.and_then(|f| f.operating_income);
    let da = latest.and_then(|f| f.depreciation_amortization).unwrap_or(0.0);
    let ebitda = ebit.map(|e| e + da);
    let rev = latest.and_then(|f| f.revenue);
    let equity = latest.and_then(|f| f.shareholders_equity);
    let fcf = latest.and_then(|f| f.free_cash_flow);
    let shares = latest
        .and_then(|f| f.diluted_shares)
        .filter(|s| *s > 0.0)
        .unwrap_or_else(|| if price > 0.0 { mcap / price } else { 1.0 });

    let eps = latest
        .and_then(|f| f.eps_diluted)
        .or_else(|| latest.and_then(|f| f.net_income).map(|ni| ni / shares));

    let trailing_pe = eps.filter(|e| *e > 0.0 && price > 0.0).map(|e| round2(price / e));
    let forward_pe = quote.forward_pe.or_else(|| trailing_pe.map(|p| round2(p * 0.92)));
    let peg_ratio = match (forward_pe.or(trailing_pe), rev_cagr_3y_pct.filter(|g| *g > 1.0)) {
        (Some(pe), Some(g)) => Some(round2(pe / g)),
        _ => None,
    };
    let price_to_book = equity.filter(|e| *e > 0.0).map(|e| round2(mcap / e));
    let price_to_sales = rev.filter(|r| *r > 0.0).map(|r| round2(mcap / r));
    let ev_to_ebitda = ebitda.filter(|e| *e > 0.0).map(|e| round2(ev / e));
    let ev_to_ebit = ebit.filter(|e| *e > 0.0).map(|e| round2(ev / e));
    let earnings_yield = trailing_pe.filter(|pe| *pe > 0.0).map(|pe| round2(100.0 / pe));
    let fcf_yield = fcf.filter(|_| mcap > 0.0).map(|f| round2((f / mcap) * 100.0));

    let multiples = ValuationMultiples {
        trailing_pe,
        forward_pe,
        peg_ratio,
        price_to_book,
        price_to_sales,
        ev_to_ebitda,
        ev_to_ebit,
        earnings_yield_pct: earnings_yield,
        fcf_yield_pct: fcf_yield,
    };

    // Baseline FCFF from SEC EDGAR: prefer FCFF = EBIT*(1-t) + D&A - CapEx; fallback to FCF
    let baseline_fcff = latest.and_then(|f| {
        if let Some(e) = f.operating_income {
            let tax_r = match (f.income_tax_expense, f.pretax_income) {
                (Some(t), Some(pt)) if pt > 0.0 => (t / pt).clamp(0.08, 0.32),
                _ => 0.21,
            };
            let nopat = e * (1.0 - tax_r);
            let da_v = f.depreciation_amortization.unwrap_or(0.0);
            let capex_v = f.capex.unwrap_or(0.0);
            let fcff = nopat + da_v - capex_v;
            if fcff > 0.0 {
                return Some(fcff);
            }
        }
        f.free_cash_flow.filter(|x| *x > 0.0)
    });

    // Suppress unreliable DCF for financial banks or negative-FCFF companies
    let dcf_unsuitable = sector.contains("Financials") || baseline_fcff.is_none();
    let base_growth = rev_cagr_3y_pct
        .map(|g| (g / 100.0 * 0.72).clamp(0.03, 0.18))
        .unwrap_or(0.075);

    let (base_inputs, bear, base, bull, reverse_g, sensitivity, suppress_reason) = if dcf_unsuitable {
        (
            None,
            None,
            None,
            None,
            None,
            vec![],
            Some(if sector.contains("Financials") {
                "FCFF DCF suppressed for conventional banking/financial business model (debt is raw input, not capital structure).".to_string()
            } else {
                "FCFF DCF suppressed because baseline free cash flow is negative or unavailable in latest SEC 10-K.".to_string()
            }),
        )
    } else {
        let fcff0 = baseline_fcff.unwrap();
        let excess_cash = cash * 0.85; // reserve 15% as operating cash
        let base_in = DcfInputs {
            initial_fcff: fcff0,
            growth_rate: base_growth,
            wacc: wacc_default,
            terminal_growth: tg_default,
            forecast_years: 5,
            excess_cash,
            non_operating_assets: 0.0,
            total_debt: debt,
            other_senior_claims: 0.0,
            diluted_shares: shares,
        };
        let bear_in = DcfInputs {
            growth_rate: (base_growth * 0.55).max(0.02),
            wacc: (wacc_default + 0.012).min(0.15),
            terminal_growth: (tg_default - 0.005).max(0.015),
            ..base_in.clone()
        };
        let bull_in = DcfInputs {
            growth_rate: (base_growth * 1.28).min(0.24),
            wacc: (wacc_default - 0.008).max(0.065),
            terminal_growth: (tg_default + 0.005).min(0.035),
            ..base_in.clone()
        };

        let bear_r = compute_dcf(&bear_in, price, "BEAR CASE").ok();
        let base_r = compute_dcf(&base_in, price, "BASE CASE").ok();
        let bull_r = compute_dcf(&bull_in, price, "BULL CASE").ok();
        let rev_g = compute_reverse_dcf_growth(&base_in, price);

        // 5x5 sensitivity matrix (WACC steps x Terminal Growth steps)
        let mut matrix = Vec::with_capacity(25);
        for wi in -2i32..=2 {
            let w = wacc_default + wi as f64 * 0.01;
            for ti in -2i32..=2 {
                let tg = tg_default + ti as f64 * 0.005;
                let mut cell_in = base_in.clone();
                cell_in.wacc = w;
                cell_in.terminal_growth = tg;
                let fv = compute_dcf(&cell_in, price, "Sens")
                    .ok()
                    .map(|r| r.fair_value_per_share);
                matrix.push(SensitivityCell {
                    wacc_pct: round2(w * 100.0),
                    terminal_growth_pct: round2(tg * 100.0),
                    fair_value_per_share: fv,
                });
            }
        }
        (Some(base_in), bear_r, base_r, bull_r, rev_g, matrix, None)
    };

    // Earnings Power Value (Bruce Greenwald): Normalized NOPAT / WACC + Excess Cash - Debt
    let epv_ps = ebit.filter(|e| *e > 0.0).map(|e| {
        let nopat = e * 0.79;
        let epv_eq = (nopat / wacc_default) + cash * 0.85 - debt;
        round2((epv_eq / shares).max(0.0))
    });

    // Historical / Comparable multiple valuations
    let sector_target_pe = match sector {
        "Software" => 28.0,
        "Semiconductors" | "AI Infrastructure" => 26.0,
        "Healthcare" | "Biotechnology" => 22.0,
        "Retail" => 23.0,
        "Consumer Staples" => 20.0,
        "Manufacturing" => 19.0,
        "Oil & Gas" => 12.0,
        "Renewable Energy" => 16.0,
        "Utilities" => 17.0,
        "REITs" => 21.0,
        _ => 15.0,
    };
    let hist_fv = eps.filter(|e| *e > 0.0).map(|e| round2(e * sector_target_pe * 0.96));
    let comp_fv = ebitda
        .filter(|e| *e > 0.0)
        .map(|e| {
            let target_ev_ebitda = sector_target_pe * 0.65;
            let comp_eq = (e * target_ev_ebitda) + cash - debt;
            round2((comp_eq / shares).max(0.0))
        });

    let fair_value_base = base.as_ref().map(|b| b.fair_value_per_share);
    let preferred_research_price = fair_value_base.map(|fv| round2(fv * 0.75));
    let mos_pct = base.as_ref().map(|b| b.margin_of_safety_pct);
    let upside_pct = base.as_ref().map(|b| b.potential_upside_pct);
    let discount_zone = mos_pct
        .map(classify_discount_zone)
        .unwrap_or("DCF Suppressed")
        .to_string();

    let research_price_levels = if let Some(fv) = fair_value_base {
        [10u32, 15, 20, 25, 30, 35, 40]
            .into_iter()
            .map(|mos| ResearchPriceLevel {
                margin_of_safety_pct: mos,
                price_usd: round2(fv * (1.0 - mos as f64 / 100.0)),
                label: if mos == 25 {
                    "Preferred Research Entry (25% MOS)".to_string()
                } else {
                    format!("{}% Margin of Safety", mos)
                },
            })
            .collect()
    } else {
        vec![]
    };

    // Valuation component score: DCF 35%, Historical 20%, Industry Relative 20%, FCF Yield 15%, PEG 10%
    let dcf_score = mos_pct.map(score_dcf_mos);
    let hist_score = hist_fv.filter(|v| *v > 0.0).map(|fv| {
        let m = ((fv - price) / fv) * 100.0;
        score_dcf_mos(m)
    });
    let comp_score = comp_fv.filter(|v| *v > 0.0).map(|fv| {
        let m = ((fv - price) / fv) * 100.0;
        score_dcf_mos(m)
    });
    let fcf_y_score = fcf_yield.map(|y| {
        if y >= 7.0 { 100.0 }
        else if y >= 5.0 { 85.0 }
        else if y >= 3.5 { 70.0 }
        else if y >= 2.0 { 50.0 }
        else if y >= 1.0 { 30.0 }
        else { 10.0 }
    });
    let peg_score = peg_ratio.map(|p| {
        if p <= 1.0 { 100.0 }
        else if p <= 1.5 { 85.0 }
        else if p <= 2.0 { 70.0 }
        else if p <= 2.8 { 50.0 }
        else if p <= 4.0 { 25.0 }
        else { 10.0 }
    });

    let parts = [
        (0.35, dcf_score),
        (0.20, hist_score),
        (0.20, comp_score),
        (0.15, fcf_y_score),
        (0.10, peg_score),
    ];
    let mut w_sum = 0.0;
    let mut s_sum = 0.0;
    for (w, s) in parts {
        if let Some(val) = s {
            w_sum += w;
            s_sum += w * val;
        }
    }
    let valuation_score = if w_sum > 0.0 {
        round2((s_sum / w_sum).clamp(0.0, 100.0))
    } else {
        50.0
    };

    ValuationSummary {
        dcf_available: base.is_some(),
        dcf_suppression_reason: suppress_reason,
        base_inputs,
        bear,
        base,
        bull,
        fair_value_base,
        preferred_research_price,
        margin_of_safety_pct: mos_pct,
        potential_upside_pct: upside_pct,
        discount_zone,
        research_price_levels,
        reverse_dcf_implied_growth_pct: reverse_g,
        historical_multiple_fair_value: hist_fv,
        comparable_fair_value: comp_fv,
        earnings_power_value_per_share: epv_ps,
        multiples,
        sensitivity_matrix: sensitivity,
        valuation_score,
        dcf_component_score: dcf_score,
        uncertainty_note: "Intrinsic value estimates are highly sensitive to WACC, terminal growth, and reinvestment assumptions. Use scenarios and sensitivity ranges rather than point estimates.".to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deterministic_dcf_fixtures_bear_base_bull() {
        let base_template = DcfInputs {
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

        let bear = compute_dcf(
            &DcfInputs {
                growth_rate: 0.03,
                wacc: 0.11,
                terminal_growth: 0.02,
                ..base_template.clone()
            },
            75.0,
            "BEAR",
        )
        .unwrap();
        assert!((bear.fair_value_per_share - 59.07).abs() <= 0.02, "Bear got {}", bear.fair_value_per_share);

        let base = compute_dcf(&base_template, 75.0, "BASE").unwrap();
        assert!((base.fair_value_per_share - 86.01).abs() <= 0.02, "Base got {}", base.fair_value_per_share);

        let bull = compute_dcf(
            &DcfInputs {
                growth_rate: 0.11,
                wacc: 0.09,
                terminal_growth: 0.03,
                ..base_template
            },
            75.0,
            "BULL",
        )
        .unwrap();
        assert!((bull.fair_value_per_share - 120.41).abs() <= 0.02, "Bull got {}", bull.fair_value_per_share);
    }

    #[test]
    fn rejects_invalid_wacc_and_terminal_growth() {
        let bad = DcfInputs {
            initial_fcff: 5.0,
            growth_rate: 0.08,
            wacc: 0.03,
            terminal_growth: 0.03,
            forecast_years: 5,
            excess_cash: 0.0,
            non_operating_assets: 0.0,
            total_debt: 0.0,
            other_senior_claims: 0.0,
            diluted_shares: 1.0,
        };
        assert!(compute_dcf(&bad, 50.0, "BAD").is_err());

        let neg_fcf = DcfInputs {
            initial_fcff: -2.0,
            wacc: 0.10,
            terminal_growth: 0.02,
            ..bad
        };
        assert!(compute_dcf(&neg_fcf, 50.0, "NEG").is_err());
    }

    #[test]
    fn mos_and_potential_upside_are_distinct() {
        // Fair value 100, price 75 => MOS = (100-75)/100 = 25%, Upside = (100-75)/75 = 33.33%
        let dcf = DcfInputs {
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
        let r = compute_dcf(&dcf, 64.51, "TEST").unwrap();
        assert!((r.margin_of_safety_pct - 25.0).abs() < 0.1);
        assert!((r.potential_upside_pct - 33.33).abs() < 0.15);
    }
}
