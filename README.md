# FinPulse — Business Financials Dashboard (FEDP Assignment 2)

**Project Developers:** Sachin Teggelli, Mrunali Adam, Bhumika Sanga, Sohail Nadaf

A zero-dependency, offline-ready **HTML5 / CSS3 / JavaScript** Corporate Financial Analytics Dashboard built for **FEDP Assignment 2** live demonstrations and faculty test-case evaluation.

## How to Run (Zero Build Step)

1. **Direct Open (Works Offline):** Double-click `index.html` in Chrome, Edge, or Firefox. All scripts and SVG charts run locally with zero external CDN dependencies.
2. **Local HTTP Server (Optional):**
   ```powershell
   python -m http.server 8000
   ```
   Then open `http://localhost:8000`.
3. **Online Hosting:** Upload the folder directly to GitHub Pages, Netlify Drop, or Vercel for an instant public URL.

---

## Dashboard Modules

### Tab 1: Estimation of Cost of Capital (WACC)
- **Catalog of 9 Course Instruments:**
  - *Equity:* Dividend Growth Model (DDM with $D_0$/$D_1$ selector & flotation cost), CAPM ($R_m$ or Market Risk Premium), Earnings Yield ($E_1/P_0$), Retained Earnings (no flotation cost, optional personal tax & brokerage).
  - *Preference:* Irredeemable & Redeemable Preference Shares (non-tax-deductible).
  - *Debt:* Irredeemable Debentures/Bonds, Redeemable Debentures/Bonds, and Bank Term Loans (tax-deductible with Interest Tax Shield).
- **Interactive Classification Validation:** Users must classify each selected source accurately as **Equity**, **Preference**, or **Debt**. Misclassifications trigger clear educational warnings and block invalid WACC aggregation until fixed.
- **Weighting Basis:** Toggle seamlessly between **Book Value Weights** and **Market Value Weights**.
- **Cross-Tab Sync:** One-click **"Use WACC in Tab 2"** transfers the computed WACC directly into Capital Budgeting as the hurdle/discount rate.

### Tab 2: Capital Budgeting Appraisal
- Supports 1–20 year horizons, uneven or uniform cash flows, optional salvage value, custom Payback/ARR cutoffs, and Auto-derived (CF − Straight-Line Depreciation) or Manual PAT inputs.
- **All 6 Core Measures (+ MIRR):**
  1. **Payback Period (PBP)** — Exact decimal years plus years & months.
  2. **Accounting Rate of Return (ARR)** — Displays both Average Investment basis and Initial Investment basis.
  3. **Discounted Payback Period (DPBP)** — Time-value-adjusted recovery.
  4. **Net Present Value (NPV)** — Discounted at WACC / hurdle rate.
  5. **Internal Rate of Return (IRR)** — Robust bracketed Newton-Raphson + Bisection solver (handles negative IRRs and alerts on non-conventional multiple sign changes, plus MIRR).
  6. **Profitability Index (PI)** — PV of inflows divided by Initial Investment.
- **Feasibility Recommendation Engine:** Clear **Accept / Conditional Accept / Reject** verdict anchored in NPV wealth-maximization theory, accompanied by an **NPV Profile Chart** (with IRR crossover) and **Cumulative Cash Flow Recovery Curve**.

### Tab 3: Working Capital Estimation
- Inputs for Annual Production Cost (COGS), Credit Sales, optional separate Raw Material Consumed & Credit Purchases, Short-Term Assets (Raw Material, WIP, Finished Goods, Trade Debtors, Cash), Short-Term Liabilities (Unpaid Suppliers/Creditors, Other Short-Term Liabilities), and Safety Margin (%).
- Toggle between **365-day** and **360-day** conventions.
- **Calculated Metrics:** Raw Material Holding Period, WIP Conversion Period, Finished Goods Holding Period, Total Inventory Holding Period (DIO), Debtors Collection Period (DSO), Creditors Payment Period (DPO), Gross Operating Cycle, Net Operating Cycle / Cash Conversion Cycle (CCC), Cycles/Year, Net Working Capital, Operating-Cycle Estimated WC Requirement, Current Ratio, Quick Ratio, and Turnover Ratios.
- **Optimization Suite:** Dynamic data-driven recommendations with quantified cash release estimates + an interactive **What-If Cash Release Simulator**.

### Overview Tab: Executive Summary, ESG & Viva Guide
- Cross-tab live KPI synthesis, Sustainability & Responsible Business Practices (Green Financing, Green CapEx, Circular & MSME-compliant Working Capital), and collapsible Viva Q&A cards.

---

## Project Structure

- `index.html` — Semantic 4-tab dashboard interface
- `css/styles.css` — Executive light/dark theme + print stylesheet
- `js/finance-engine.js` — Pure financial formulas & validation engine
- `js/presets.js` — Standard FEDP verifier case, Indian SME case, Stress/Reject case, Live-Test sandbox, ESG & Viva Q&A
- `js/charts.js` — Offline-ready responsive SVG charts
- `js/app.js` — Interactive UI state management & live recalculation
