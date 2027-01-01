# MMARZKET Methodology Reference

## Fundamental Scoring Equations

- **Long-Term Investing (1–5 years)**: `clamp(0.25Q + 0.15G + 0.15H + 0.15C + 0.10E + 0.20V - P, 0, 100)`
- **Swing Research (2–12 weeks)**: `clamp(0.15Q + 0.20G + 0.10H + 0.10C + 0.35E + 0.10V - P, 0, 100)`

All weights and thresholds are stored in `config/scoring/profiles.v1.json` and documented as initial transparent research hypotheses rather than statistically optimized parameters.

## Shariah Compliance Methodology

- **S&P Shariah Indices Methodology (Current Profile)**:
  - Business activity exclusions: conventional banking/finance, gambling, alcohol, pork, tobacco, adult entertainment.
  - Interest-Bearing Debt / 36-Month Average Market Cap < 30%.
  - Cash & Interest-Bearing Securities / 36-Month Average Market Cap < 30%.
  - Non-Permissible Revenue / Total Revenue < 5% (with dividend purification guidance).
- **AAOIFI Standard No. 21 Profile**: Evaluated separately using spot market capitalization without mixing thresholds or denominators.
- Missing evidence always results in `UNKNOWN` or `UNDER_REVIEW` — never coerced to compliant.
