import React from 'react';
import { BookOpen } from 'lucide-react';

export const MethodologyPage: React.FC = () => (
  <div className="space-y-6 max-w-4xl">
    <div>
      <h1 className="text-[20px] font-semibold tracking-[-0.02em] flex items-center gap-2">
        <BookOpen className="h-5 w-5 text-[var(--accent)]" /> Calculation & Screening Methodology
      </h1>
      <p className="text-[12.5px] text-[var(--ink-secondary)]">
        Every calculation in MMARZKET is executed deterministically inside the Rust workspace (<code className="text-[11.5px]">crates/*</code>). All initial weights are transparent research hypotheses, not claims of statistically optimized parameters.
      </p>
    </div>

    <section className="panel p-5 space-y-3 text-[13px]">
      <h2 className="text-[15px] font-semibold">1. Composite Fundamental Scoring Profiles</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-[12px]">
        <div className="panel-subtle p-3.5 space-y-1">
          <div className="font-sans font-semibold text-[var(--accent)]">Long-Term Investing (1–5 Years)</div>
          <div>Score = clamp(0.25Q + 0.15G + 0.15H + 0.15C + 0.10E + 0.20V - P, 0, 100)</div>
        </div>
        <div className="panel-subtle p-3.5 space-y-1">
          <div className="font-sans font-semibold text-[var(--accent)]">Swing Research (2–12 Weeks)</div>
          <div>Score = clamp(0.15Q + 0.20G + 0.10H + 0.10C + 0.35E + 0.10V - P, 0, 100)</div>
        </div>
      </div>
      <p className="text-[12px] text-[var(--ink-secondary)]">
        Q = Business Quality, G = Growth, H = Financial Health, C = Cash Flow Quality, E = Earnings Momentum, V = Valuation, P = Deduplicated Risk Penalty (ordinary cap 40 pts). Technical analysis remains strictly independent from the fundamental score.
      </p>
      <div className="overflow-x-auto pt-1">
        <table className="w-full text-[12px] font-mono">
          <thead>
            <tr className="border-b border-[var(--border)] text-left text-[11px] text-[var(--ink-secondary)]">
              <th className="py-1.5">Deterministic Fixture</th>
              <th className="py-1.5 text-right">Q/G/H/C/E/V</th>
              <th className="py-1.5 text-right">Penalty</th>
              <th className="py-1.5 text-right">Long-Term</th>
              <th className="py-1.5 text-right">Swing</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            <tr><td className="py-1.5">ALPHA</td><td className="py-1.5 text-right">95/85/90/90/75/85</td><td className="py-1.5 text-right">0</td><td className="py-1.5 text-right font-semibold">88.00</td><td className="py-1.5 text-right font-semibold">84.00</td></tr>
            <tr><td className="py-1.5">NOVA</td><td className="py-1.5 text-right">80/95/75/70/100/60</td><td className="py-1.5 text-right">0</td><td className="py-1.5 text-right font-semibold">78.00</td><td className="py-1.5 text-right font-semibold">86.50</td></tr>
            <tr><td className="py-1.5">ORBIT</td><td className="py-1.5 text-right">90/65/95/95/40/95</td><td className="py-1.5 text-right">0</td><td className="py-1.5 text-right font-semibold">83.75</td><td className="py-1.5 text-right font-semibold">69.00</td></tr>
            <tr><td className="py-1.5">ZEN</td><td className="py-1.5 text-right">40/95/30/20/90/80</td><td className="py-1.5 text-right">15</td><td className="py-1.5 text-right font-semibold">41.75</td><td className="py-1.5 text-right font-semibold">54.50</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section className="panel p-5 space-y-3 text-[13px]">
      <h2 className="text-[15px] font-semibold">2. FCFF Discounted Cash Flow & Margin of Safety</h2>
      <div className="panel-subtle p-3.5 font-mono text-[12px] space-y-1">
        <div>FCFF = EBIT × (1 - Tax Rate) + D&amp;A - CapEx - ΔNWC</div>
        <div>Terminal Value = FCFF_(N+1) / (WACC - Terminal Growth), requiring WACC &gt; Terminal Growth</div>
        <div>Equity Value = EV + Excess Cash + Non-Operating Assets - Total Debt - Senior Claims</div>
        <div>Margin of Safety = (Fair Value - Price) / Fair Value   ≠   Potential Upside = (Fair Value - Price) / Price</div>
      </div>
      <p className="text-[12px] text-[var(--ink-secondary)]">
        Verified unit-test fixture ($5 initial FCFF/share, 5Y forecast, zero net debt): Bear (3% g, 11% WACC, 2% tg) = <strong>$59.07</strong>; Base (8% g, 10% WACC, 2.5% tg) = <strong>$86.01</strong>; Bull (11% g, 9% WACC, 3% tg) = <strong>$120.41</strong>.
      </p>
    </section>

    <section className="panel p-5 space-y-3 text-[13px]">
      <h2 className="text-[15px] font-semibold">3. Shariah Screening Gate & Data Confidence</h2>
      <ul className="list-disc pl-5 space-y-1.5 text-[12.5px] text-[var(--ink-secondary)]">
        <li><strong>S&P Shariah Methodology Profile:</strong> Prohibits conventional banking, gambling, alcohol, pork, tobacco, and adult entertainment; screens Interest-Bearing Debt / 36-Month Average Market Cap &lt; 30%, Cash &amp; Interest-Bearing Securities / 36-Month Average Market Cap &lt; 30%, and Non-Permissible Revenue &lt; 5%.</li>
        <li><strong>AAOIFI Standard 21 Profile:</strong> Evaluated separately using spot market capitalization without mixing thresholds or denominators.</li>
        <li><strong>Missing Data Policy:</strong> Missing inputs are never coerced to zero. Incomplete Shariah evidence yields <code className="text-[11px]">UNKNOWN</code> or <code className="text-[11px]">UNDER_REVIEW</code>; official fundamental scores require &ge; 80% weighted coverage and watchlist eligibility requires Data Confidence &ge; 75.</li>
      </ul>
    </section>
  </div>
);
