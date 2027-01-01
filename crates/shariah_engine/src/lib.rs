use market_data::AnnualFinancials;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ShariahStatus {
    Compliant,
    NonCompliant,
    UnderReview,
    Unknown,
    StatusChanged,
    Stale,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum VerificationBasis {
    IndependentCalculation,
    VerifiedThirdParty,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum ShariahProfileId {
    SpShariah2023,
    AaoifiStandard21,
}

impl ShariahProfileId {
    pub fn name(&self) -> &'static str {
        match self {
            Self::SpShariah2023 => "S&P Shariah Indices Methodology (Current)",
            Self::AaoifiStandard21 => "AAOIFI Shariah Standard No. 21",
        }
    }

    pub fn version(&self) -> &'static str {
        match self {
            Self::SpShariah2023 => "2023.09-current (36M Avg Market Cap)",
            Self::AaoifiStandard21 => "Standard-21 (Market Cap Denominator)",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FinancialRatioCheck {
    pub metric: String,
    pub formula: String,
    pub numerator: Option<f64>,
    pub denominator: Option<f64>,
    pub ratio_pct: Option<f64>,
    pub threshold_pct: f64,
    pub passed: Option<bool>,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShariahProfileResult {
    pub profile_id: ShariahProfileId,
    pub methodology_name: String,
    pub methodology_version: String,
    pub status: ShariahStatus,
    pub financial_checks: Vec<FinancialRatioCheck>,
    pub purification_ratio_pct: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShariahHistoryEvent {
    pub date: String,
    pub previous_status: Option<ShariahStatus>,
    pub new_status: ShariahStatus,
    pub reason: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShariahAssessment {
    pub status: ShariahStatus,
    pub eligible_for_primary_lists: bool,
    pub primary_methodology: String,
    pub methodology_version: String,
    pub verification_basis: VerificationBasis,
    pub verification_source: String,
    pub review_date: String,
    pub business_activity_status: String, // "PASS" | "FAIL" | "REVIEW_REQUIRED" | "MISSING"
    pub business_activity_notes: String,
    pub prohibited_activities_flagged: Vec<String>,
    pub financial_checks: Vec<FinancialRatioCheck>,
    pub alternative_profiles: Vec<ShariahProfileResult>,
    pub purification_ratio_pct: Option<f64>,
    pub purification_note: String,
    pub missing_evidence: Vec<String>,
    pub history: Vec<ShariahHistoryEvent>,
}

#[derive(Debug, Clone)]
pub struct ShariahInput<'a> {
    pub symbol: &'a str,
    pub business_activity: &'a str, // "permissible" | "prohibited" | "review_required" | "unknown"
    pub prohibited_category: Option<&'a str>,
    pub business_activity_note: Option<&'a str>,
    pub latest_financials: Option<&'a AnnualFinancials>,
    pub market_cap_36m_avg: Option<f64>,
    pub spot_market_cap: Option<f64>,
    pub non_permissible_income_pct: Option<f64>,
    pub review_date: &'a str,
    pub is_stale: bool,
    pub previous_status: Option<ShariahStatus>,
}

fn evaluate_profile(
    profile: ShariahProfileId,
    input: &ShariahInput<'_>,
) -> (ShariahProfileResult, Vec<String>) {
    let mut missing = Vec::new();
    let denominator = match profile {
        ShariahProfileId::SpShariah2023 => input.market_cap_36m_avg,
        ShariahProfileId::AaoifiStandard21 => input.spot_market_cap,
    };
    let denom_label = match profile {
        ShariahProfileId::SpShariah2023 => "36-Month Average Market Cap",
        ShariahProfileId::AaoifiStandard21 => "Market Capitalization",
    };

    let debt = input.latest_financials.and_then(|f| f.total_debt);
    let cash = input
        .latest_financials
        .and_then(|f| f.cash_and_short_term_investments);

    if debt.is_none() {
        missing.push("Total interest-bearing debt not disclosed in latest SEC 10-K XBRL".to_string());
    }
    if cash.is_none() {
        missing.push("Cash & interest-bearing short-term investments missing from SEC 10-K XBRL".to_string());
    }
    if denominator.filter(|d| *d > 0.0).is_none() {
        missing.push(format!("{} unavailable or non-positive", denom_label));
    }

    let debt_ratio = match (debt, denominator.filter(|d| *d > 0.0)) {
        (Some(d), Some(m)) => Some((d / m) * 100.0),
        _ => None,
    };
    let cash_ratio = match (cash, denominator.filter(|d| *d > 0.0)) {
        (Some(c), Some(m)) => Some((c / m) * 100.0),
        _ => None,
    };

    let debt_threshold = 30.0;
    let cash_threshold = 30.0;
    let income_threshold = 5.0;

    let debt_pass = debt_ratio.map(|r| r < debt_threshold);
    let cash_pass = cash_ratio.map(|r| r < cash_threshold);
    let inc_ratio = input.non_permissible_income_pct;
    let inc_pass = inc_ratio.map(|r| r < income_threshold);

    let checks = vec![
        FinancialRatioCheck {
            metric: "Leverage (Debt Ratio)".to_string(),
            formula: format!("Total Interest-Bearing Debt / {}", denom_label),
            numerator: debt,
            denominator,
            ratio_pct: debt_ratio.map(|r| (r * 100.0).round() / 100.0),
            threshold_pct: debt_threshold,
            passed: debt_pass,
            note: "Must remain strictly below 30%.".to_string(),
        },
        FinancialRatioCheck {
            metric: "Cash & Interest-Bearing Securities".to_string(),
            formula: format!("(Cash + Interest-Bearing Securities) / {}", denom_label),
            numerator: cash,
            denominator,
            ratio_pct: cash_ratio.map(|r| (r * 100.0).round() / 100.0),
            threshold_pct: cash_threshold,
            passed: cash_pass,
            note: "Conservative balance-sheet liquidity & interest-bearing deposit screen (< 30%).".to_string(),
        },
        FinancialRatioCheck {
            metric: "Non-Permissible Income".to_string(),
            formula: "Non-Permissible Revenue / Total Revenue".to_string(),
            numerator: None,
            denominator: input.latest_financials.and_then(|f| f.revenue),
            ratio_pct: inc_ratio.map(|r| (r * 100.0).round() / 100.0),
            threshold_pct: income_threshold,
            passed: inc_pass,
            note: "Incidental non-permissible income must stay below 5% and requires dividend purification.".to_string(),
        },
    ];

    let status = if input.business_activity == "prohibited" {
        ShariahStatus::NonCompliant
    } else if debt_pass == Some(false) || cash_pass == Some(false) || inc_pass == Some(false) {
        ShariahStatus::NonCompliant
    } else if input.business_activity == "review_required" {
        ShariahStatus::UnderReview
    } else if input.business_activity == "unknown" || debt_pass.is_none() || cash_pass.is_none() {
        ShariahStatus::Unknown
    } else if input.is_stale {
        ShariahStatus::Stale
    } else {
        ShariahStatus::Compliant
    };

    let purification = inc_ratio.filter(|r| *r > 0.0 && *r < income_threshold);

    (
        ShariahProfileResult {
            methodology_name: profile.name().to_string(),
            methodology_version: profile.version().to_string(),
            profile_id: profile,
            status,
            financial_checks: checks,
            purification_ratio_pct: purification,
        },
        missing,
    )
}

pub fn assess_shariah(input: &ShariahInput<'_>) -> ShariahAssessment {
    let (sp_res, mut missing) = evaluate_profile(ShariahProfileId::SpShariah2023, input);
    let (aaoifi_res, _) = evaluate_profile(ShariahProfileId::AaoifiStandard21, input);

    let (ba_status, ba_notes, flagged) = match input.business_activity {
        "prohibited" => (
            "FAIL".to_string(),
            input
                .business_activity_note
                .unwrap_or("Primary business activity is non-permissible under Shariah screening rules.")
                .to_string(),
            vec![input
                .prohibited_category
                .unwrap_or("Prohibited Business Activity")
                .to_string()],
        ),
        "review_required" => (
            "REVIEW_REQUIRED".to_string(),
            input
                .business_activity_note
                .unwrap_or("Segment-level revenue breakdown requires manual Shariah scholar or audited <5% verification.")
                .to_string(),
            vec!["Segment Revenue Verification Pending".to_string()],
        ),
        "permissible" => (
            "PASS".to_string(),
            input
                .business_activity_note
                .unwrap_or("Core operating activities screened permissible (no primary banking, alcohol, gambling, pork, tobacco, or adult entertainment).")
                .to_string(),
            vec![],
        ),
        _ => {
            missing.push("Business activity screening record unavailable".to_string());
            (
                "MISSING".to_string(),
                "Insufficient business activity evidence; classified UNKNOWN.".to_string(),
                vec![],
            )
        }
    };

    let mut final_status = sp_res.status.clone();
    let mut history = Vec::new();
    if let Some(prev) = &input.previous_status {
        if *prev != final_status {
            history.push(ShariahHistoryEvent {
                date: input.review_date.to_string(),
                previous_status: Some(prev.clone()),
                new_status: final_status.clone(),
                reason: "Status transition detected during periodic financial ratio review.".to_string(),
            });
            final_status = ShariahStatus::StatusChanged;
        }
    }
    if history.is_empty() {
        history.push(ShariahHistoryEvent {
            date: input.review_date.to_string(),
            previous_status: None,
            new_status: final_status.clone(),
            reason: "Independent quantitative screen executed from latest SEC EDGAR 10-K filing.".to_string(),
        });
    }

    let eligible = final_status == ShariahStatus::Compliant;
    let purification_note = match sp_res.purification_ratio_pct {
        Some(pct) => format!(
            "Estimated non-permissible income ratio {:.2}%. Dividends received should be purified proportionally per scholar guidance.",
            pct
        ),
        None if eligible => "No material non-permissible revenue segment identified in screen; verify annual interest income in latest 10-K footnote for exact dividend purification.".to_string(),
        None => "Not applicable / pending verification.".to_string(),
    };

    ShariahAssessment {
        status: final_status,
        eligible_for_primary_lists: eligible,
        primary_methodology: sp_res.methodology_name.clone(),
        methodology_version: sp_res.methodology_version.clone(),
        verification_basis: VerificationBasis::IndependentCalculation,
        verification_source: "MMARZKET Quantitative Screen (SEC EDGAR 10-K XBRL + S&P Shariah Methodology Rules — independent calculation, not third-party Shariah board certification)".to_string(),
        review_date: input.review_date.to_string(),
        business_activity_status: ba_status,
        business_activity_notes: ba_notes,
        prohibited_activities_flagged: flagged,
        financial_checks: sp_res.financial_checks.clone(),
        alternative_profiles: vec![sp_res, aaoifi_res],
        purification_ratio_pct: input.non_permissible_income_pct.filter(|r| *r > 0.0 && *r < 5.0),
        purification_note,
        missing_evidence: missing,
        history,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_fin(debt: Option<f64>, cash: Option<f64>) -> AnnualFinancials {
        AnnualFinancials {
            fiscal_year: 2025,
            period_end: "2025-12-31".into(),
            filed_date: "2026-02-15".into(),
            accession_number: None,
            sec_filing_url: None,
            revenue: Some(100_000_000_000.0),
            cost_of_revenue: None,
            gross_profit: None,
            operating_income: None,
            net_income: None,
            eps_diluted: None,
            diluted_shares: None,
            operating_cash_flow: None,
            capex: None,
            free_cash_flow: None,
            depreciation_amortization: None,
            stock_based_compensation: None,
            research_development: None,
            dividends_paid: None,
            total_assets: None,
            current_assets: None,
            cash_and_short_term_investments: cash,
            accounts_receivable: None,
            inventory: None,
            total_liabilities: None,
            current_liabilities: None,
            long_term_debt: debt,
            short_term_debt: None,
            total_debt: debt,
            shareholders_equity: None,
            interest_expense: None,
            income_tax_expense: None,
            pretax_income: None,
            retained_earnings: None,
        }
    }

    #[test]
    fn compliant_company_passes_sp_and_aaoifi() {
        let fin = sample_fin(Some(20e9), Some(15e9));
        let res = assess_shariah(&ShariahInput {
            symbol: "MSFT",
            business_activity: "permissible",
            prohibited_category: None,
            business_activity_note: None,
            latest_financials: Some(&fin),
            market_cap_36m_avg: Some(200e9),
            spot_market_cap: Some(250e9),
            non_permissible_income_pct: Some(0.5),
            review_date: "2027-01-01",
            is_stale: false,
            previous_status: None,
        });
        assert_eq!(res.status, ShariahStatus::Compliant);
        assert!(res.eligible_for_primary_lists);
        assert_eq!(res.verification_basis, VerificationBasis::IndependentCalculation);
    }

    #[test]
    fn debt_above_30_pct_fails() {
        let fin = sample_fin(Some(70e9), Some(10e9));
        let res = assess_shariah(&ShariahInput {
            symbol: "LEVERED",
            business_activity: "permissible",
            prohibited_category: None,
            business_activity_note: None,
            latest_financials: Some(&fin),
            market_cap_36m_avg: Some(200e9),
            spot_market_cap: Some(200e9),
            non_permissible_income_pct: Some(0.0),
            review_date: "2027-01-01",
            is_stale: false,
            previous_status: None,
        });
        assert_eq!(res.status, ShariahStatus::NonCompliant);
        assert!(!res.eligible_for_primary_lists);
    }

    #[test]
    fn prohibited_business_always_fails() {
        let fin = sample_fin(Some(1e9), Some(1e9));
        let res = assess_shariah(&ShariahInput {
            symbol: "PM",
            business_activity: "prohibited",
            prohibited_category: Some("Tobacco"),
            business_activity_note: None,
            latest_financials: Some(&fin),
            market_cap_36m_avg: Some(200e9),
            spot_market_cap: Some(200e9),
            non_permissible_income_pct: None,
            review_date: "2027-01-01",
            is_stale: false,
            previous_status: None,
        });
        assert_eq!(res.status, ShariahStatus::NonCompliant);
        assert!(!res.eligible_for_primary_lists);
    }

    #[test]
    fn missing_debt_produces_unknown_never_compliant() {
        let fin = sample_fin(None, Some(10e9));
        let res = assess_shariah(&ShariahInput {
            symbol: "MISSING",
            business_activity: "permissible",
            prohibited_category: None,
            business_activity_note: None,
            latest_financials: Some(&fin),
            market_cap_36m_avg: Some(200e9),
            spot_market_cap: Some(200e9),
            non_permissible_income_pct: None,
            review_date: "2027-01-01",
            is_stale: false,
            previous_status: None,
        });
        assert_eq!(res.status, ShariahStatus::Unknown);
        assert!(!res.eligible_for_primary_lists);
        assert!(!res.missing_evidence.is_empty());
    }
}
