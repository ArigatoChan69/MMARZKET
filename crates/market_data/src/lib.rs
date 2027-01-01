use anyhow::{anyhow, Context, Result};
use chrono::{DateTime, NaiveDate, Utc};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Duration;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum RedistributionStatus {
    PublicDomainSecEdgar,
    DerivedPublicResearch,
    SyntheticDemoMarketPrice,
    PrivateOnlyRestricted,
    UnknownRights,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum DataQualityStatus {
    Verified,
    Partial,
    Stale,
    Synthetic,
    Unavailable,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecordMetadata {
    pub symbol: String,
    pub exchange: String,
    pub company_id: String, // SEC CIK
    pub source: String,
    pub source_url: Option<String>,
    pub observation_date: String,
    pub publication_timestamp: Option<String>,
    pub retrieval_timestamp: String,
    pub fiscal_period: Option<String>,
    pub currency: String,
    pub units: String,
    pub adjustment_status: String,
    pub data_freshness: String,
    pub data_quality_status: DataQualityStatus,
    pub redistribution_status: RedistributionStatus,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UniverseSecurity {
    pub symbol: String,
    pub exchange: String,
    pub cik: String,
    pub name: String,
    pub sector: String,
    pub industry: String,
    pub cap_tier: String,
    pub style: Vec<String>,
    pub business_activity: String,
    pub prohibited_category: Option<String>,
    pub business_activity_note: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UniverseConfig {
    pub version: String,
    pub default_filters: UniverseFilters,
    pub coverage_disclaimer: String,
    pub securities: Vec<UniverseSecurity>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UniverseFilters {
    pub min_market_cap_usd: f64,
    pub min_avg_daily_dollar_volume_usd: f64,
    pub min_share_price_usd: f64,
    pub supported_exchanges: Vec<String>,
    pub excluded_instrument_types: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AnnualFinancials {
    pub fiscal_year: i32,
    pub period_end: String,
    pub filed_date: String,
    pub accession_number: Option<String>,
    pub sec_filing_url: Option<String>,
    pub revenue: Option<f64>,
    pub cost_of_revenue: Option<f64>,
    pub gross_profit: Option<f64>,
    pub operating_income: Option<f64>,
    pub net_income: Option<f64>,
    pub eps_diluted: Option<f64>,
    pub diluted_shares: Option<f64>,
    pub operating_cash_flow: Option<f64>,
    pub capex: Option<f64>,
    pub free_cash_flow: Option<f64>,
    pub depreciation_amortization: Option<f64>,
    pub stock_based_compensation: Option<f64>,
    pub research_development: Option<f64>,
    pub dividends_paid: Option<f64>,
    pub total_assets: Option<f64>,
    pub current_assets: Option<f64>,
    pub cash_and_short_term_investments: Option<f64>,
    pub accounts_receivable: Option<f64>,
    pub inventory: Option<f64>,
    pub total_liabilities: Option<f64>,
    pub current_liabilities: Option<f64>,
    pub long_term_debt: Option<f64>,
    pub short_term_debt: Option<f64>,
    pub total_debt: Option<f64>,
    pub shareholders_equity: Option<f64>,
    pub interest_expense: Option<f64>,
    pub income_tax_expense: Option<f64>,
    pub pretax_income: Option<f64>,
    pub retained_earnings: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OhlcvBar {
    pub date: String,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MarketQuoteSnapshot {
    pub symbol: String,
    pub price: f64,
    pub prev_close: f64,
    pub change_pct: f64,
    pub market_cap: f64,
    pub avg_daily_volume_20d: u64,
    pub avg_daily_dollar_volume: f64,
    pub beta: Option<f64>,
    pub dividend_yield_pct: Option<f64>,
    pub trailing_pe: Option<f64>,
    pub forward_pe: Option<f64>,
    pub data_date: String,
    pub data_class: RedistributionStatus,
    pub source: String,
    pub market_cap_36m_avg: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AnalystEstimateSummary {
    pub eps_revision_30d_pct: Option<f64>,
    pub eps_revision_90d_pct: Option<f64>,
    pub last_eps_surprise_pct: Option<f64>,
    pub last_revenue_surprise_pct: Option<f64>,
    pub consecutive_beats: u32,
    pub guidance_trend: String, // "raised" | "maintained" | "lowered" | "unavailable"
    pub num_analysts: Option<u32>,
    pub consensus_target_price: Option<f64>,
    pub next_earnings_date: Option<String>,
    pub days_to_earnings: Option<i64>,
    pub data_class: RedistributionStatus,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProviderStatus {
    pub name: String,
    pub connected: bool,
    pub mode: String,
    pub last_checked: String,
    pub latency_ms: Option<u64>,
    pub public_redistribution: String,
    pub notes: String,
}

/// Strictly read-only Moomoo CLI adapter. Refuses any trading/account/order commands.
pub struct MoomooCliAdapter {
    binary_path: PathBuf,
}

const ALLOWED_MOOMOO_SUBCOMMANDS: &[&str] = &[
    "check",
    "version",
    "quote",
    "snapshot",
    "basicinfo",
    "company",
    "financials",
    "history-kline",
    "corporate-actions",
    "earnings-calendar",
    "financials-estimate",
    "market-state",
    "valuation",
    "research",
];

impl MoomooCliAdapter {
    pub fn new(binary_path: impl Into<PathBuf>) -> Self {
        Self {
            binary_path: binary_path.into(),
        }
    }

    pub fn from_env() -> Self {
        let path = std::env::var("MMARZKET_MOOMOO_BIN")
            .unwrap_or_else(|_| "/data/home/.moomoo/bin/moomoo".to_string());
        Self::new(path)
    }

    pub fn is_available(&self) -> bool {
        self.binary_path.exists()
    }

    pub fn run_read_only(&self, subcommand: &str, args: &[&str]) -> Result<String> {
        if !ALLOWED_MOOMOO_SUBCOMMANDS.contains(&subcommand) {
            return Err(anyhow!(
                "Security block: Moomoo subcommand '{}' is not in the read-only allowlist",
                subcommand
            ));
        }
        let mut cmd = Command::new(&self.binary_path);
        cmd.arg(subcommand);
        for arg in args {
            cmd.arg(arg);
        }
        let output = cmd
            .output()
            .with_context(|| format!("Failed to execute {:?}", self.binary_path))?;
        let stdout = String::from_utf8_lossy(&output.stdout).to_string();
        let stderr = String::from_utf8_lossy(&output.stderr).to_string();
        if !output.status.success() {
            return Err(anyhow!(
                "moomoo {} failed ({}): {}",
                subcommand,
                output.status,
                stderr.trim()
            ));
        }
        // Strip non-JSON keyring warning lines if mixed into stdout
        let cleaned: String = stdout
            .lines()
            .filter(|l| !l.starts_with("Warning: the system keyring"))
            .collect::<Vec<_>>()
            .join("\n");
        Ok(cleaned)
    }

    pub fn check_connectivity(&self) -> ProviderStatus {
        let now = Utc::now().to_rfc3339();
        if !self.is_available() {
            return ProviderStatus {
                name: "Moomoo CLI".to_string(),
                connected: false,
                mode: "read_only_local".to_string(),
                last_checked: now,
                latency_ms: None,
                public_redistribution: "PRIVATE_ONLY_RESTRICTED".to_string(),
                notes: format!("Binary not found at {:?}", self.binary_path),
            };
        }
        let start = std::time::Instant::now();
        match self.run_read_only("check", &[]) {
            Ok(out) => {
                let ok = out.contains("Token") && out.contains("valid") && out.contains("ok");
                ProviderStatus {
                    name: "Moomoo CLI".to_string(),
                    connected: ok,
                    mode: "read_only_local".to_string(),
                    last_checked: now,
                    latency_ms: Some(start.elapsed().as_millis() as u64),
                    public_redistribution: "PRIVATE_ONLY_RESTRICTED (stripped from public GitHub Pages export)".to_string(),
                    notes: if ok {
                        "Verified read-only local session. Raw broker quotes, snapshots, OHLCV, and news remain in private local SQLite only.".to_string()
                    } else {
                        format!("Check returned unexpected output: {}", out.trim())
                    },
                }
            }
            Err(e) => ProviderStatus {
                name: "Moomoo CLI".to_string(),
                connected: false,
                mode: "read_only_local".to_string(),
                last_checked: now,
                latency_ms: None,
                public_redistribution: "PRIVATE_ONLY_RESTRICTED".to_string(),
                notes: e.to_string(),
            },
        }
    }

    /// Fetch batch market snapshots for US symbols into private local database (up to 400 per call).
    pub fn fetch_us_snapshots(&self, symbols: &[String]) -> Result<Vec<serde_json::Value>> {
        if symbols.is_empty() {
            return Ok(vec![]);
        }
        let prefixed: Vec<String> = symbols.iter().map(|s| format!("US.{}", s)).collect();
        let mut args: Vec<&str> = prefixed.iter().map(|s| s.as_str()).collect();
        args.push("--format");
        args.push("json");
        let raw = self.run_read_only("snapshot", &args)?;
        let parsed: serde_json::Value =
            serde_json::from_str(&raw).context("Invalid JSON from moomoo snapshot")?;
        let list = parsed
            .get("snapshot_list")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();
        Ok(list)
    }

    /// Fetch historical daily OHLCV bars for a US symbol (private local storage only).
    pub fn fetch_us_history_kline(&self, symbol: &str, num: usize) -> Result<Vec<OhlcvBar>> {
        let code = format!("US.{}", symbol);
        let num_str = num.to_string();
        let raw = self.run_read_only(
            "history-kline",
            &[&code, "--num", &num_str, "--autype", "1", "--format", "json"],
        )?;
        let parsed: serde_json::Value =
            serde_json::from_str(&raw).context("Invalid JSON from moomoo history-kline")?;
        let list = parsed
            .pointer("/data/kline_list")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();
        let mut bars = Vec::with_capacity(list.len());
        for item in list {
            let date_int = item.get("date").and_then(|v| v.as_i64()).unwrap_or(0);
            let date = if date_int >= 19000101 {
                format!(
                    "{:04}-{:02}-{:02}",
                    date_int / 10000,
                    (date_int / 100) % 100,
                    date_int % 100
                )
            } else {
                continue;
            };
            bars.push(OhlcvBar {
                date,
                open: item.get("open").and_then(|v| v.as_f64()).unwrap_or(0.0),
                high: item.get("high").and_then(|v| v.as_f64()).unwrap_or(0.0),
                low: item.get("low").and_then(|v| v.as_f64()).unwrap_or(0.0),
                close: item.get("close").and_then(|v| v.as_f64()).unwrap_or(0.0),
                volume: item.get("volume").and_then(|v| v.as_u64()).unwrap_or(0),
            });
        }
        bars.sort_by(|a, b| a.date.cmp(&b.date));
        Ok(bars)
    }

    pub fn fetch_us_estimates(&self, symbol: &str) -> Result<serde_json::Value> {
        let code = format!("US.{}", symbol);
        let raw = self.run_read_only("financials-estimate", &[&code, "--format", "json"])?;
        Ok(serde_json::from_str(&raw).unwrap_or(serde_json::Value::Null))
    }

    pub fn fetch_us_research_consensus(&self, symbol: &str) -> Result<serde_json::Value> {
        let code = format!("US.{}", symbol);
        let raw = self.run_read_only("research", &[&code, "--format", "json"])?;
        Ok(serde_json::from_str(&raw).unwrap_or(serde_json::Value::Null))
    }
}

/// SEC EDGAR public-domain XBRL adapter (`https://data.sec.gov/`).
pub struct SecEdgarAdapter {
    client: reqwest::Client,
    cache_dir: PathBuf,
}

impl SecEdgarAdapter {
    pub fn new(user_agent: &str, cache_dir: PathBuf) -> Result<Self> {
        std::fs::create_dir_all(&cache_dir)?;
        let client = reqwest::Client::builder()
            .user_agent(user_agent)
            .timeout(Duration::from_secs(30))
            .build()?;
        Ok(Self { client, cache_dir })
    }

    pub fn from_env() -> Result<Self> {
        let ua = std::env::var("MMARZKET_SEC_USER_AGENT").unwrap_or_else(|_| {
            "MMARZKET Equity Research/0.1.0 (marzuki@mmarzket.local)".to_string()
        });
        let cache_dir = std::env::var("MMARZKET_CACHE_DIR")
            .map(PathBuf::from)
            .unwrap_or_else(|_| {
                dirs::home_dir()
                    .unwrap_or_else(|| PathBuf::from("/tmp"))
                    .join(".mmarzket/cache/sec")
            });
        Self::new(&ua, cache_dir)
    }

    pub async fn fetch_company_facts(&self, cik: &str) -> Result<serde_json::Value> {
        let padded = format!("{:0>10}", cik.trim_start_matches("CIK"));
        let cache_path = self.cache_dir.join(format!("CIK{}.json", padded));
        if cache_path.exists() {
            if let Ok(meta) = std::fs::metadata(&cache_path) {
                if let Ok(modified) = meta.modified() {
                    if modified.elapsed().unwrap_or(Duration::MAX) < Duration::from_secs(86400) {
                        let txt = std::fs::read_to_string(&cache_path)?;
                        if let Ok(val) = serde_json::from_str::<serde_json::Value>(&txt) {
                            return Ok(val);
                        }
                    }
                }
            }
        }
        let url = format!("https://data.sec.gov/api/xbrl/companyfacts/CIK{}.json", padded);
        let mut last_err = None;
        for attempt in 0..3u32 {
            // Respect SEC EDGAR fair access rate limit (~6 req/s)
            tokio::time::sleep(Duration::from_millis(160 * (attempt as u64 + 1))).await;
            match self.client.get(&url).send().await {
                Ok(resp) if resp.status().is_success() => {
                    let text = resp.text().await?;
                    let val: serde_json::Value = serde_json::from_str(&text)?;
                    let _ = std::fs::write(&cache_path, &text);
                    return Ok(val);
                }
                Ok(resp) => {
                    last_err = Some(anyhow!("SEC EDGAR HTTP {} for {}", resp.status(), url));
                }
                Err(e) => {
                    last_err = Some(anyhow!("SEC EDGAR request error: {}", e));
                }
            }
        }
        Err(last_err.unwrap_or_else(|| anyhow!("Failed fetching SEC EDGAR {}", url)))
    }

    /// Extract normalized annual 10-K financial statements (up to 6 most recent fiscal years)
    /// from SEC EDGAR XBRL companyfacts JSON.
    pub fn parse_annual_financials(
        cik: &str,
        facts: &serde_json::Value,
    ) -> Vec<AnnualFinancials> {
        let us_gaap = match facts.pointer("/facts/us-gaap") {
            Some(v) => v,
            None => return vec![],
        };
        let dei = facts.pointer("/facts/dei");

        // Map of fiscal_year -> (filed_date, period_end, accession)
        let mut year_meta: BTreeMap<i32, (String, String, Option<String>)> = BTreeMap::new();

        let extract_series = |root: &serde_json::Value,
                              tags: &[&str],
                              unit: &str,
                              is_duration: bool|
         -> BTreeMap<i32, (f64, String, String, Option<String>)> {
            let mut out: BTreeMap<i32, (f64, String, String, Option<String>)> = BTreeMap::new();
            for tag in tags {
                let entries = match root
                    .get(*tag)
                    .and_then(|t| t.get("units"))
                    .and_then(|u| u.get(unit))
                    .and_then(|a| a.as_array())
                {
                    Some(arr) => arr,
                    None => continue,
                };
                for item in entries {
                    let form = item.get("form").and_then(|v| v.as_str()).unwrap_or("");
                    if form != "10-K" && form != "10-K/A" {
                        continue;
                    }
                    let fp = item.get("fp").and_then(|v| v.as_str()).unwrap_or("");
                    if fp != "FY" {
                        continue;
                    }
                    let val = match item.get("val").and_then(|v| v.as_f64()) {
                        Some(v) => v,
                        None => continue,
                    };
                    let end = match item.get("end").and_then(|v| v.as_str()) {
                        Some(s) => s.to_string(),
                        None => continue,
                    };
                    if is_duration {
                        if let Some(start) = item.get("start").and_then(|v| v.as_str()) {
                            if let (Ok(s_dt), Ok(e_dt)) = (
                                NaiveDate::parse_from_str(start, "%Y-%m-%d"),
                                NaiveDate::parse_from_str(&end, "%Y-%m-%d"),
                            ) {
                                let days = (e_dt - s_dt).num_days();
                                if !(330..=385).contains(&days) {
                                    continue;
                                }
                            }
                        }
                    }
                    let fy = end
                        .get(0..4)
                        .and_then(|s| s.parse::<i32>().ok())
                        .unwrap_or(0);
                    if fy < 2018 {
                        continue;
                    }
                    let filed = item
                        .get("filed")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string();
                    let accn = item
                        .get("accn")
                        .and_then(|v| v.as_str())
                        .map(|s| s.to_string());

                    // Keep the earliest-tag priority per year, or newer filing date for same year
                    let replace = match out.get(&fy) {
                        None => true,
                        Some((_, prev_end, prev_filed, _)) => {
                            end > *prev_end || (end == *prev_end && filed > *prev_filed)
                        }
                    };
                    if replace && !out.contains_key(&fy) {
                        out.insert(fy, (val, end, filed, accn));
                    } else if let Some((_, prev_end, prev_filed, _)) = out.get(&fy) {
                        if end == *prev_end && filed > *prev_filed {
                            out.insert(fy, (val, end, filed, accn));
                        }
                    }
                }
                if out.len() >= 5 {
                    break;
                }
            }
            out
        };

        let revenues = extract_series(
            us_gaap,
            &[
                "RevenueFromContractWithCustomerExcludingAssessedTax",
                "Revenues",
                "SalesRevenueNet",
                "RevenueFromContractWithCustomerIncludingAssessedTax",
                "RegulatedAndUnregulatedOperatingRevenue",
                "RealEstateRevenueNet",
            ],
            "USD",
            true,
        );
        let cost_rev = extract_series(
            us_gaap,
            &[
                "CostOfGoodsAndServicesSold",
                "CostOfRevenue",
                "CostOfGoodsSold",
                "CostOfGoodsAndServiceExcludingDepreciationDepletionAndAmortization",
            ],
            "USD",
            true,
        );
        let gross_profit = extract_series(us_gaap, &["GrossProfit"], "USD", true);
        let op_inc = extract_series(
            us_gaap,
            &["OperatingIncomeLoss"],
            "USD",
            true,
        );
        let net_inc = extract_series(
            us_gaap,
            &["NetIncomeLoss", "ProfitLoss"],
            "USD",
            true,
        );
        let eps = extract_series(
            us_gaap,
            &["EarningsPerShareDiluted", "EarningsPerShareBasic"],
            "USD/shares",
            true,
        );
        let mut shares = extract_series(
            us_gaap,
            &[
                "WeightedAverageNumberOfDilutedSharesOutstanding",
                "WeightedAverageNumberOfSharesOutstandingBasic",
                "CommonStockSharesOutstanding",
            ],
            "shares",
            false,
        );
        if shares.is_empty() {
            if let Some(d) = dei {
                shares = extract_series(d, &["EntityCommonStockSharesOutstanding"], "shares", false);
            }
        }
        let ocf = extract_series(
            us_gaap,
            &[
                "NetCashProvidedByUsedInOperatingActivities",
                "NetCashProvidedByUsedInOperatingActivitiesContinuingOperations",
            ],
            "USD",
            true,
        );
        let capex = extract_series(
            us_gaap,
            &[
                "PaymentsToAcquirePropertyPlantAndEquipment",
                "PaymentsToAcquireProductiveAssets",
                "CapitalExpendituresIncurredButNotYetPaid",
            ],
            "USD",
            true,
        );
        let da = extract_series(
            us_gaap,
            &[
                "DepreciationDepletionAndAmortization",
                "DepreciationAndAmortization",
                "Depreciation",
            ],
            "USD",
            true,
        );
        let sbc = extract_series(
            us_gaap,
            &["ShareBasedCompensation", "AllocatedShareBasedCompensationExpense"],
            "USD",
            true,
        );
        let rd = extract_series(
            us_gaap,
            &["ResearchAndDevelopmentExpense", "ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost"],
            "USD",
            true,
        );
        let divs = extract_series(
            us_gaap,
            &["PaymentsOfDividendsCommonStock", "PaymentsOfDividends"],
            "USD",
            true,
        );
        let assets = extract_series(us_gaap, &["Assets"], "USD", false);
        let curr_assets = extract_series(us_gaap, &["AssetsCurrent"], "USD", false);
        let cash = extract_series(
            us_gaap,
            &[
                "CashCashEquivalentsAndShortTermInvestments",
                "CashAndCashEquivalentsAtCarryingValue",
            ],
            "USD",
            false,
        );
        let st_inv = extract_series(
            us_gaap,
            &["ShortTermInvestments", "MarketableSecuritiesCurrent"],
            "USD",
            false,
        );
        let ar = extract_series(
            us_gaap,
            &["AccountsReceivableNetCurrent", "ReceivablesNetCurrent"],
            "USD",
            false,
        );
        let inv = extract_series(us_gaap, &["InventoryNet"], "USD", false);
        let liab = extract_series(us_gaap, &["Liabilities"], "USD", false);
        let curr_liab = extract_series(us_gaap, &["LiabilitiesCurrent"], "USD", false);
        let lt_debt = extract_series(
            us_gaap,
            &[
                "LongTermDebtNoncurrent",
                "LongTermDebt",
                "LongTermDebtAndCapitalLeaseObligations",
            ],
            "USD",
            false,
        );
        let st_debt = extract_series(
            us_gaap,
            &[
                "LongTermDebtCurrent",
                "ShortTermBorrowings",
                "DebtCurrent",
                "CommercialPaper",
            ],
            "USD",
            false,
        );
        let equity = extract_series(
            us_gaap,
            &[
                "StockholdersEquity",
                "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest",
            ],
            "USD",
            false,
        );
        let interest = extract_series(
            us_gaap,
            &["InterestExpense", "InterestExpenseDebt", "InterestIncomeExpenseNet"],
            "USD",
            true,
        );
        let tax = extract_series(us_gaap, &["IncomeTaxExpenseBenefit"], "USD", true);
        let pretax = extract_series(
            us_gaap,
            &["IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest"],
            "USD",
            true,
        );
        let ret_earn = extract_series(us_gaap, &["RetainedEarningsAccumulatedDeficit"], "USD", false);

        // Collect all years seen across key statements
        for (fy, (_, end, filed, accn)) in revenues.iter().chain(assets.iter()).chain(net_inc.iter()) {
            year_meta
                .entry(*fy)
                .or_insert_with(|| (filed.clone(), end.clone(), accn.clone()));
        }

        let cik_num = cik.trim_start_matches('0');
        let mut years: Vec<i32> = year_meta.keys().copied().collect();
        years.sort();
        if years.len() > 6 {
            years = years.split_off(years.len() - 6);
        }

        years
            .into_iter()
            .map(|fy| {
                let (filed_date, period_end, accn) = year_meta
                    .get(&fy)
                    .cloned()
                    .unwrap_or_else(|| (format!("{}-02-15", fy + 1), format!("{}-12-31", fy), None));
                let sec_url = accn.as_ref().map(|a| {
                    let nodash = a.replace('-', "");
                    format!(
                        "https://www.sec.gov/Archives/edgar/data/{}/{}/{}-index.htm",
                        cik_num, nodash, a
                    )
                });
                let rev = revenues.get(&fy).map(|x| x.0);
                let cor = cost_rev.get(&fy).map(|x| x.0);
                let gp = gross_profit
                    .get(&fy)
                    .map(|x| x.0)
                    .or_else(|| match (rev, cor) {
                        (Some(r), Some(c)) => Some(r - c),
                        _ => None,
                    });
                let ocf_v = ocf.get(&fy).map(|x| x.0);
                let capex_v = capex.get(&fy).map(|x| x.0.abs());
                let fcf_v = match (ocf_v, capex_v) {
                    (Some(o), Some(c)) => Some(o - c),
                    (Some(o), None) => Some(o),
                    _ => None,
                };
                let cash_base = cash.get(&fy).map(|x| x.0);
                let cash_total = match (cash_base, st_inv.get(&fy).map(|x| x.0)) {
                    (Some(c), Some(s)) if c < s * 2.0 => Some(c + s),
                    (Some(c), _) => Some(c),
                    (None, Some(s)) => Some(s),
                    _ => None,
                };
                let ltd = lt_debt.get(&fy).map(|x| x.0.abs());
                let std = st_debt.get(&fy).map(|x| x.0.abs());
                let tot_assets = assets.get(&fy).map(|x| x.0);
                let tot_eq = equity.get(&fy).map(|x| x.0);
                let tot_liab = liab.get(&fy).map(|x| x.0).or_else(|| match (tot_assets, tot_eq) {
                    (Some(a), Some(e)) => Some(a - e),
                    _ => None,
                });
                let tot_debt = match (ltd, std) {
                    (Some(l), Some(s)) => Some(l + s),
                    (Some(l), None) => Some(l),
                    (None, Some(s)) => Some(s),
                    (None, None) if tot_assets.is_some() && tot_liab.is_some() => Some(0.0),
                    _ => None,
                };

                AnnualFinancials {
                    fiscal_year: fy,
                    period_end,
                    filed_date,
                    accession_number: accn,
                    sec_filing_url: sec_url,
                    revenue: rev,
                    cost_of_revenue: cor,
                    gross_profit: gp,
                    operating_income: op_inc.get(&fy).map(|x| x.0),
                    net_income: net_inc.get(&fy).map(|x| x.0),
                    eps_diluted: eps.get(&fy).map(|x| x.0),
                    diluted_shares: shares.get(&fy).map(|x| x.0),
                    operating_cash_flow: ocf_v,
                    capex: capex_v,
                    free_cash_flow: fcf_v,
                    depreciation_amortization: da.get(&fy).map(|x| x.0.abs()),
                    stock_based_compensation: sbc.get(&fy).map(|x| x.0.abs()),
                    research_development: rd.get(&fy).map(|x| x.0.abs()),
                    dividends_paid: divs.get(&fy).map(|x| x.0.abs()),
                    total_assets: tot_assets,
                    current_assets: curr_assets.get(&fy).map(|x| x.0),
                    cash_and_short_term_investments: cash_total,
                    accounts_receivable: ar.get(&fy).map(|x| x.0),
                    inventory: inv.get(&fy).map(|x| x.0),
                    total_liabilities: tot_liab,
                    current_liabilities: curr_liab.get(&fy).map(|x| x.0),
                    long_term_debt: ltd,
                    short_term_debt: std,
                    total_debt: tot_debt,
                    shareholders_equity: tot_eq,
                    interest_expense: interest.get(&fy).map(|x| x.0.abs()),
                    income_tax_expense: tax.get(&fy).map(|x| x.0),
                    pretax_income: pretax.get(&fy).map(|x| x.0),
                    retained_earnings: ret_earn.get(&fy).map(|x| x.0),
                }
            })
            .collect()
    }
}

/// Private local SQLite store (never committed to Git).
pub struct PrivateSqliteStore {
    conn: Connection,
}

impl PrivateSqliteStore {
    pub fn open(path: &Path) -> Result<Self> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        let conn = Connection::open(path)?;
        conn.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS sec_financials (
                symbol TEXT NOT NULL,
                cik TEXT NOT NULL,
                fiscal_year INTEGER NOT NULL,
                payload_json TEXT NOT NULL,
                retrieved_at TEXT NOT NULL,
                PRIMARY KEY (symbol, fiscal_year)
            );
            CREATE TABLE IF NOT EXISTS private_broker_snapshots (
                symbol TEXT PRIMARY KEY,
                source TEXT NOT NULL,
                redistribution_status TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                retrieved_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS private_broker_ohlcv (
                symbol TEXT NOT NULL,
                bar_date TEXT NOT NULL,
                open REAL, high REAL, low REAL, close REAL, volume INTEGER,
                source TEXT NOT NULL,
                PRIMARY KEY (symbol, bar_date)
            );
            CREATE TABLE IF NOT EXISTS refresh_runs (
                run_id TEXT PRIMARY KEY,
                started_at TEXT NOT NULL,
                completed_at TEXT NOT NULL,
                symbols_processed INTEGER NOT NULL,
                moomoo_connected INTEGER NOT NULL,
                sec_connected INTEGER NOT NULL,
                notes TEXT
            );
            ",
        )?;
        Ok(Self { conn })
    }

    pub fn default_path() -> PathBuf {
        std::env::var("MMARZKET_PRIVATE_DB")
            .map(PathBuf::from)
            .unwrap_or_else(|_| {
                dirs::home_dir()
                    .unwrap_or_else(|| PathBuf::from("/tmp"))
                    .join(".mmarzket/private.db")
            })
    }

    pub fn upsert_sec_financials(&self, symbol: &str, cik: &str, rows: &[AnnualFinancials]) -> Result<()> {
        let now = Utc::now().to_rfc3339();
        for row in rows {
            let json = serde_json::to_string(row)?;
            self.conn.execute(
                "INSERT OR REPLACE INTO sec_financials (symbol, cik, fiscal_year, payload_json, retrieved_at)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
                params![symbol, cik, row.fiscal_year, json, now],
            )?;
        }
        Ok(())
    }

    pub fn upsert_private_broker_snapshot(&self, symbol: &str, source: &str, payload: &serde_json::Value) -> Result<()> {
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            "INSERT OR REPLACE INTO private_broker_snapshots (symbol, source, redistribution_status, payload_json, retrieved_at)
             VALUES (?1, ?2, 'PRIVATE_ONLY_RESTRICTED', ?3, ?4)",
            params![symbol, source, payload.to_string(), now],
        )?;
        Ok(())
    }

    pub fn upsert_private_ohlcv(&self, symbol: &str, source: &str, bars: &[OhlcvBar]) -> Result<()> {
        for b in bars {
            self.conn.execute(
                "INSERT OR REPLACE INTO private_broker_ohlcv (symbol, bar_date, open, high, low, close, volume, source)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![symbol, b.date, b.open, b.high, b.low, b.close, b.volume as i64, source],
            )?;
        }
        Ok(())
    }

    pub fn record_refresh_run(
        &self,
        run_id: &str,
        started_at: DateTime<Utc>,
        symbols_processed: usize,
        moomoo_connected: bool,
        sec_connected: bool,
        notes: &str,
    ) -> Result<()> {
        self.conn.execute(
            "INSERT OR REPLACE INTO refresh_runs (run_id, started_at, completed_at, symbols_processed, moomoo_connected, sec_connected, notes)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                run_id,
                started_at.to_rfc3339(),
                Utc::now().to_rfc3339(),
                symbols_processed as i64,
                if moomoo_connected { 1 } else { 0 },
                if sec_connected { 1 } else { 0 },
                notes
            ],
        )?;
        Ok(())
    }
}

/// Deterministic synthetic reference market series for public GitHub Pages snapshots
/// when broker quotes/OHLCV cannot be publicly redistributed.
pub fn generate_synthetic_public_market_series(
    symbol: &str,
    sector: &str,
    latest_fin: Option<&AnnualFinancials>,
    as_of_date: NaiveDate,
) -> (MarketQuoteSnapshot, Vec<OhlcvBar>, AnalystEstimateSummary) {
    // Deterministic hash seed from symbol
    let mut seed: u64 = 14695981039346656037;
    for b in symbol.as_bytes() {
        seed ^= *b as u64;
        seed = seed.wrapping_mul(1099511628211);
    }
    let next_f = |s: &mut u64| -> f64 {
        *s = s.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        ((*s >> 11) as f64) / ((1u64 << 53) as f64)
    };

    // Anchor synthetic reference share price strictly to SEC EDGAR audited EPS/FCF/Equity multiples
    let target_pe = match sector {
        "Semiconductors" | "AI Infrastructure" => 26.0,
        "Software" => 28.0,
        "Healthcare" | "Biotechnology" => 21.0,
        "Retail" => 24.0,
        "Consumer Staples" => 20.0,
        "Manufacturing" => 19.0,
        "Oil & Gas" => 12.5,
        "Renewable Energy" => 16.0,
        "Utilities" => 17.5,
        "REITs" => 22.0,
        _ => 15.0,
    };

    let multiple_jitter = 0.58 + next_f(&mut seed) * 0.58; // 0.58x .. 1.16x realistic value-to-growth spread
    let (anchor_price, diluted_shares, eps_opt) = if let Some(f) = latest_fin {
        let sh = f.diluted_shares.filter(|x| *x > 1_000_000.0).unwrap_or(500_000_000.0);
        let eps = f.eps_diluted.or_else(|| f.net_income.map(|ni| ni / sh));
        let fcf_ps = f.free_cash_flow.map(|fcf| fcf / sh);
        let rev_ps = f.revenue.map(|r| r / sh);
        let px = match (eps.filter(|e| *e > 0.5), fcf_ps.filter(|x| *x > 0.5)) {
            (Some(e), Some(fp)) => {
                let blended = 0.45 * (e * target_pe) + 0.55 * (fp * (target_pe * 0.78));
                (blended * multiple_jitter).clamp(18.0, 1250.0)
            }
            (Some(e), None) => (e * target_pe * 0.85 * multiple_jitter).clamp(18.0, 1250.0),
            (None, Some(fp)) => (fp * target_pe * 0.80 * multiple_jitter).clamp(18.0, 900.0),
            _ => rev_ps
                .filter(|x| *x > 1.0)
                .map(|rp| (rp * 2.8 * multiple_jitter).clamp(15.0, 600.0))
                .unwrap_or_else(|| 65.0 + next_f(&mut seed) * 180.0),
        };
        (px, sh, eps)
    } else {
        (85.0 + next_f(&mut seed) * 120.0, 400_000_000.0, None)
    };

    // Generate 260 trading days ending on as_of_date (approx 1 year of daily bars)
    let mut trading_dates = Vec::with_capacity(260);
    let mut d = as_of_date;
    while trading_dates.len() < 260 {
        let wd = d.weekday();
        if wd != chrono::Weekday::Sat && wd != chrono::Weekday::Sun {
            trading_dates.push(d);
        }
        d = d.pred_opt().unwrap_or(d);
    }
    trading_dates.reverse();

    // Drift regime based on symbol hash so universe has realistic uptrends, pullbacks, and bases
    let drift_annual = -0.14 + next_f(&mut seed) * 0.52;
    let daily_drift = drift_annual / 252.0;
    let daily_vol = 0.011 + next_f(&mut seed) * 0.016;

    let mut raw_closes = Vec::with_capacity(260);
    let mut p = 100.0_f64;
    for i in 0..260 {
        let u1 = next_f(&mut seed).max(1e-6);
        let u2 = next_f(&mut seed);
        let z = (-2.0 * u1.ln()).sqrt() * (2.0 * std::f64::consts::PI * u2).cos();
        let wave = ((i as f64) / 28.0).sin() * 0.002;
        p *= (1.0 + daily_drift + wave + daily_vol * z).clamp(0.92, 1.08);
        raw_closes.push(p);
    }
    let scale = anchor_price / *raw_closes.last().unwrap_or(&100.0);

    let base_vol = ((diluted_shares * 0.0055).clamp(1_200_000.0, 45_000_000.0)) as f64;
    let mut bars = Vec::with_capacity(260);
    let mut prev_close = (raw_closes[0] * scale * 100.0).round() / 100.0;
    for (idx, dt) in trading_dates.iter().enumerate() {
        let close = ((raw_closes[idx] * scale) * 100.0).round() / 100.0;
        let open = ((prev_close * (1.0 + (next_f(&mut seed) - 0.5) * 0.008)) * 100.0).round() / 100.0;
        let spread = close * (0.006 + next_f(&mut seed) * 0.016);
        let high = (open.max(close) + spread * 0.6).max(open.max(close));
        let low = (open.min(close) - spread * 0.6).max(1.0);
        let vol_mult = 0.65 + next_f(&mut seed) * 0.85;
        let volume = (base_vol * vol_mult) as u64;
        bars.push(OhlcvBar {
            date: dt.format("%Y-%m-%d").to_string(),
            open: (open * 100.0).round() / 100.0,
            high: (high * 100.0).round() / 100.0,
            low: (low * 100.0).round() / 100.0,
            close,
            volume,
        });
        prev_close = close;
    }

    let last = bars.last().unwrap();
    let prev = &bars[bars.len() - 2];
    let change_pct = ((last.close - prev.close) / prev.close) * 100.0;
    let avg_vol_20: u64 = bars[bars.len() - 20..].iter().map(|b| b.volume).sum::<u64>() / 20;
    let market_cap = last.close * diluted_shares;
    // 36-month average market cap synthetic proxy (smoothed around current market cap using 260D mean)
    let avg_close_260: f64 = bars.iter().map(|b| b.close).sum::<f64>() / bars.len() as f64;
    let mcap_36m_avg = avg_close_260 * diluted_shares * 0.91;

    let div_yield = latest_fin
        .and_then(|f| f.dividends_paid)
        .filter(|d| *d > 0.0 && market_cap > 0.0)
        .map(|d| (d / market_cap) * 100.0);

    let trailing_pe = eps_opt.filter(|e| *e > 0.0).map(|e| last.close / e);
    let forward_pe = trailing_pe.map(|pe| pe * (0.86 + next_f(&mut seed) * 0.14));

    let quote = MarketQuoteSnapshot {
        symbol: symbol.to_string(),
        price: last.close,
        prev_close: prev.close,
        change_pct: (change_pct * 100.0).round() / 100.0,
        market_cap,
        avg_daily_volume_20d: avg_vol_20,
        avg_daily_dollar_volume: avg_vol_20 as f64 * last.close,
        beta: Some(((0.72 + next_f(&mut seed) * 0.78) * 100.0).round() / 100.0),
        dividend_yield_pct: div_yield.map(|v| (v * 100.0).round() / 100.0),
        trailing_pe: trailing_pe.map(|v| (v * 100.0).round() / 100.0),
        forward_pe: forward_pe.map(|v| (v * 100.0).round() / 100.0),
        data_date: last.date.clone(),
        data_class: RedistributionStatus::SyntheticDemoMarketPrice,
        source: "Synthetic Reference Series (anchored to SEC EDGAR fundamentals; Moomoo broker quotes excluded from public export)".to_string(),
        market_cap_36m_avg: mcap_36m_avg,
    };

    // Synthetic earnings momentum reference (clearly marked SyntheticDemoMarketPrice)
    let rev30 = ((next_f(&mut seed) - 0.35) * 8.0 * 100.0).round() / 100.0;
    let rev90 = ((rev30 * 1.4 + (next_f(&mut seed) - 0.4) * 5.0) * 100.0).round() / 100.0;
    let eps_surp = ((next_f(&mut seed) - 0.2) * 12.0 * 100.0).round() / 100.0;
    let rev_surp = ((next_f(&mut seed) - 0.25) * 5.0 * 100.0).round() / 100.0;
    let beats = if eps_surp > 0.0 {
        1 + (next_f(&mut seed) * 4.0) as u32
    } else {
        0
    };
    let guidance = if rev30 > 1.5 {
        "raised"
    } else if rev30 < -1.5 {
        "lowered"
    } else {
        "maintained"
    };
    let days_to = 5 + (next_f(&mut seed) * 55.0) as i64;
    let next_date = as_of_date
        .checked_add_days(chrono::Days::new(days_to as u64))
        .unwrap_or(as_of_date)
        .format("%Y-%m-%d")
        .to_string();

    let estimates = AnalystEstimateSummary {
        eps_revision_30d_pct: Some(rev30),
        eps_revision_90d_pct: Some(rev90),
        last_eps_surprise_pct: Some(eps_surp),
        last_revenue_surprise_pct: Some(rev_surp),
        consecutive_beats: beats,
        guidance_trend: guidance.to_string(),
        num_analysts: Some(14 + (next_f(&mut seed) * 26.0) as u32),
        consensus_target_price: Some(((last.close * (1.02 + next_f(&mut seed) * 0.18)) * 100.0).round() / 100.0),
        next_earnings_date: Some(next_date),
        days_to_earnings: Some(days_to),
        data_class: RedistributionStatus::SyntheticDemoMarketPrice,
    };

    (quote, bars, estimates)
}

use chrono::Datelike;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn moomoo_adapter_blocks_trading_commands() {
        let adapter = MoomooCliAdapter::new("/nonexistent/moomoo");
        for forbidden in ["order", "account", "position", "deal", "sim", "watchlist"] {
            let err = adapter.run_read_only(forbidden, &[]).unwrap_err();
            assert!(
                err.to_string().contains("Security block"),
                "Expected security block for {}",
                forbidden
            );
        }
    }

    #[test]
    fn synthetic_market_series_is_deterministic_and_tagged() {
        let d = NaiveDate::from_ymd_opt(2026, 12, 31).unwrap();
        let (q1, b1, _) = generate_synthetic_public_market_series("AAPL", "AI Infrastructure", None, d);
        let (q2, b2, _) = generate_synthetic_public_market_series("AAPL", "AI Infrastructure", None, d);
        assert_eq!(q1.price, q2.price);
        assert_eq!(b1.len(), 260);
        assert_eq!(b1.len(), b2.len());
        assert_eq!(q1.data_class, RedistributionStatus::SyntheticDemoMarketPrice);
    }
}
