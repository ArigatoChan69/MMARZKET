use market_data::OhlcvBar;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MovingAverages {
    pub sma_20: Option<f64>,
    pub sma_50: Option<f64>,
    pub sma_100: Option<f64>,
    pub sma_150: Option<f64>,
    pub sma_200: Option<f64>,
    pub ema_9: Option<f64>,
    pub ema_20: Option<f64>,
    pub ema_21: Option<f64>,
    pub ema_50: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StrategySignal {
    pub id: String,
    pub name: String,
    pub status: String, // "ACTIVE" | "INCOMPLETE" | "NOT_MET"
    pub experimental: bool,
    pub criteria_passed: usize,
    pub criteria_total: usize,
    pub summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VolumeBucket {
    pub price_level: f64,
    pub volume: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TechnicalAnalysis {
    pub trend: String, // "Stage 2 Uptrend" | "Constructive Uptrend" | "Consolidation / Base" | "Downtrend"
    pub market_regime: String,
    pub moving_averages: MovingAverages,
    pub rsi_14: Option<f64>,
    pub macd_line: Option<f64>,
    pub macd_signal: Option<f64>,
    pub macd_histogram: Option<f64>,
    pub atr_14: Option<f64>,
    pub atr_pct: Option<f64>,
    pub adx_14: Option<f64>,
    pub bollinger_upper: Option<f64>,
    pub bollinger_middle: Option<f64>,
    pub bollinger_lower: Option<f64>,
    pub obv_trend: String,
    pub relative_volume_20d: Option<f64>,
    pub relative_strength_rating: f64, // 0..99 percentile vs universe/benchmark
    pub anchored_vwap_52w_low: Option<f64>,
    pub high_52w: f64,
    pub low_52w: f64,
    pub pct_from_52w_high: f64,
    pub pct_above_52w_low: f64,
    pub support_zones: Vec<f64>,
    pub resistance_zones: Vec<f64>,
    pub setup_complete: bool,
    pub research_entry_range: Option<(f64, f64)>,
    pub invalidation_level: Option<f64>,
    pub risk_reward_ratio: Option<f64>,
    pub strategies: Vec<StrategySignal>,
    pub volume_profile: Vec<VolumeBucket>,
    pub non_repainting_note: String,
}

fn r2(v: f64) -> f64 {
    (v * 100.0).round() / 100.0
}

pub fn sma(values: &[f64], period: usize) -> Option<f64> {
    if values.len() < period || period == 0 {
        return None;
    }
    let slice = &values[values.len() - period..];
    Some(slice.iter().sum::<f64>() / period as f64)
}

pub fn ema_series(values: &[f64], period: usize) -> Vec<f64> {
    if values.is_empty() || period == 0 {
        return vec![];
    }
    let k = 2.0 / (period as f64 + 1.0);
    let mut out = Vec::with_capacity(values.len());
    let mut cur = values[0];
    out.push(cur);
    for &v in &values[1..] {
        cur = v * k + cur * (1.0 - k);
        out.push(cur);
    }
    out
}

pub fn rsi_14(closes: &[f64]) -> Option<f64> {
    if closes.len() < 15 {
        return None;
    }
    let mut avg_gain = 0.0;
    let mut avg_loss = 0.0;
    for i in 1..=14 {
        let diff = closes[i] - closes[i - 1];
        if diff > 0.0 {
            avg_gain += diff;
        } else {
            avg_loss += -diff;
        }
    }
    avg_gain /= 14.0;
    avg_loss /= 14.0;
    for i in 15..closes.len() {
        let diff = closes[i] - closes[i - 1];
        let g = diff.max(0.0);
        let l = (-diff).max(0.0);
        avg_gain = (avg_gain * 13.0 + g) / 14.0;
        avg_loss = (avg_loss * 13.0 + l) / 14.0;
    }
    if avg_loss == 0.0 {
        return Some(100.0);
    }
    let rs = avg_gain / avg_loss;
    Some(100.0 - (100.0 / (1.0 + rs)))
}

pub fn atr_14(bars: &[OhlcvBar]) -> Option<f64> {
    if bars.len() < 15 {
        return None;
    }
    let mut trs = Vec::with_capacity(bars.len() - 1);
    for i in 1..bars.len() {
        let h = bars[i].high;
        let l = bars[i].low;
        let pc = bars[i - 1].close;
        let tr = (h - l).max((h - pc).abs()).max((l - pc).abs());
        trs.push(tr);
    }
    let mut atr = trs[..14].iter().sum::<f64>() / 14.0;
    for &tr in &trs[14..] {
        atr = (atr * 13.0 + tr) / 14.0;
    }
    Some(atr)
}

pub fn adx_14(bars: &[OhlcvBar]) -> Option<f64> {
    if bars.len() < 29 {
        return None;
    }
    let mut tr_s = 0.0;
    let mut pdm_s = 0.0;
    let mut ndm_s = 0.0;
    let mut dx_vals = Vec::new();
    for i in 1..bars.len() {
        let up = bars[i].high - bars[i - 1].high;
        let dn = bars[i - 1].low - bars[i].low;
        let pdm = if up > dn && up > 0.0 { up } else { 0.0 };
        let ndm = if dn > up && dn > 0.0 { dn } else { 0.0 };
        let tr = (bars[i].high - bars[i].low)
            .max((bars[i].high - bars[i - 1].close).abs())
            .max((bars[i].low - bars[i - 1].close).abs());
        if i <= 14 {
            tr_s += tr;
            pdm_s += pdm;
            ndm_s += ndm;
        } else {
            tr_s = tr_s - (tr_s / 14.0) + tr;
            pdm_s = pdm_s - (pdm_s / 14.0) + pdm;
            ndm_s = ndm_s - (ndm_s / 14.0) + ndm;
        }
        if i >= 14 && tr_s > 0.0 {
            let pdi = 100.0 * (pdm_s / tr_s);
            let ndi = 100.0 * (ndm_s / tr_s);
            let denom = pdi + ndi;
            if denom > 0.0 {
                dx_vals.push(100.0 * (pdi - ndi).abs() / denom);
            }
        }
    }
    if dx_vals.len() < 14 {
        return None;
    }
    let mut adx = dx_vals[..14].iter().sum::<f64>() / 14.0;
    for &dx in &dx_vals[14..] {
        adx = (adx * 13.0 + dx) / 14.0;
    }
    Some(adx)
}

pub fn analyze_technicals(bars: &[OhlcvBar], benchmark_return_6m: f64) -> TechnicalAnalysis {
    let closes: Vec<f64> = bars.iter().map(|b| b.close).collect();
    let price = *closes.last().unwrap_or(&0.0);

    let sma_20 = sma(&closes, 20).map(r2);
    let sma_50 = sma(&closes, 50).map(r2);
    let sma_100 = sma(&closes, 100).map(r2);
    let sma_150 = sma(&closes, 150).map(r2);
    let sma_200 = sma(&closes, 200).map(r2);
    let sma_200_prev20 = if closes.len() >= 220 {
        sma(&closes[..closes.len() - 20], 200)
    } else {
        None
    };

    let ema_9 = ema_series(&closes, 9).last().copied().map(r2);
    let ema_20 = ema_series(&closes, 20).last().copied().map(r2);
    let ema_21 = ema_series(&closes, 21).last().copied().map(r2);
    let ema_50 = ema_series(&closes, 50).last().copied().map(r2);

    let rsi = rsi_14(&closes).map(r2);
    let ema12 = ema_series(&closes, 12);
    let ema26 = ema_series(&closes, 26);
    let (macd_line, macd_signal, macd_hist) = if ema12.len() >= 26 && ema26.len() == ema12.len() {
        let macd_vec: Vec<f64> = ema12.iter().zip(ema26.iter()).map(|(a, b)| a - b).collect();
        let sig_vec = ema_series(&macd_vec, 9);
        let m = *macd_vec.last().unwrap();
        let s = *sig_vec.last().unwrap();
        (Some(r2(m)), Some(r2(s)), Some(r2(m - s)))
    } else {
        (None, None, None)
    };

    let atr = atr_14(bars).map(r2);
    let atr_pct = atr.filter(|_| price > 0.0).map(|a| r2((a / price) * 100.0));
    let adx = adx_14(bars).map(r2);

    // Bollinger Bands (20, 2)
    let (bb_u, bb_m, bb_l) = if closes.len() >= 20 {
        let sl = &closes[closes.len() - 20..];
        let mean = sl.iter().sum::<f64>() / 20.0;
        let var = sl.iter().map(|x| (x - mean).powi(2)).sum::<f64>() / 20.0;
        let sd = var.sqrt();
        (Some(r2(mean + 2.0 * sd)), Some(r2(mean)), Some(r2(mean - 2.0 * sd)))
    } else {
        (None, None, None)
    };

    // OBV trend (compare latest OBV to 20 bars ago)
    let mut obv_vals = Vec::with_capacity(bars.len());
    let mut obv = 0.0_f64;
    for i in 0..bars.len() {
        if i > 0 {
            if bars[i].close > bars[i - 1].close {
                obv += bars[i].volume as f64;
            } else if bars[i].close < bars[i - 1].close {
                obv -= bars[i].volume as f64;
            }
        }
        obv_vals.push(obv);
    }
    let obv_trend = if obv_vals.len() >= 21 {
        let diff = obv_vals[obv_vals.len() - 1] - obv_vals[obv_vals.len() - 21];
        if diff > 0.0 {
            "Accumulation (Rising OBV)"
        } else if diff < 0.0 {
            "Distribution (Falling OBV)"
        } else {
            "Neutral OBV"
        }
    } else {
        "Insufficient History"
    }
    .to_string();

    let rel_vol = if bars.len() >= 21 {
        let avg20: f64 = bars[bars.len() - 21..bars.len() - 1]
            .iter()
            .map(|b| b.volume as f64)
            .sum::<f64>()
            / 20.0;
        if avg20 > 0.0 {
            Some(r2(bars.last().unwrap().volume as f64 / avg20))
        } else {
            None
        }
    } else {
        None
    };

    // 52W High / Low and Anchored VWAP from 52W low
    let mut high_52w = 0.0_f64;
    let mut low_52w = f64::MAX;
    let mut low_idx = 0usize;
    let start_52 = bars.len().saturating_sub(252);
    for (idx, b) in bars.iter().enumerate().skip(start_52) {
        if b.high > high_52w {
            high_52w = b.high;
        }
        if b.low < low_52w {
            low_52w = b.low;
            low_idx = idx;
        }
    }
    if low_52w == f64::MAX {
        low_52w = price;
    }
    let pct_from_high = if high_52w > 0.0 {
        r2(((price - high_52w) / high_52w) * 100.0)
    } else {
        0.0
    };
    let pct_above_low = if low_52w > 0.0 {
        r2(((price - low_52w) / low_52w) * 100.0)
    } else {
        0.0
    };

    let anchored_vwap = if low_idx < bars.len() {
        let mut pv = 0.0;
        let mut vol = 0.0;
        for b in &bars[low_idx..] {
            let typ = (b.high + b.low + b.close) / 3.0;
            pv += typ * b.volume as f64;
            vol += b.volume as f64;
        }
        if vol > 0.0 { Some(r2(pv / vol)) } else { None }
    } else {
        None
    };

    // Relative Strength proxy vs benchmark over 6M (126 trading days)
    let ret_6m = if closes.len() >= 127 && closes[closes.len() - 127] > 0.0 {
        (price / closes[closes.len() - 127]) - 1.0
    } else {
        0.0
    };
    let rel_excess = ret_6m - benchmark_return_6m;
    let rs_rating = r2((50.0 + rel_excess * 140.0).clamp(5.0, 99.0));

    // Non-repainting confirmed swing highs/lows (requires 5 bars after pivot to confirm)
    let mut swing_lows = Vec::new();
    let mut swing_highs = Vec::new();
    if bars.len() >= 15 {
        for i in 5..(bars.len() - 5) {
            let l = bars[i].low;
            let h = bars[i].high;
            if bars[i - 5..i].iter().all(|b| b.low >= l)
                && bars[i + 1..=i + 5].iter().all(|b| b.low >= l)
            {
                swing_lows.push(r2(l));
            }
            if bars[i - 5..i].iter().all(|b| b.high <= h)
                && bars[i + 1..=i + 5].iter().all(|b| b.high <= h)
            {
                swing_highs.push(r2(h));
            }
        }
    }
    let mut support_zones: Vec<f64> = swing_lows.into_iter().filter(|&s| s < price).collect();
    support_zones.sort_by(|a, b| b.partial_cmp(a).unwrap());
    support_zones.truncate(3);
    if support_zones.is_empty() {
        support_zones.push(r2(low_52w));
    }

    let mut resistance_zones: Vec<f64> = swing_highs.into_iter().filter(|&r| r > price).collect();
    resistance_zones.sort_by(|a, b| a.partial_cmp(b).unwrap());
    resistance_zones.truncate(3);
    if resistance_zones.is_empty() {
        resistance_zones.push(r2(high_52w));
    }

    // Minervini Trend Template (8 objective checks)
    let mut m_pass = 0usize;
    if sma_150.map(|s| price > s).unwrap_or(false) && sma_200.map(|s| price > s).unwrap_or(false) {
        m_pass += 1;
    }
    if let (Some(s150), Some(s200)) = (sma_150, sma_200) {
        if s150 > s200 {
            m_pass += 1;
        }
    }
    if let (Some(s200), Some(s200p)) = (sma_200, sma_200_prev20) {
        if s200 > s200p {
            m_pass += 1;
        }
    }
    if let (Some(s50), Some(s150), Some(s200)) = (sma_50, sma_150, sma_200) {
        if s50 > s150 && s50 > s200 {
            m_pass += 1;
        }
    }
    if sma_50.map(|s| price > s).unwrap_or(false) {
        m_pass += 1;
    }
    if pct_above_low >= 30.0 {
        m_pass += 1;
    }
    if pct_from_high >= -25.0 {
        m_pass += 1;
    }
    if rs_rating >= 70.0 {
        m_pass += 1;
    }

    // VCP contraction check (experimental)
    let range_pct = |slice: &[OhlcvBar]| -> f64 {
        let hi = slice.iter().map(|b| b.high).fold(0.0_f64, f64::max);
        let lo = slice.iter().map(|b| b.low).fold(f64::MAX, f64::min);
        if lo > 0.0 && lo < f64::MAX { (hi - lo) / lo * 100.0 } else { 100.0 }
    };
    let mut vcp_pass = 0usize;
    if bars.len() >= 40 {
        if sma_50.map(|s| price > s).unwrap_or(false) {
            vcp_pass += 1;
        }
        let r20 = range_pct(&bars[bars.len() - 20..]);
        let r10 = range_pct(&bars[bars.len() - 10..]);
        let r5 = range_pct(&bars[bars.len() - 5..]);
        if r5 < r10 && r10 < r20 {
            vcp_pass += 1;
        }
        let v10 = bars[bars.len() - 10..].iter().map(|b| b.volume as f64).sum::<f64>() / 10.0;
        let v40 = bars[bars.len() - 40..].iter().map(|b| b.volume as f64).sum::<f64>() / 40.0;
        if v10 < v40 {
            vcp_pass += 1;
        }
    }

    // Moving average pullback
    let mut pb_pass = 0usize;
    if let (Some(s50), Some(s200)) = (sma_50, sma_200) {
        if s50 > s200 {
            pb_pass += 1;
        }
    }
    if ema_21
        .map(|e| ((price - e) / e).abs() <= 0.028)
        .unwrap_or(false)
        || sma_50
            .map(|s| ((price - s) / s).abs() <= 0.028)
            .unwrap_or(false)
    {
        pb_pass += 1;
    }
    if rsi.map(|r| (40.0..=58.0).contains(&r)).unwrap_or(false) {
        pb_pass += 1;
    }

    let trend = if m_pass >= 7 {
        "Stage 2 Uptrend"
    } else if sma_50.zip(sma_200).map(|(a, b)| price > a && a > b).unwrap_or(false) {
        "Constructive Uptrend"
    } else if sma_200.map(|s| price < s).unwrap_or(false) && sma_50.zip(sma_200).map(|(a, b)| a < b).unwrap_or(false) {
        "Downtrend"
    } else {
        "Consolidation / Base"
    }
    .to_string();

    let market_regime = if adx.map(|a| a >= 25.0).unwrap_or(false) {
        "Trending Regime (ADX >= 25)"
    } else {
        "Range-Bound / Transition (ADX < 25)"
    }
    .to_string();

    // Only emit research entry range when a constructive setup is genuinely met (never manufacture signal!)
    let setup_complete = m_pass >= 7 || pb_pass == 3;
    let (entry_range, inv_level, rr) = if setup_complete {
        let low_entry = ema_21.unwrap_or(price * 0.985).min(price);
        let hi_entry = r2(price * 1.015);
        let inv = support_zones
            .first()
            .copied()
            .unwrap_or_else(|| r2(price - atr.unwrap_or(price * 0.02) * 2.0))
            .min(low_entry * 0.95);
        let target = resistance_zones
            .first()
            .copied()
            .unwrap_or(high_52w)
            .max(hi_entry * 1.12);
        let risk = (price - inv).max(0.01);
        let reward = (target - price).max(0.0);
        (
            Some((r2(low_entry), hi_entry)),
            Some(r2(inv)),
            Some(r2(reward / risk)),
        )
    } else {
        (None, support_zones.first().copied(), None)
    };

    // Volume profile (10 price buckets across last 120 bars)
    let vp_bars = &bars[bars.len().saturating_sub(120)..];
    let vp_lo = vp_bars.iter().map(|b| b.low).fold(f64::MAX, f64::min);
    let vp_hi = vp_bars.iter().map(|b| b.high).fold(0.0_f64, f64::max);
    let mut volume_profile = Vec::new();
    if vp_hi > vp_lo && vp_lo < f64::MAX {
        let step = (vp_hi - vp_lo) / 10.0;
        let mut buckets = vec![0u64; 10];
        for b in vp_bars {
            let idx = (((b.close - vp_lo) / step).floor() as usize).min(9);
            buckets[idx] += b.volume;
        }
        for (i, vol) in buckets.into_iter().enumerate() {
            volume_profile.push(VolumeBucket {
                price_level: r2(vp_lo + (i as f64 + 0.5) * step),
                volume: vol,
            });
        }
    }

    let strategies = vec![
        StrategySignal {
            id: "minervini_trend_template".into(),
            name: "Minervini Trend Template".into(),
            status: if m_pass == 8 { "ACTIVE" } else if m_pass >= 6 { "INCOMPLETE" } else { "NOT_MET" }.into(),
            experimental: false,
            criteria_passed: m_pass,
            criteria_total: 8,
            summary: format!("{}/8 Stage 2 trend criteria met.", m_pass),
        },
        StrategySignal {
            id: "ma_pullback".into(),
            name: "Moving Average Pullback".into(),
            status: if pb_pass == 3 { "ACTIVE" } else if pb_pass == 2 { "INCOMPLETE" } else { "NOT_MET" }.into(),
            experimental: false,
            criteria_passed: pb_pass,
            criteria_total: 3,
            summary: format!("{}/3 pullback conditions satisfied.", pb_pass),
        },
        StrategySignal {
            id: "vcp".into(),
            name: "Volatility Contraction Pattern (VCP)".into(),
            status: if vcp_pass == 3 { "ACTIVE" } else if vcp_pass == 2 { "INCOMPLETE" } else { "NOT_MET" }.into(),
            experimental: true,
            criteria_passed: vcp_pass,
            criteria_total: 3,
            summary: format!("{}/3 experimental contraction rules matched.", vcp_pass),
        },
        StrategySignal {
            id: "relative_strength_leadership".into(),
            name: "Relative Strength Leadership".into(),
            status: if rs_rating >= 80.0 { "ACTIVE" } else { "NOT_MET" }.into(),
            experimental: false,
            criteria_passed: if rs_rating >= 80.0 { 1 } else { 0 },
            criteria_total: 1,
            summary: format!("RS Rating {:.0}/99 vs benchmark.", rs_rating),
        },
    ];

    TechnicalAnalysis {
        trend,
        market_regime,
        moving_averages: MovingAverages {
            sma_20,
            sma_50,
            sma_100,
            sma_150,
            sma_200,
            ema_9,
            ema_20,
            ema_21,
            ema_50,
        },
        rsi_14: rsi,
        macd_line,
        macd_signal,
        macd_histogram: macd_hist,
        atr_14: atr,
        atr_pct,
        adx_14: adx,
        bollinger_upper: bb_u,
        bollinger_middle: bb_m,
        bollinger_lower: bb_l,
        obv_trend,
        relative_volume_20d: rel_vol,
        relative_strength_rating: rs_rating,
        anchored_vwap_52w_low: anchored_vwap,
        high_52w: r2(high_52w),
        low_52w: r2(low_52w),
        pct_from_52w_high: pct_from_high,
        pct_above_52w_low: pct_above_low,
        support_zones,
        resistance_zones,
        setup_complete,
        research_entry_range: entry_range,
        invalidation_level: inv_level,
        risk_reward_ratio: rr,
        strategies,
        volume_profile,
        non_repainting_note: "All moving averages, oscillators, and confirmed 5-bar swing pivots are strictly causal and non-repainting.".to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn uptrend_indicators_are_causal_and_valid() {
        let bars: Vec<OhlcvBar> = (0..260)
            .map(|i| {
                let c = 100.0 + i as f64 * 0.45 + ((i as f64) * 0.2).sin() * 1.2;
                OhlcvBar {
                    date: format!("2026-01-{:02}", (i % 28) + 1),
                    open: c - 0.5,
                    high: c + 1.2,
                    low: c - 1.1,
                    close: c,
                    volume: 1_500_000 + (i as u64 % 5) * 100_000,
                }
            })
            .collect();
        let ta = analyze_technicals(&bars, 0.08);
        assert!(ta.moving_averages.sma_50.unwrap() > ta.moving_averages.sma_200.unwrap());
        assert!(ta.rsi_14.unwrap() > 50.0);
        assert!(ta.atr_14.unwrap() > 0.0);
        assert!(ta.adx_14.unwrap() > 0.0);
    }
}
