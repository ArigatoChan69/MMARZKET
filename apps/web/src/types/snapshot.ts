import { z } from 'zod';

export const RedistributionStatusSchema = z.enum([
  'PUBLIC_DOMAIN_SEC_EDGAR',
  'DERIVED_PUBLIC_RESEARCH',
  'SYNTHETIC_DEMO_MARKET_PRICE',
  'PRIVATE_ONLY_RESTRICTED',
  'UNKNOWN_RIGHTS',
]);

export const ShariahStatusSchema = z.enum([
  'COMPLIANT',
  'NON_COMPLIANT',
  'UNDER_REVIEW',
  'UNKNOWN',
  'STATUS_CHANGED',
  'STALE',
]);

export type ShariahStatus = z.infer<typeof ShariahStatusSchema>;

export interface ScoreTrace {
  metric: string;
  value: number | null;
  formatted_value: string;
  raw_score: number | null;
  weight_original: number;
  weight_effective: number;
  formula: string;
  calculation_detail: string;
  source: string;
}

export interface CategoryScore {
  name: string;
  score: number;
  coverage_pct: number;
  excluded_metrics: string[];
  traces: ScoreTrace[];
}

export interface PiotroskiComponent {
  id: number;
  name: string;
  passed: boolean | null;
  detail: string;
}

export interface PiotroskiResult {
  score: number;
  max_available: number;
  components: PiotroskiComponent[];
}

export interface MoatBreakdown {
  pricing_power: number;
  switching_costs: number;
  competitive_advantages: number;
  intellectual_property: number;
  market_position: number;
  total: number;
  evidence_date: string;
  evidence_summary: string;
}

export interface EarningsQualityFlag {
  flag: string;
  severity: string;
  observation: string;
  reasonable_alternatives: string;
}

export interface DataConfidenceResult {
  score: number;
  classification: string;
  weighted_coverage_pct: number;
  completeness: number;
  source_reliability: number;
  freshness: number;
  cross_source_consistency: number;
  historical_coverage: number;
  eligible_for_official_score: boolean;
  eligible_for_watchlist: boolean;
  excluded_metrics: string[];
}

export interface KeyFundamentalMetrics {
  roic_pct: number | null;
  roic_3y_median_pct: number | null;
  roic_minus_wacc_pct: number | null;
  roe_pct: number | null;
  roa_pct: number | null;
  gross_margin_pct: number | null;
  operating_margin_pct: number | null;
  net_margin_pct: number | null;
  gross_profit_to_assets_pct: number | null;
  revenue_growth_yoy_pct: number | null;
  revenue_cagr_3y_pct: number | null;
  eps_growth_yoy_pct: number | null;
  eps_cagr_3y_pct: number | null;
  fcf_growth_yoy_pct: number | null;
  fcf_margin_pct: number | null;
  fcf_yield_pct: number | null;
  ocf_to_net_income: number | null;
  accrual_ratio_pct: number | null;
  sbc_to_revenue_pct: number | null;
  net_debt_to_ebitda: number | null;
  interest_coverage: number | null;
  current_ratio: number | null;
  quick_ratio: number | null;
  debt_to_equity: number | null;
  share_dilution_yoy_pct: number | null;
}

export interface FundamentalScores {
  long_term_score: number;
  long_term_grade: string;
  long_term_grade_label: string;
  swing_score: number;
  swing_grade: string;
  swing_grade_label: string;
  quality: CategoryScore;
  growth: CategoryScore;
  financial_health: CategoryScore;
  cash_flow: CategoryScore;
  earnings_momentum: CategoryScore;
  valuation_score: number;
  risk_penalty: number;
  piotroski: PiotroskiResult;
  altman_z_score: number | null;
  altman_zone: string;
  moat: MoatBreakdown;
  growth_classification: string;
  dilution_classification: string;
  earnings_quality_flags: EarningsQualityFlag[];
  key_metrics: KeyFundamentalMetrics;
  sector_peer_count: number;
  sector_blended: boolean;
  data_confidence: DataConfidenceResult;
}

export interface DcfInputs {
  initial_fcff: number;
  growth_rate: number;
  wacc: number;
  terminal_growth: number;
  forecast_years: number;
  excess_cash: number;
  non_operating_assets: number;
  total_debt: number;
  other_senior_claims: number;
  diluted_shares: number;
}

export interface DcfScenarioResult {
  label: string;
  growth_rate_pct: number;
  wacc_pct: number;
  terminal_growth_pct: number;
  forecast_years: number;
  pv_forecast_fcff: number;
  pv_terminal_value: number;
  enterprise_value: number;
  equity_value: number;
  fair_value_per_share: number;
  margin_of_safety_pct: number;
  potential_upside_pct: number;
}

export interface ValuationSummary {
  dcf_available: boolean;
  dcf_suppression_reason: string | null;
  base_inputs: DcfInputs | null;
  bear: DcfScenarioResult | null;
  base: DcfScenarioResult | null;
  bull: DcfScenarioResult | null;
  fair_value_base: number | null;
  preferred_research_price: number | null;
  margin_of_safety_pct: number | null;
  potential_upside_pct: number | null;
  discount_zone: string;
  research_price_levels: { margin_of_safety_pct: number; price_usd: number; label: string }[];
  reverse_dcf_implied_growth_pct: number | null;
  historical_multiple_fair_value: number | null;
  comparable_fair_value: number | null;
  earnings_power_value_per_share: number | null;
  multiples: {
    trailing_pe: number | null;
    forward_pe: number | null;
    peg_ratio: number | null;
    price_to_book: number | null;
    price_to_sales: number | null;
    ev_to_ebitda: number | null;
    ev_to_ebit: number | null;
    earnings_yield_pct: number | null;
    fcf_yield_pct: number | null;
  };
  sensitivity_matrix: { wacc_pct: number; terminal_growth_pct: number; fair_value_per_share: number | null }[];
  valuation_score: number;
  dcf_component_score: number | null;
  uncertainty_note: string;
}

export interface FinancialRatioCheck {
  metric: string;
  formula: string;
  numerator: number | null;
  denominator: number | null;
  ratio_pct: number | null;
  threshold_pct: number;
  passed: boolean | null;
  note: string;
}

export interface ShariahAssessment {
  status: ShariahStatus;
  eligible_for_primary_lists: boolean;
  primary_methodology: string;
  methodology_version: string;
  verification_basis: 'INDEPENDENT_CALCULATION' | 'VERIFIED_THIRD_PARTY';
  verification_source: string;
  review_date: string;
  business_activity_status: string;
  business_activity_notes: string;
  prohibited_activities_flagged: string[];
  financial_checks: FinancialRatioCheck[];
  alternative_profiles: {
    profile_id: string;
    methodology_name: string;
    methodology_version: string;
    status: ShariahStatus;
    financial_checks: FinancialRatioCheck[];
    purification_ratio_pct: number | null;
  }[];
  purification_ratio_pct: number | null;
  purification_note: string;
  missing_evidence: string[];
  history: { date: string; previous_status: ShariahStatus | null; new_status: ShariahStatus; reason: string }[];
}

export interface TechnicalAnalysis {
  trend: string;
  market_regime: string;
  moving_averages: {
    sma_20: number | null;
    sma_50: number | null;
    sma_100: number | null;
    sma_150: number | null;
    sma_200: number | null;
    ema_9: number | null;
    ema_20: number | null;
    ema_21: number | null;
    ema_50: number | null;
  };
  rsi_14: number | null;
  macd_line: number | null;
  macd_signal: number | null;
  macd_histogram: number | null;
  atr_14: number | null;
  atr_pct: number | null;
  adx_14: number | null;
  bollinger_upper: number | null;
  bollinger_middle: number | null;
  bollinger_lower: number | null;
  obv_trend: string;
  relative_volume_20d: number | null;
  relative_strength_rating: number;
  anchored_vwap_52w_low: number | null;
  high_52w: number;
  low_52w: number;
  pct_from_52w_high: number;
  pct_above_52w_low: number;
  support_zones: number[];
  resistance_zones: number[];
  setup_complete: boolean;
  research_entry_range: [number, number] | null;
  invalidation_level: number | null;
  risk_reward_ratio: number | null;
  strategies: {
    id: string;
    name: string;
    status: string;
    experimental: boolean;
    criteria_passed: number;
    criteria_total: number;
    summary: string;
  }[];
  volume_profile: { price_level: number; volume: number }[];
  non_repainting_note: string;
}

export interface RiskAssessment {
  total_penalty: number;
  risk_level: string;
  penalties: {
    category: string;
    trigger: string;
    evidence: string;
    date: string;
    severity: string;
    deducted_points: number;
    review_conditions: string;
  }[];
  critical_overrides: { code: string; reason: string; removes_from_primary_rankings: boolean }[];
  excluded_from_primary_rankings: boolean;
  geopolitical_exposure: string[];
  upcoming_earnings_warning: string | null;
}

export interface AnnualFinancials {
  fiscal_year: number;
  period_end: string;
  filed_date: string;
  accession_number: string | null;
  sec_filing_url: string | null;
  revenue: number | null;
  cost_of_revenue: number | null;
  gross_profit: number | null;
  operating_income: number | null;
  net_income: number | null;
  eps_diluted: number | null;
  diluted_shares: number | null;
  operating_cash_flow: number | null;
  capex: number | null;
  free_cash_flow: number | null;
  depreciation_amortization: number | null;
  stock_based_compensation: number | null;
  research_development: number | null;
  dividends_paid: number | null;
  total_assets: number | null;
  current_assets: number | null;
  cash_and_short_term_investments: number | null;
  accounts_receivable: number | null;
  inventory: number | null;
  total_liabilities: number | null;
  current_liabilities: number | null;
  long_term_debt: number | null;
  short_term_debt: number | null;
  total_debt: number | null;
  shareholders_equity: number | null;
  interest_expense: number | null;
  income_tax_expense: number | null;
  pretax_income: number | null;
  retained_earnings: number | null;
}

export interface PublicStockRecord {
  symbol: string;
  name: string;
  exchange: string;
  cik: string;
  sector: string;
  industry: string;
  cap_tier: string;
  style: string[];
  universe_tier: string;
  exclusion_reasons: string[];
  quote: {
    symbol: string;
    price: number;
    prev_close: number;
    change_pct: number;
    market_cap: number;
    avg_daily_volume_20d: number;
    avg_daily_dollar_volume: number;
    beta: number | null;
    dividend_yield_pct: number | null;
    trailing_pe: number | null;
    forward_pe: number | null;
    data_date: string;
    data_class: string;
    source: string;
    market_cap_36m_avg: number;
  };
  estimates: {
    eps_revision_30d_pct: number | null;
    eps_revision_90d_pct: number | null;
    last_eps_surprise_pct: number | null;
    last_revenue_surprise_pct: number | null;
    consecutive_beats: number;
    guidance_trend: string;
    num_analysts: number | null;
    consensus_target_price: number | null;
    next_earnings_date: string | null;
    days_to_earnings: number | null;
    data_class: string;
  };
  shariah: ShariahAssessment;
  scores: FundamentalScores;
  valuation: ValuationSummary;
  technical: TechnicalAnalysis;
  risk: RiskAssessment;
  data_confidence: DataConfidenceResult;
  financial_history: AnnualFinancials[];
  report: {
    investment_summary: string;
    business_model: string;
    revenue_breakdown: string;
    competitive_position: string;
    financial_strength: string;
    growth_outlook: string;
    cash_flow_quality: string;
    valuation_summary: string;
    bull_case: string;
    base_case: string;
    bear_case: string;
    upcoming_catalysts: string[];
    geopolitical_exposure: string[];
    risk_factors: string[];
    thesis_invalidation: string[];
    research_price_zones: string;
    source_references: { title: string; url: string; data_class: string; observed_date: string }[];
    last_review_date: string;
  };
  provenance: {
    fundamentals_source: string;
    fundamentals_data_class: string;
    latest_filing_date: string | null;
    sec_edgar_url: string;
    market_price_source: string;
    market_price_data_class: string;
    last_updated: string;
  };
}

export interface OhlcvBar {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SectorSummary {
  sector: string;
  stock_count: number;
  shariah_compliant_count: number;
  avg_long_term_score: number;
  avg_swing_score: number;
  avg_roic_pct: number | null;
  avg_rev_growth_pct: number | null;
  avg_mos_pct: number | null;
  avg_change_pct: number;
  top_symbols: string[];
}

export interface AutoWatchlist {
  id: string;
  name: string;
  description: string;
  criteria: string;
  requires_shariah_verified: boolean;
  symbols: string[];
}

export interface MarketIntelligenceEvent {
  id: string;
  date: string;
  category: string;
  title: string;
  what_happened: string;
  source_name: string;
  source_url: string;
  source_reliability: string;
  exposed_symbols: string[];
  affected_segments: string[];
  financial_transmission: string;
  positive_scenario: string;
  negative_scenario: string;
  impact_horizon: string;
  invalidation_evidence: string;
  confirmed_facts: string;
  analyst_interpretation: string;
}

export interface PublicSnapshot {
  schema_version: string;
  snapshot_id: string;
  generated_at: string;
  data_classes_present: string[];
  export_mode: string;
  licensing_notice: string;
  providers_summary: {
    name: string;
    connected: boolean;
    mode: string;
    last_checked: string;
    latency_ms: number | null;
    public_redistribution: string;
    notes: string;
  }[];
  market_overview: {
    as_of_date: string;
    market_regime: string;
    total_universe_count: number;
    shariah_compliant_count: number;
    shariah_under_review_count: number;
    shariah_non_compliant_count: number;
    fundamental_opportunity_count: number;
    swing_opportunity_count: number;
    breadth_above_sma50_pct: number;
    breadth_above_sma200_pct: number;
    usd_myr_reference: number;
    data_status_banner: string;
  };
  universe_filters: {
    min_market_cap_usd: number;
    min_avg_daily_dollar_volume_usd: number;
    min_share_price_usd: number;
    supported_exchanges: string[];
    excluded_instrument_types: string[];
  };
  excluded_restricted_fields: string[];
  stocks: PublicStockRecord[];
  sector_summaries: SectorSummary[];
  watchlists: AutoWatchlist[];
  market_intelligence: MarketIntelligenceEvent[];
  backtesting_report: {
    status: string;
    validated: boolean;
    headline_notice: string;
    constraints: {
      point_in_time_enforced: boolean;
      includes_delisted_securities: boolean;
      historical_shariah_archive_available: boolean;
      transaction_cost_bps: number;
      slippage_bps: number;
      fx_conversion_bps: number;
      min_liquidity_usd: number;
      walk_forward_windows: number;
    };
    missing_requirements: string[];
    bias_controls_implemented: string[];
    metrics: Record<string, number> | null;
    benchmark_comparison_note: string;
    methodology_disclaimer: string;
  };
  update_history: {
    snapshot_id: string;
    timestamp: string;
    model_version: string;
    companies_processed: number;
    shariah_compliant: number;
    summary: string;
    changed_companies: string[];
    data_availability_note: string;
  }[];
  methodology_version: string;
}

export const PublicSnapshotGuard = z.object({
  schema_version: z.string(),
  snapshot_id: z.string().min(4),
  generated_at: z.string(),
  export_mode: z.string(),
  stocks: z.array(z.object({ symbol: z.string(), name: z.string() }).passthrough()).min(1),
}).passthrough();
