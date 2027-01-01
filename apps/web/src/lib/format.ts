export type CurrencyCode = 'USD' | 'MYR';
export type InvestmentProfile = 'long_term' | 'swing';

export function formatMoney(
  usdValue: number | null | undefined,
  currency: CurrencyCode = 'USD',
  usdMyr = 4.42,
  decimals = 2
): string {
  if (usdValue === null || usdValue === undefined || !Number.isFinite(usdValue)) return '—';
  const converted = currency === 'MYR' ? usdValue * usdMyr : usdValue;
  const prefix = currency === 'MYR' ? 'RM ' : '$';
  const abs = Math.abs(converted);
  const sign = converted < 0 ? '-' : '';
  return `${sign}${prefix}${abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatCompactMoney(
  usdValue: number | null | undefined,
  currency: CurrencyCode = 'USD',
  usdMyr = 4.42
): string {
  if (usdValue === null || usdValue === undefined || !Number.isFinite(usdValue)) return '—';
  const v = currency === 'MYR' ? usdValue * usdMyr : usdValue;
  const prefix = currency === 'MYR' ? 'RM ' : '$';
  const abs = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (abs >= 1e12) return `${sign}${prefix}${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}${prefix}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}${prefix}${(abs / 1e6).toFixed(1)}M`;
  return `${sign}${prefix}${abs.toFixed(0)}`;
}

export function formatPct(val: number | null | undefined, signed = false, decimals = 1): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  const sign = signed && val > 0 ? '+' : '';
  return `${sign}${val.toFixed(decimals)}%`;
}

export function formatNum(val: number | null | undefined, decimals = 2, suffix = ''): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  return `${val.toFixed(decimals)}${suffix}`;
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  return iso.slice(0, 10);
}

/** Deterministic client-side interactive FCFF DCF matching crates/valuation_engine exactly. */
export interface InteractiveDcfParams {
  initialFcff: number;
  growthRatePct: number;
  waccPct: number;
  terminalGrowthPct: number;
  forecastYears: number;
  excessCash: number;
  totalDebt: number;
  dilutedShares: number;
  currentPrice: number;
}

export interface InteractiveDcfResult {
  valid: boolean;
  error?: string;
  pvForecastFcff: number;
  pvTerminalValue: number;
  enterpriseValue: number;
  equityValue: number;
  fairValuePerShare: number;
  marginOfSafetyPct: number;
  potentialUpsidePct: number;
  preferredEntry25Pct: number;
  yearlyFcff: { year: number; fcff: number; pv: number }[];
}

export function calculateInteractiveDcf(p: InteractiveDcfParams): InteractiveDcfResult {
  const wacc = p.waccPct / 100;
  const tg = p.terminalGrowthPct / 100;
  const g = p.growthRatePct / 100;
  if (wacc <= tg || wacc <= 0) {
    return {
      valid: false,
      error: 'WACC must strictly exceed Terminal Growth rate.',
      pvForecastFcff: 0,
      pvTerminalValue: 0,
      enterpriseValue: 0,
      equityValue: 0,
      fairValuePerShare: 0,
      marginOfSafetyPct: 0,
      potentialUpsidePct: 0,
      preferredEntry25Pct: 0,
      yearlyFcff: [],
    };
  }
  if (p.dilutedShares <= 0 || p.initialFcff <= 0) {
    return {
      valid: false,
      error: 'Initial FCFF and diluted shares must be positive.',
      pvForecastFcff: 0,
      pvTerminalValue: 0,
      enterpriseValue: 0,
      equityValue: 0,
      fairValuePerShare: 0,
      marginOfSafetyPct: 0,
      potentialUpsidePct: 0,
      preferredEntry25Pct: 0,
      yearlyFcff: [],
    };
  }
  const n = Math.min(Math.max(Math.round(p.forecastYears), 1), 15);
  let fcff = p.initialFcff;
  let pvFcff = 0;
  const yearlyFcff: { year: number; fcff: number; pv: number }[] = [];
  for (let t = 1; t <= n; t++) {
    fcff *= 1 + g;
    const pv = fcff / Math.pow(1 + wacc, t);
    pvFcff += pv;
    yearlyFcff.push({ year: t, fcff, pv });
  }
  const fcffN1 = fcff * (1 + tg);
  const tv = fcffN1 / (wacc - tg);
  const pvTv = tv / Math.pow(1 + wacc, n);
  const ev = pvFcff + pvTv;
  const eq = ev + p.excessCash - p.totalDebt;
  const fv = Math.max(0, eq / p.dilutedShares);
  const mos = fv > 0 ? ((fv - p.currentPrice) / fv) * 100 : -100;
  const upside = p.currentPrice > 0 ? ((fv - p.currentPrice) / p.currentPrice) * 100 : 0;

  return {
    valid: true,
    pvForecastFcff: pvFcff,
    pvTerminalValue: pvTv,
    enterpriseValue: ev,
    equityValue: eq,
    fairValuePerShare: Math.round(fv * 100) / 100,
    marginOfSafetyPct: Math.round(mos * 100) / 100,
    potentialUpsidePct: Math.round(upside * 100) / 100,
    preferredEntry25Pct: Math.round(fv * 0.75 * 100) / 100,
    yearlyFcff,
  };
}

/** Deterministic Malaysian investor position-size calculator (Section 20). */
export interface RiskCalcInput {
  capitalMyr: number;
  usdMyrRate: number;
  riskPct: number;
  entryPriceUsd: number;
  invalidationPriceUsd: number;
  targetPriceUsd: number;
  brokerFeeUsd: number;
  fxSpreadPct: number;
  allowFractional: boolean;
}

export interface RiskCalcOutput {
  valid: boolean;
  error?: string;
  capitalUsd: number;
  riskBudgetMyr: number;
  riskBudgetUsd: number;
  riskPerShareUsd: number;
  shares: number;
  positionValueUsd: number;
  positionValueMyr: number;
  capitalUtilizationPct: number;
  estimatedLossUsd: number;
  estimatedLossMyr: number;
  estimatedGainUsd: number;
  estimatedGainMyr: number;
  rewardToRisk: number;
  feeAndFxDragUsd: number;
  fxSensitivity5PctMyr: number;
  cashConstrained: boolean;
}

export function calculatePositionSize(i: RiskCalcInput): RiskCalcOutput {
  const zero: RiskCalcOutput = {
    valid: false,
    capitalUsd: 0,
    riskBudgetMyr: 0,
    riskBudgetUsd: 0,
    riskPerShareUsd: 0,
    shares: 0,
    positionValueUsd: 0,
    positionValueMyr: 0,
    capitalUtilizationPct: 0,
    estimatedLossUsd: 0,
    estimatedLossMyr: 0,
    estimatedGainUsd: 0,
    estimatedGainMyr: 0,
    rewardToRisk: 0,
    feeAndFxDragUsd: 0,
    fxSensitivity5PctMyr: 0,
    cashConstrained: false,
  };
  if (i.capitalMyr <= 0 || i.usdMyrRate <= 0 || i.entryPriceUsd <= 0) {
    return { ...zero, error: 'Capital, USD/MYR rate, and entry price must be positive.' };
  }
  const riskPerShare = i.entryPriceUsd - i.invalidationPriceUsd;
  if (riskPerShare <= 0) {
    return { ...zero, error: 'Invalidation price must be strictly below entry price (long-only).' };
  }
  const capitalUsd = i.capitalMyr / i.usdMyrRate;
  const riskBudgetMyr = i.capitalMyr * (i.riskPct / 100);
  const riskBudgetUsd = riskBudgetMyr / i.usdMyrRate;

  const fxCostPerShare = i.entryPriceUsd * (i.fxSpreadPct / 100) * 2; // round-trip conversion
  const effectiveRiskPerShare = riskPerShare + fxCostPerShare;
  const rawSharesByRisk = Math.max(0, (riskBudgetUsd - i.brokerFeeUsd * 2) / effectiveRiskPerShare);
  const maxAffordableShares = Math.max(0, (capitalUsd - i.brokerFeeUsd) / (i.entryPriceUsd * (1 + i.fxSpreadPct / 100)));

  const cashConstrained = rawSharesByRisk > maxAffordableShares;
  const rawShares = Math.min(rawSharesByRisk, maxAffordableShares);
  const shares = i.allowFractional ? Math.floor(rawShares * 10000) / 10000 : Math.floor(rawShares);

  const posUsd = shares * i.entryPriceUsd;
  const posMyr = posUsd * i.usdMyrRate;
  const fxDragUsd = posUsd * (i.fxSpreadPct / 100) * 2;
  const totalFeesUsd = i.brokerFeeUsd * 2 + fxDragUsd;
  const estLossUsd = shares * riskPerShare + totalFeesUsd;
  const estGainUsd = Math.max(0, shares * (i.targetPriceUsd - i.entryPriceUsd) - totalFeesUsd);
  const rr = estLossUsd > 0 ? estGainUsd / estLossUsd : 0;

  return {
    valid: true,
    capitalUsd,
    riskBudgetMyr,
    riskBudgetUsd,
    riskPerShareUsd: riskPerShare,
    shares,
    positionValueUsd: posUsd,
    positionValueMyr: posMyr,
    capitalUtilizationPct: capitalUsd > 0 ? (posUsd / capitalUsd) * 100 : 0,
    estimatedLossUsd: estLossUsd,
    estimatedLossMyr: estLossUsd * i.usdMyrRate,
    estimatedGainUsd: estGainUsd,
    estimatedGainMyr: estGainUsd * i.usdMyrRate,
    rewardToRisk: rr,
    feeAndFxDragUsd: totalFeesUsd,
    fxSensitivity5PctMyr: posMyr * 0.05,
    cashConstrained,
  };
}
