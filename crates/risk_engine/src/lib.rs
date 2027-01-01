use market_data::{AnalystEstimateSummary, AnnualFinancials};
use serde::{Deserialize, Serialize};
use shariah_engine::{ShariahAssessment, ShariahStatus};
use std::collections::HashSet;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RiskPenaltyItem {
    pub category: String,
    pub trigger: String,
    pub evidence: String,
    pub date: String,
    pub severity: String, // "Low" | "Moderate" | "High" | "Critical"
    pub deducted_points: f64,
    pub review_conditions: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CriticalRiskOverride {
    pub code: String,
    pub reason: String,
    pub removes_from_primary_rankings: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RiskAssessment {
    pub total_penalty: f64, // capped at 40.0
    pub risk_level: String, // "Low" | "Moderate" | "Elevated" | "High" | "Excluded"
    pub penalties: Vec<RiskPenaltyItem>,
    pub critical_overrides: Vec<CriticalRiskOverride>,
    pub excluded_from_primary_rankings: bool,
    pub geopolitical_exposure: Vec<String>,
    pub upcoming_earnings_warning: Option<String>,
}

pub const MAX_ORDINARY_PENALTY: f64 = 40.0;

pub fn evaluate_risks(
    symbol: &str,
    sector: &str,
    history: &[AnnualFinancials],
    shariah: &ShariahAssessment,
    estimates: &AnalystEstimateSummary,
    as_of_date: &str,
) -> RiskAssessment {
    let mut penalties: Vec<RiskPenaltyItem> = Vec::new();
    let mut seen_categories: HashSet<&str> = HashSet::new();
    let mut overrides: Vec<CriticalRiskOverride> = Vec::new();

    // Critical overrides: Shariah eligibility & missing financials
    match shariah.status {
        ShariahStatus::NonCompliant => overrides.push(CriticalRiskOverride {
            code: "SHARIAH_NON_COMPLIANT".into(),
            reason: format!(
                "Excluded from primary opportunity lists: failed Shariah screening ({}).",
                shariah.business_activity_notes
            ),
            removes_from_primary_rankings: true,
        }),
        ShariahStatus::Unknown | ShariahStatus::UnderReview | ShariahStatus::Stale => {
            overrides.push(CriticalRiskOverride {
                code: "SHARIAH_UNVERIFIED".into(),
                reason: format!(
                    "Removed from primary opportunity lists until Shariah compliance is verified (status: {:?}).",
                    shariah.status
                ),
                removes_from_primary_rankings: true,
            });
        }
        _ => {}
    }

    if history.is_empty() {
        overrides.push(CriticalRiskOverride {
            code: "MISSING_CRITICAL_DATA".into(),
            reason: "No audited SEC EDGAR 10-K financial statements available.".into(),
            removes_from_primary_rankings: true,
        });
    }

    let latest = history.last();
    let prev = if history.len() >= 2 {
        Some(&history[history.len() - 2])
    } else {
        None
    };

    // 1. Significant share dilution (5-15 pts)
    if let (Some(curr_sh), Some(prev_sh)) = (
        latest.and_then(|f| f.diluted_shares),
        prev.and_then(|f| f.diluted_shares),
    ) {
        if prev_sh > 0.0 {
            let dil_pct = ((curr_sh - prev_sh) / prev_sh) * 100.0;
            if dil_pct > 5.0 && seen_categories.insert("dilution") {
                let pts = if dil_pct > 15.0 {
                    15.0
                } else if dil_pct > 10.0 {
                    10.0
                } else {
                    6.0
                };
                penalties.push(RiskPenaltyItem {
                    category: "Significant Dilution".into(),
                    trigger: format!("YoY diluted share count rose {:+.2}%", dil_pct),
                    evidence: "SEC EDGAR 10-K weighted average diluted shares.".into(),
                    date: latest.map(|f| f.filed_date.clone()).unwrap_or_else(|| as_of_date.into()),
                    severity: if pts >= 10.0 { "High" } else { "Moderate" }.into(),
                    deducted_points: pts,
                    review_conditions: "Re-evaluate when annual diluted share growth falls below 2%.".into(),
                });
            }
        }
    }

    // 2. Major earnings downgrade (5-10 pts)
    if let Some(rev90) = estimates.eps_revision_90d_pct {
        if rev90 <= -6.0 && seen_categories.insert("earnings_downgrade") {
            let pts = if rev90 <= -12.0 { 10.0 } else { 6.0 };
            penalties.push(RiskPenaltyItem {
                category: "Major Earnings Downgrade".into(),
                trigger: format!("90-day EPS estimate revision {:+.2}%", rev90),
                evidence: "Consensus revision trend & guidance tracking.".into(),
                date: as_of_date.into(),
                severity: if pts >= 10.0 { "High" } else { "Moderate" }.into(),
                deducted_points: pts,
                review_conditions: "Clear after two consecutive quarters of positive/stable EPS revisions.".into(),
            });
        }
    }

    // 3. Liquidity deterioration (10 pts)
    if let (Some(ca), Some(cl)) = (
        latest.and_then(|f| f.current_assets),
        latest.and_then(|f| f.current_liabilities),
    ) {
        if cl > 0.0 && (ca / cl) < 0.75 && seen_categories.insert("liquidity") {
            penalties.push(RiskPenaltyItem {
                category: "Liquidity Deterioration".into(),
                trigger: format!("Current ratio declined to {:.2}x (< 0.75x)", ca / cl),
                evidence: "SEC EDGAR 10-K current assets vs current liabilities.".into(),
                date: latest.map(|f| f.filed_date.clone()).unwrap_or_else(|| as_of_date.into()),
                severity: "High".into(),
                deducted_points: 10.0,
                review_conditions: "Review upon next 10-Q/10-K if current ratio recovers above 1.0x or cash generation covers short-term obligations.".into(),
            });
        }
    }

    // 4. Geopolitical & regulatory exposure (sector-grounded, 5-10 pts where structural exposure is material)
    let mut geo = Vec::new();
    match sector {
        "Semiconductors" | "AI Infrastructure" => {
            geo.push("US-China advanced semiconductor export controls and foundry concentration in Taiwan.".into());
            geo.push("Hyperscaler AI CapEx cycle sensitivity and tariff exposure on server assemblies.".into());
            if matches!(symbol, "NVDA" | "AMD" | "AVGO" | "SMCI") && seen_categories.insert("geopolitical") {
                penalties.push(RiskPenaltyItem {
                    category: "Geopolitical Exposure".into(),
                    trigger: "Material export-control & cross-strait supply chain concentration".into(),
                    evidence: "10-K Item 1A Risk Factors: advanced node foundry reliance & export licensing rules.".into(),
                    date: as_of_date.into(),
                    severity: "Moderate".into(),
                    deducted_points: 5.0,
                    review_conditions: "Reassess as geographic fab diversification and export licensing policies evolve.".into(),
                });
            }
            if symbol == "SMCI" && seen_categories.insert("governance") {
                penalties.push(RiskPenaltyItem {
                    category: "Governance & Filing Controls".into(),
                    trigger: "Historical SEC filing delay & auditor transition scrutiny".into(),
                    evidence: "Public SEC Form 8-K / 10-K control disclosures requiring ongoing audit monitoring.".into(),
                    date: as_of_date.into(),
                    severity: "High".into(),
                    deducted_points: 10.0,
                    review_conditions: "Reassess after two full fiscal years of unqualified, on-time 10-K filings.".into(),
                });
            }
        }
        "Oil & Gas" => {
            geo.push("OPEC+ production policy, Middle East shipping lane risk, and global energy transition regulation.".into());
        }
        "Renewable Energy" => {
            geo.push("US clean-energy tax credit policy (IRA), solar module tariffs, and grid interconnection queues.".into());
        }
        "Healthcare" | "Biotechnology" => {
            geo.push("FDA approval timelines, Medicare drug-pricing negotiation, and patent cliff schedules.".into());
        }
        "Retail" | "Manufacturing" => {
            geo.push("Cross-border import tariffs, global freight lanes, and consumer discretionary inflation sensitivity.".into());
        }
        _ => {
            geo.push("US interest-rate path, USD strength, and global antitrust/regulatory oversight.".into());
        }
    }

    let raw_sum: f64 = penalties.iter().map(|p| p.deducted_points).sum();
    let total_penalty = raw_sum.min(MAX_ORDINARY_PENALTY);
    let excluded = overrides.iter().any(|o| o.removes_from_primary_rankings);

    let risk_level = if excluded {
        "Excluded"
    } else if total_penalty >= 20.0 {
        "High"
    } else if total_penalty >= 10.0 {
        "Elevated"
    } else if total_penalty > 0.0 {
        "Moderate"
    } else {
        "Low"
    }
    .to_string();

    let upcoming_earnings_warning = estimates.days_to_earnings.and_then(|d| {
        if d <= 7 {
            Some(format!("Earnings within 7 days ({}d) — elevated event gap risk", d))
        } else if d <= 14 {
            Some(format!("Earnings within 14 days ({}d) — monitor swing sizing", d))
        } else {
            None
        }
    });

    RiskAssessment {
        total_penalty,
        risk_level,
        penalties,
        critical_overrides: overrides,
        excluded_from_primary_rankings: excluded,
        geopolitical_exposure: geo,
        upcoming_earnings_warning,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cap_ordinary_penalties_at_40() {
        let sum: f64 = 55.0;
        assert_eq!(sum.min(MAX_ORDINARY_PENALTY), 40.0);
    }
}
