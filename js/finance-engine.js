/**
 * FinPulse — Corporate Financial Calculation Engine (FEDP Assignment 2)
 * Pure, deterministic financial mathematics with strict input validation
 * and step-by-step formula audit trails for live faculty verification.
 */
(function (global) {
  'use strict';

  const EPS = 1e-9;

  function isFiniteNum(v) {
    return typeof v === 'number' && Number.isFinite(v);
  }

  function toNum(v, fallback = NaN) {
    if (v === '' || v === null || v === undefined) return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function round(v, decimals = 2) {
    if (!isFiniteNum(v)) return NaN;
    const factor = Math.pow(10, decimals);
    return Math.round((v + Number.EPSILON) * factor) / factor;
  }

  /* =========================================================================
   * MODULE 1: COST OF CAPITAL (WACC)
   * ========================================================================= */

  const CAPITAL_SOURCE_CATALOG = {
    equity_ddm: {
      id: 'equity_ddm',
      label: 'Equity Shares (Dividend Growth / DDM)',
      expectedCategory: 'equity',
      categoryLabel: 'Equity',
      explanation: 'Ordinary equity shares represent ownership capital with residual claims and no tax-deductible dividends — classified as Equity.',
      taxDeductible: false,
      defaultParams: {
        marketPrice: 120,
        dividend: 12,
        dividendType: 'D1', // 'D1' (expected) or 'D0' (current/last)
        growthRate: 6,
        flotationValue: 4,
        flotationMode: 'percent' // 'percent' or 'amount'
      }
    },
    equity_capm: {
      id: 'equity_capm',
      label: 'Equity Shares (CAPM Model)',
      expectedCategory: 'equity',
      categoryLabel: 'Equity',
      explanation: 'Equity priced via the Capital Asset Pricing Model measures required return for systematic risk — classified as Equity.',
      taxDeductible: false,
      defaultParams: {
        riskFreeRate: 7,
        beta: 1.25,
        marketReturn: 14,
        capmInputMode: 'rm' // 'rm' (Market Return Rm) or 'mrp' (Market Risk Premium Rm-Rf)
      }
    },
    equity_ep: {
      id: 'equity_ep',
      label: 'Equity Shares (Earnings Yield / E-P)',
      expectedCategory: 'equity',
      categoryLabel: 'Equity',
      explanation: 'Ordinary shares valued via expected EPS to market price represent ownership funds — classified as Equity.',
      taxDeductible: false,
      defaultParams: {
        eps: 18,
        marketPrice: 120,
        flotationValue: 0,
        flotationMode: 'percent'
      }
    },
    retained_earnings: {
      id: 'retained_earnings',
      label: 'Retained Earnings (Internal Equity)',
      expectedCategory: 'equity',
      categoryLabel: 'Equity',
      explanation: 'Retained earnings belong to equity shareholders (opportunity cost without flotation charges) — classified as Equity.',
      taxDeductible: false,
      defaultParams: {
        marketPrice: 120,
        dividend: 12,
        dividendType: 'D1',
        growthRate: 6,
        personalTaxRate: 0,
        brokerageRate: 0
      }
    },
    pref_irredeemable: {
      id: 'pref_irredeemable',
      label: 'Irredeemable Preference Shares',
      expectedCategory: 'preference',
      categoryLabel: 'Preference',
      explanation: 'Preference shares carry fixed priority dividends that are NOT tax-deductible — classified as Preference.',
      taxDeductible: false,
      defaultParams: {
        faceValue: 100,
        dividendRate: 10,
        issuePrice: 100,
        flotationValue: 2,
        flotationMode: 'percent'
      }
    },
    pref_redeemable: {
      id: 'pref_redeemable',
      label: 'Redeemable Preference Shares',
      expectedCategory: 'preference',
      categoryLabel: 'Preference',
      explanation: 'Redeemable preference shares pay fixed non-tax-deductible dividends and are redeemed at maturity — classified as Preference.',
      taxDeductible: false,
      defaultParams: {
        faceValue: 100,
        dividendRate: 10.5,
        issuePrice: 98,
        redemptionValue: 105,
        maturityYears: 8,
        flotationValue: 2,
        flotationMode: 'percent'
      }
    },
    debt_irredeemable: {
      id: 'debt_irredeemable',
      label: 'Irredeemable Debentures / Bonds',
      expectedCategory: 'debt',
      categoryLabel: 'Debt',
      explanation: 'Debentures/bonds are borrowed funds with tax-deductible coupon interest — classified as Debt.',
      taxDeductible: true,
      defaultParams: {
        faceValue: 1000,
        couponRate: 9.5,
        issuePrice: 980,
        flotationValue: 1.5,
        flotationMode: 'percent'
      }
    },
    debt_redeemable: {
      id: 'debt_redeemable',
      label: 'Redeemable Debentures / Bonds',
      expectedCategory: 'debt',
      categoryLabel: 'Debt',
      explanation: 'Redeemable debentures/bonds represent contractual borrowed capital with tax-deductible interest — classified as Debt.',
      taxDeductible: true,
      defaultParams: {
        faceValue: 1000,
        couponRate: 9,
        issuePrice: 970,
        redemptionValue: 1000,
        maturityYears: 10,
        flotationValue: 2,
        flotationMode: 'percent'
      }
    },
    debt_term_loan: {
      id: 'debt_term_loan',
      label: 'Bank Term Loan / Institutional Debt',
      expectedCategory: 'debt',
      categoryLabel: 'Debt',
      explanation: 'Bank term loans carry contractual tax-deductible interest obligations — classified as Debt.',
      taxDeductible: true,
      defaultParams: {
        interestRate: 10.5,
        processingFeePct: 0
      }
    }
  };

  /**
   * Solves Yield-to-Maturity (exact IRR) for a fixed-income/preference instrument:
   * NP = sum_{t=1}^n (payment / (1+r)^t) + RV / (1+r)^n
   */
  function solveBondYTM(netProceeds, annualPayment, redemptionValue, years) {
    if (!(netProceeds > 0 && redemptionValue > 0 && years > 0 && Number.isInteger(years) && annualPayment >= 0)) {
      return NaN;
    }
    const n = years;
    const cashFlows = [-netProceeds];
    for (let t = 1; t <= n; t++) {
      cashFlows.push(annualPayment + (t === n ? redemptionValue : 0));
    }
    const irrRes = solveIRR(cashFlows);
    return irrRes.irr;
  }

  /**
   * Computes component cost, validation errors/warnings, and formula trace for one capital source.
   */
  function calculateCapitalSource(source, globalTaxRatePct) {
    const spec = CAPITAL_SOURCE_CATALOG[source.type];
    const errors = [];
    const warnings = [];

    if (!spec) {
      return {
        valid: false,
        errors: ['Unknown source of capital type.'],
        warnings: [],
        preTaxCost: NaN,
        afterTaxCost: NaN,
        exactYTM: NaN,
        classificationValid: false,
        formulaText: '',
        substitutionText: ''
      };
    }

    // 1. Classification check
    const userCat = source.userCategory || '';
    let classificationValid = true;
    if (!userCat) {
      classificationValid = false;
      errors.push(`Please classify "${spec.label}" as Equity, Preference, or Debt.`);
    } else if (userCat !== spec.expectedCategory) {
      classificationValid = false;
      errors.push(
        `Misclassification: "${spec.label}" cannot be classified as ${capitalize(userCat)}. ${spec.explanation}`
      );
    }

    // 2. Weight value check
    const bookValue = toNum(source.bookValue, NaN);
    const marketValue = source.marketValue === '' || source.marketValue === null || source.marketValue === undefined
      ? bookValue
      : toNum(source.marketValue, NaN);

    if (!isFiniteNum(bookValue) || bookValue <= 0) {
      errors.push('Book Value / Funds Raised must be greater than 0.');
    }
    if (!isFiniteNum(marketValue) || marketValue <= 0) {
      errors.push('Market Value must be greater than 0 (or leave blank to match Book Value).');
    }

    // 3. Tax rate check
    const taxPct = source.overrideTaxRate !== '' && source.overrideTaxRate !== null && source.overrideTaxRate !== undefined
      ? toNum(source.overrideTaxRate, NaN)
      : toNum(globalTaxRatePct, NaN);

    if (!isFiniteNum(taxPct) || taxPct < 0 || taxPct >= 100) {
      errors.push('Corporate Tax Rate must be between 0% and 99.99%.');
    } else if (taxPct > 60) {
      warnings.push(`Unusually high corporate tax rate (${taxPct}%). Verify intended rate.`);
    }
    const T = isFiniteNum(taxPct) ? taxPct / 100 : 0;

    const p = source.params || {};
    let preTaxCost = NaN;
    let afterTaxCost = NaN;
    let exactYTM = NaN;
    let formulaText = '';
    let substitutionText = '';

    // Helper for flotation cost calculation
    function computeFlotation(basePrice, val, mode) {
      const fv = toNum(val, 0);
      if (!isFiniteNum(fv) || fv < 0) {
        errors.push('Flotation cost cannot be negative.');
        return NaN;
      }
      if (mode === 'percent') {
        if (fv >= 100) {
          errors.push('Flotation cost percentage must be less than 100%.');
          return NaN;
        }
        return basePrice * (fv / 100);
      }
      if (fv >= basePrice) {
        errors.push('Flotation cost must be strictly less than the Share / Issue Price.');
        return NaN;
      }
      return fv;
    }

    if (source.type === 'equity_ddm') {
      const P0 = toNum(p.marketPrice, NaN);
      const D = toNum(p.dividend, NaN);
      const gPct = toNum(p.growthRate, 0);
      const divType = p.dividendType === 'D0' ? 'D0' : 'D1';

      if (!isFiniteNum(P0) || P0 <= 0) errors.push('Market Price (P₀) must be greater than 0.');
      if (!isFiniteNum(D) || D < 0) errors.push('Dividend must be 0 or greater.');
      if (!isFiniteNum(gPct) || gPct < -50 || gPct > 100) {
        errors.push('Dividend Growth Rate (g) must be between -50% and 100%.');
      }
      const floatAmt = isFiniteNum(P0) && P0 > 0 ? computeFlotation(P0, p.flotationValue, p.flotationMode || 'percent') : NaN;
      const NP = P0 - floatAmt;
      if (isFiniteNum(NP) && NP <= 0) errors.push('Net Proceeds (P₀ − F) must be greater than 0.');

      if (errors.length === 0) {
        const g = gPct / 100;
        const D1 = divType === 'D0' ? D * (1 + g) : D;
        const ke = (D1 / NP) + g;
        preTaxCost = ke * 100;
        afterTaxCost = preTaxCost;
        if (afterTaxCost <= 0) {
          warnings.push('Calculated Cost of Equity is non-positive; verify dividend and growth assumptions.');
        }
        formulaText = divType === 'D0'
          ? 'Kₑ = [D₀(1 + g) / (P₀ − F)] + g'
          : 'Kₑ = [D₁ / (P₀ − F)] + g';
        substitutionText = divType === 'D0'
          ? `D₁ = ${round(D, 2)} × (1 + ${round(gPct, 2)}%) = ${round(D1, 4)}; NP = ${round(P0, 2)} − ${round(floatAmt, 2)} = ${round(NP, 2)}; Kₑ = (${round(D1, 4)} / ${round(NP, 2)}) + ${round(gPct, 2)}% = ${round(afterTaxCost, 2)}%`
          : `NP = ${round(P0, 2)} − ${round(floatAmt, 2)} = ${round(NP, 2)}; Kₑ = (${round(D1, 2)} / ${round(NP, 2)}) + ${round(gPct, 2)}% = ${round(afterTaxCost, 2)}%`;
      }
    } else if (source.type === 'equity_capm') {
      const rf = toNum(p.riskFreeRate, NaN);
      const beta = toNum(p.beta, NaN);
      const rmOrMrp = toNum(p.marketReturn, NaN);
      const mode = p.capmInputMode === 'mrp' ? 'mrp' : 'rm';

      if (!isFiniteNum(rf) || rf < 0 || rf > 50) errors.push('Risk-Free Rate (Rf) must be between 0% and 50%.');
      if (!isFiniteNum(beta) || beta < -5 || beta > 10) errors.push('Beta (β) must be between -5 and 10.');
      if (!isFiniteNum(rmOrMrp) || rmOrMrp < -50 || rmOrMrp > 100) {
        errors.push(mode === 'mrp' ? 'Market Risk Premium must be between -50% and 100%.' : 'Expected Market Return (Rm) must be between -50% and 100%.');
      }

      if (errors.length === 0) {
        const mrp = mode === 'mrp' ? rmOrMrp : (rmOrMrp - rf);
        if (mrp < 0) {
          warnings.push('Market Risk Premium (Rm − Rf) is negative; check if expected market return exceeds risk-free rate.');
        }
        preTaxCost = rf + beta * mrp;
        afterTaxCost = preTaxCost;
        formulaText = mode === 'mrp' ? 'Kₑ = R_f + β × MRP' : 'Kₑ = R_f + β × (R_m − R_f)';
        substitutionText = mode === 'mrp'
          ? `Kₑ = ${round(rf, 2)}% + ${round(beta, 2)} × ${round(mrp, 2)}% = ${round(afterTaxCost, 2)}%`
          : `Kₑ = ${round(rf, 2)}% + ${round(beta, 2)} × (${round(rmOrMrp, 2)}% − ${round(rf, 2)}%) = ${round(afterTaxCost, 2)}%`;
      }
    } else if (source.type === 'equity_ep') {
      const eps = toNum(p.eps, NaN);
      const P0 = toNum(p.marketPrice, NaN);
      if (!isFiniteNum(eps) || eps <= 0) errors.push('Expected EPS (E₁) must be greater than 0.');
      if (!isFiniteNum(P0) || P0 <= 0) errors.push('Market Price (P₀) must be greater than 0.');
      const floatAmt = isFiniteNum(P0) && P0 > 0 ? computeFlotation(P0, p.flotationValue, p.flotationMode || 'percent') : NaN;
      const NP = P0 - floatAmt;
      if (isFiniteNum(NP) && NP <= 0) errors.push('Net Proceeds (P₀ − F) must be greater than 0.');

      if (errors.length === 0) {
        preTaxCost = (eps / NP) * 100;
        afterTaxCost = preTaxCost;
        formulaText = floatAmt > 0 ? 'Kₑ = E₁ / (P₀ − F)' : 'Kₑ = E₁ / P₀';
        substitutionText = `Kₑ = ${round(eps, 2)} / ${round(NP, 2)} = ${round(afterTaxCost, 2)}%`;
      }
    } else if (source.type === 'retained_earnings') {
      const P0 = toNum(p.marketPrice, NaN);
      const D = toNum(p.dividend, NaN);
      const gPct = toNum(p.growthRate, 0);
      const divType = p.dividendType === 'D0' ? 'D0' : 'D1';
      const tpPct = toNum(p.personalTaxRate, 0);
      const bPct = toNum(p.brokerageRate, 0);

      if (!isFiniteNum(P0) || P0 <= 0) errors.push('Market Price (P₀) must be greater than 0.');
      if (!isFiniteNum(D) || D < 0) errors.push('Dividend must be 0 or greater.');
      if (!isFiniteNum(gPct) || gPct < -50 || gPct > 100) errors.push('Growth Rate (g) must be between -50% and 100%.');
      if (!isFiniteNum(tpPct) || tpPct < 0 || tpPct >= 100) errors.push('Personal Tax Rate (tₚ) must be between 0% and 99.9%.');
      if (!isFiniteNum(bPct) || bPct < 0 || bPct >= 100) errors.push('Brokerage Rate (b) must be between 0% and 99.9%.');

      if (errors.length === 0) {
        const g = gPct / 100;
        const D1 = divType === 'D0' ? D * (1 + g) : D;
        const keBase = (D1 / P0) + g;
        const kr = keBase * (1 - tpPct / 100) * (1 - bPct / 100);
        preTaxCost = keBase * 100;
        afterTaxCost = kr * 100;
        const hasAdj = tpPct > 0 || bPct > 0;
        formulaText = hasAdj
          ? 'Kᵣ = [(D₁ / P₀) + g] × (1 − tₚ) × (1 − b)'
          : 'Kᵣ = (D₁ / P₀) + g  (No flotation cost)';
        substitutionText = hasAdj
          ? `Kₑ = (${round(D1, 4)} / ${round(P0, 2)}) + ${round(gPct, 2)}% = ${round(preTaxCost, 2)}%; Kᵣ = ${round(preTaxCost, 2)}% × (1 − ${tpPct}%) × (1 − ${bPct}%) = ${round(afterTaxCost, 2)}%`
          : `D₁ = ${round(D1, 4)}; Kᵣ = (${round(D1, 4)} / ${round(P0, 2)}) + ${round(gPct, 2)}% = ${round(afterTaxCost, 2)}%`;
      }
    } else if (source.type === 'pref_irredeemable') {
      const FV = toNum(p.faceValue, NaN);
      const dRate = toNum(p.dividendRate, NaN);
      const IP = p.issuePrice === '' || p.issuePrice === undefined ? FV : toNum(p.issuePrice, NaN);

      if (!isFiniteNum(FV) || FV <= 0) errors.push('Face Value must be greater than 0.');
      if (!isFiniteNum(dRate) || dRate <= 0 || dRate > 100) errors.push('Preference Dividend Rate must be between 0% and 100%.');
      if (!isFiniteNum(IP) || IP <= 0) errors.push('Issue Price must be greater than 0.');
      const floatAmt = isFiniteNum(IP) && IP > 0 ? computeFlotation(IP, p.flotationValue, p.flotationMode || 'percent') : NaN;
      const NP = IP - floatAmt;
      if (isFiniteNum(NP) && NP <= 0) errors.push('Net Proceeds (Issue Price − Flotation Cost) must be greater than 0.');

      if (errors.length === 0) {
        const Dp = FV * (dRate / 100);
        preTaxCost = (Dp / NP) * 100;
        afterTaxCost = preTaxCost; // Preference dividends are NOT tax-deductible
        formulaText = 'Kₚ = Dₚ / NP  (Non-tax-deductible)';
        substitutionText = `Dₚ = ${round(FV, 2)} × ${round(dRate, 2)}% = ${round(Dp, 2)}; NP = ${round(IP, 2)} − ${round(floatAmt, 2)} = ${round(NP, 2)}; Kₚ = ${round(Dp, 2)} / ${round(NP, 2)} = ${round(afterTaxCost, 2)}%`;
      }
    } else if (source.type === 'pref_redeemable') {
      const FV = toNum(p.faceValue, NaN);
      const dRate = toNum(p.dividendRate, NaN);
      const IP = p.issuePrice === '' || p.issuePrice === undefined ? FV : toNum(p.issuePrice, NaN);
      const RV = p.redemptionValue === '' || p.redemptionValue === undefined ? FV : toNum(p.redemptionValue, NaN);
      const n = toNum(p.maturityYears, NaN);

      if (!isFiniteNum(FV) || FV <= 0) errors.push('Face Value must be greater than 0.');
      if (!isFiniteNum(dRate) || dRate <= 0 || dRate > 100) errors.push('Preference Dividend Rate must be between 0% and 100%.');
      if (!isFiniteNum(IP) || IP <= 0) errors.push('Issue Price must be greater than 0.');
      if (!isFiniteNum(RV) || RV <= 0) errors.push('Redemption Value must be greater than 0.');
      if (!isFiniteNum(n) || n <= 0 || n > 100) errors.push('Maturity Period (n) must be between 1 and 100 years.');
      const floatAmt = isFiniteNum(IP) && IP > 0 ? computeFlotation(IP, p.flotationValue, p.flotationMode || 'percent') : NaN;
      const NP = IP - floatAmt;
      if (isFiniteNum(NP) && NP <= 0) errors.push('Net Proceeds must be greater than 0.');

      if (errors.length === 0) {
        const Dp = FV * (dRate / 100);
        const avgVal = (RV + NP) / 2;
        const kp = (Dp + (RV - NP) / n) / avgVal;
        preTaxCost = kp * 100;
        afterTaxCost = preTaxCost;
        const ytm = solveBondYTM(NP, Dp, RV, n);
        exactYTM = isFiniteNum(ytm) ? ytm * 100 : NaN;
        formulaText = 'Kₚ = [Dₚ + (RV − NP) / n] / [(RV + NP) / 2]';
        substitutionText = `Dₚ = ${round(Dp, 2)}; NP = ${round(NP, 2)}; Kₚ = [${round(Dp, 2)} + (${round(RV, 2)} − ${round(NP, 2)}) / ${n}] / [(${round(RV, 2)} + ${round(NP, 2)}) / 2] = ${round(afterTaxCost, 2)}%` +
          (isFiniteNum(exactYTM) ? ` (Exact YTM: ${round(exactYTM, 2)}%)` : '');
      }
    } else if (source.type === 'debt_irredeemable') {
      const FV = toNum(p.faceValue, NaN);
      const cRate = toNum(p.couponRate, NaN);
      const IP = p.issuePrice === '' || p.issuePrice === undefined ? FV : toNum(p.issuePrice, NaN);

      if (!isFiniteNum(FV) || FV <= 0) errors.push('Face Value must be greater than 0.');
      if (!isFiniteNum(cRate) || cRate < 0 || cRate > 100) errors.push('Coupon / Interest Rate must be between 0% and 100%.');
      if (!isFiniteNum(IP) || IP <= 0) errors.push('Issue Price must be greater than 0.');
      const floatAmt = isFiniteNum(IP) && IP > 0 ? computeFlotation(IP, p.flotationValue, p.flotationMode || 'percent') : NaN;
      const NP = IP - floatAmt;
      if (isFiniteNum(NP) && NP <= 0) errors.push('Net Proceeds must be greater than 0.');

      if (errors.length === 0) {
        const I = FV * (cRate / 100);
        preTaxCost = (I / NP) * 100;
        afterTaxCost = ((I * (1 - T)) / NP) * 100;
        formulaText = 'K_d = [I × (1 − T)] / NP';
        substitutionText = `I = ${round(FV, 2)} × ${round(cRate, 2)}% = ${round(I, 2)}; NP = ${round(NP, 2)}; Pre-tax = ${round(preTaxCost, 2)}%; After-tax K_d = [${round(I, 2)} × (1 − ${round(taxPct, 2)}%)] / ${round(NP, 2)} = ${round(afterTaxCost, 2)}%`;
      }
    } else if (source.type === 'debt_redeemable') {
      const FV = toNum(p.faceValue, NaN);
      const cRate = toNum(p.couponRate, NaN);
      const IP = p.issuePrice === '' || p.issuePrice === undefined ? FV : toNum(p.issuePrice, NaN);
      const RV = p.redemptionValue === '' || p.redemptionValue === undefined ? FV : toNum(p.redemptionValue, NaN);
      const n = toNum(p.maturityYears, NaN);

      if (!isFiniteNum(FV) || FV <= 0) errors.push('Face Value must be greater than 0.');
      if (!isFiniteNum(cRate) || cRate < 0 || cRate > 100) errors.push('Coupon Rate must be between 0% and 100%.');
      if (!isFiniteNum(IP) || IP <= 0) errors.push('Issue Price must be greater than 0.');
      if (!isFiniteNum(RV) || RV <= 0) errors.push('Redemption Value must be greater than 0.');
      if (!isFiniteNum(n) || n <= 0 || n > 100) errors.push('Maturity Period (n) must be between 1 and 100 years.');
      const floatAmt = isFiniteNum(IP) && IP > 0 ? computeFlotation(IP, p.flotationValue, p.flotationMode || 'percent') : NaN;
      const NP = IP - floatAmt;
      if (isFiniteNum(NP) && NP <= 0) errors.push('Net Proceeds must be greater than 0.');

      if (errors.length === 0) {
        const I = FV * (cRate / 100);
        const avgVal = (RV + NP) / 2;
        preTaxCost = ((I + (RV - NP) / n) / avgVal) * 100;
        afterTaxCost = ((I * (1 - T) + (RV - NP) / n) / avgVal) * 100;
        const ytmAfterTax = solveBondYTM(NP, I * (1 - T), RV, n);
        exactYTM = isFiniteNum(ytmAfterTax) ? ytmAfterTax * 100 : NaN;
        formulaText = 'K_d = [I(1 − T) + (RV − NP) / n] / [(RV + NP) / 2]';
        substitutionText = `I = ${round(I, 2)}; I(1−T) = ${round(I * (1 - T), 2)}; NP = ${round(NP, 2)}; K_d = [${round(I * (1 - T), 2)} + (${round(RV, 2)} − ${round(NP, 2)}) / ${n}] / [(${round(RV, 2)} + ${round(NP, 2)}) / 2] = ${round(afterTaxCost, 2)}%` +
          (isFiniteNum(exactYTM) ? ` (Exact YTM: ${round(exactYTM, 2)}%)` : '');
      }
    } else if (source.type === 'debt_term_loan') {
      const rPct = toNum(p.interestRate, NaN);
      const feePct = toNum(p.processingFeePct, 0);
      if (!isFiniteNum(rPct) || rPct < 0 || rPct > 100) errors.push('Interest Rate must be between 0% and 100%.');
      if (!isFiniteNum(feePct) || feePct < 0 || feePct >= 50) errors.push('Processing Fee must be between 0% and 49.9%.');

      if (errors.length === 0) {
        const denom = 1 - feePct / 100;
        preTaxCost = rPct / denom;
        afterTaxCost = (rPct * (1 - T)) / denom;
        formulaText = feePct > 0
          ? 'K_d = [r × (1 − T)] / (1 − f)'
          : 'K_d = r × (1 − T)';
        substitutionText = feePct > 0
          ? `K_d = [${round(rPct, 2)}% × (1 − ${round(taxPct, 2)}%)] / (1 − ${round(feePct, 2)}%) = ${round(afterTaxCost, 2)}%`
          : `K_d = ${round(rPct, 2)}% × (1 − ${round(taxPct, 2)}%) = ${round(afterTaxCost, 2)}%`;
      }
    }

    return {
      id: source.id,
      name: source.name || spec.label,
      type: source.type,
      spec,
      userCategory: userCat,
      expectedCategory: spec.expectedCategory,
      classificationValid,
      bookValue,
      marketValue,
      taxRateUsed: taxPct,
      valid: errors.length === 0,
      errors,
      warnings,
      preTaxCost,
      afterTaxCost,
      exactYTM,
      formulaText,
      substitutionText
    };
  }

  /**
   * Aggregates all sources into WACC, category breakdowns, and capital structure ratios.
   */
  function calculateWACC(sources, globalTaxRatePct, weightBasis = 'book') {
    const evaluated = (sources || []).map((s) => calculateCapitalSource(s, globalTaxRatePct));
    const globalErrors = [];
    const globalWarnings = [];

    if (evaluated.length === 0) {
      globalErrors.push('Add at least one source of capital to compute WACC.');
    }

    const taxPct = toNum(globalTaxRatePct, NaN);
    if (!isFiniteNum(taxPct) || taxPct < 0 || taxPct >= 100) {
      globalErrors.push('Global Corporate Tax Rate must be between 0% and 99.99%.');
    }

    const invalidCount = evaluated.filter((e) => !e.valid).length;
    const misclassifiedCount = evaluated.filter((e) => !e.classificationValid).length;
    if (misclassifiedCount > 0) {
      globalErrors.push(`${misclassifiedCount} capital source(s) have an unverified or incorrect classification (Equity / Preference / Debt). Fix classifications to compute valid WACC.`);
    } else if (invalidCount > 0) {
      globalErrors.push(`${invalidCount} capital source(s) contain invalid inputs. Check highlighted fields.`);
    }

    const activeItems = evaluated.filter((e) => e.valid);
    const totalCapital = activeItems.reduce(
      (sum, item) => sum + (weightBasis === 'market' ? item.marketValue : item.bookValue),
      0
    );

    const categories = {
      equity: { label: 'Equity', totalAmount: 0, weight: 0, weightedCost: 0, effectiveCost: NaN, count: 0 },
      preference: { label: 'Preference', totalAmount: 0, weight: 0, weightedCost: 0, effectiveCost: NaN, count: 0 },
      debt: { label: 'Debt', totalAmount: 0, weight: 0, weightedCost: 0, effectiveCost: NaN, count: 0 }
    };

    let wacc = NaN;
    let totalPreTaxWacc = NaN;
    const rows = evaluated.map((item) => {
      const weightAmount = weightBasis === 'market' ? item.marketValue : item.bookValue;
      const weight = item.valid && totalCapital > 0 ? weightAmount / totalCapital : NaN;
      const weightedCost = isFiniteNum(weight) && isFiniteNum(item.afterTaxCost)
        ? weight * item.afterTaxCost
        : NaN;
      const weightedPreTax = isFiniteNum(weight) && isFiniteNum(item.preTaxCost)
        ? weight * item.preTaxCost
        : NaN;

      if (item.valid && totalCapital > 0 && categories[item.expectedCategory]) {
        const cat = categories[item.expectedCategory];
        cat.totalAmount += weightAmount;
        cat.weight += weight;
        cat.weightedCost += weightedCost;
        cat.count += 1;
      }

      return Object.assign({}, item, {
        weightAmount,
        weight,
        weightPct: isFiniteNum(weight) ? weight * 100 : NaN,
        weightedCost,
        weightedPreTax
      });
    });

    if (globalErrors.length === 0 && totalCapital > 0) {
      wacc = rows.reduce((acc, r) => acc + (isFiniteNum(r.weightedCost) ? r.weightedCost : 0), 0);
      totalPreTaxWacc = rows.reduce((acc, r) => acc + (isFiniteNum(r.weightedPreTax) ? r.weightedPreTax : 0), 0);
      Object.values(categories).forEach((cat) => {
        if (cat.totalAmount > 0 && cat.weight > 0) {
          cat.effectiveCost = cat.weightedCost / cat.weight;
        }
      });
    }

    const debtToEquity = categories.equity.totalAmount > 0
      ? categories.debt.totalAmount / categories.equity.totalAmount
      : (categories.debt.totalAmount > 0 ? Infinity : 0);

    const taxShieldBenefit = isFiniteNum(totalPreTaxWacc) && isFiniteNum(wacc)
      ? totalPreTaxWacc - wacc
      : NaN;

    if (isFiniteNum(debtToEquity) && debtToEquity > 2) {
      globalWarnings.push(`High Financial Leverage: Debt-to-Equity ratio is ${round(debtToEquity, 2)}x. Excessive debt increases bankruptcy risk and financial distress costs.`);
    }

    return {
      valid: globalErrors.length === 0 && isFiniteNum(wacc),
      errors: globalErrors,
      warnings: globalWarnings,
      weightBasis,
      globalTaxRatePct: taxPct,
      totalCapital,
      wacc,
      totalPreTaxWacc,
      taxShieldBenefit,
      debtToEquity,
      categories,
      rows
    };
  }

  /* =========================================================================
   * MODULE 2: CAPITAL BUDGETING
   * ========================================================================= */

  function computeNPVForRate(cashFlows, rateDecimal) {
    let sum = 0;
    for (let t = 0; t < cashFlows.length; t++) {
      const denom = Math.pow(1 + rateDecimal, t);
      if (!Number.isFinite(denom) || denom === 0) return NaN;
      sum += cashFlows[t] / denom;
    }
    return sum;
  }

  function computeNPVDerivative(cashFlows, rateDecimal) {
    let sum = 0;
    for (let t = 1; t < cashFlows.length; t++) {
      sum += (-t * cashFlows[t]) / Math.pow(1 + rateDecimal, t + 1);
    }
    return sum;
  }

  /**
   * Robust IRR solver using dense bracketing + Newton-Raphson with Bisection fallback.
   * Handles negative IRRs, high IRRs, and detects multiple sign changes.
   */
  function solveIRR(cashFlows) {
    if (!Array.isArray(cashFlows) || cashFlows.length < 2) {
      return { irr: NaN, multipleSignChanges: false, signChanges: 0, note: 'Insufficient cash flows.' };
    }

    // Count sign changes (ignoring zeros)
    let signChanges = 0;
    let prevSign = 0;
    for (let i = 0; i < cashFlows.length; i++) {
      const v = cashFlows[i];
      if (Math.abs(v) < EPS) continue;
      const s = v > 0 ? 1 : -1;
      if (prevSign !== 0 && s !== prevSign) signChanges++;
      prevSign = s;
    }

    if (signChanges === 0) {
      return {
        irr: NaN,
        multipleSignChanges: false,
        signChanges: 0,
        note: 'All cash flows have the same sign; IRR does not exist.'
      };
    }

    // Special exact check at r = 0
    const npvAtZero = computeNPVForRate(cashFlows, 0);
    if (Math.abs(npvAtZero) < 1e-7 && signChanges === 1) {
      return { irr: 0, multipleSignChanges: false, signChanges, note: 'Exact zero IRR.' };
    }

    // Build search grid from -0.999 to +50.0 (5000%)
    const grid = [];
    for (let r = -0.995; r < -0.9; r += 0.005) grid.push(r);
    for (let r = -0.9; r < 0.5; r += 0.01) grid.push(r);
    for (let r = 0.5; r < 2.0; r += 0.05) grid.push(r);
    for (let r = 2.0; r < 10.0; r += 0.25) grid.push(r);
    for (let r = 10.0; r <= 50.0; r += 1.0) grid.push(r);

    const brackets = [];
    let prevR = grid[0];
    let prevVal = computeNPVForRate(cashFlows, prevR);

    for (let i = 1; i < grid.length; i++) {
      const curR = grid[i];
      const curVal = computeNPVForRate(cashFlows, curR);
      if (isFiniteNum(curVal) && Math.abs(curVal) < 1e-8) {
        brackets.push([curR, curR]);
      } else if (isFiniteNum(prevVal) && isFiniteNum(curVal) && prevVal * curVal < 0) {
        brackets.push([prevR, curR]);
      }
      prevR = curR;
      prevVal = curVal;
    }

    if (brackets.length === 0) {
      return {
        irr: NaN,
        multipleSignChanges: signChanges > 1,
        signChanges,
        note: 'No real IRR found in (-99.5%, +5000%).'
      };
    }

    // Refine each bracket with safeguarded Newton-Raphson / Bisection
    const roots = brackets.map(([loInit, hiInit]) => {
      if (loInit === hiInit) return loInit;
      let lo = loInit;
      let hi = hiInit;
      let fLo = computeNPVForRate(cashFlows, lo);
      let x = (lo + hi) / 2;

      for (let iter = 0; iter < 120; iter++) {
        const fx = computeNPVForRate(cashFlows, x);
        if (!isFiniteNum(fx)) {
          x = (lo + hi) / 2;
          continue;
        }
        if (Math.abs(fx) < 1e-9 || Math.abs(hi - lo) < 1e-10) {
          return x;
        }
        if (fLo * fx < 0) {
          hi = x;
        } else {
          lo = x;
          fLo = fx;
        }
        const dfx = computeNPVDerivative(cashFlows, x);
        const nextNewton = Math.abs(dfx) > 1e-12 ? x - fx / dfx : NaN;
        if (isFiniteNum(nextNewton) && nextNewton > lo && nextNewton < hi) {
          x = nextNewton;
        } else {
          x = (lo + hi) / 2;
        }
      }
      return (lo + hi) / 2;
    });

    // Prefer root closest to realistic financial range (smallest positive if available, else closest to 0)
    roots.sort((a, b) => Math.abs(a - 0.12) - Math.abs(b - 0.12));
    const primaryRoot = roots[0];

    return {
      irr: primaryRoot,
      allRoots: roots,
      multipleSignChanges: signChanges > 1,
      signChanges,
      note: signChanges > 1
        ? `Non-conventional cash flows (${signChanges} sign changes); ${roots.length} real IRR(s) detected. Prefer NPV & MIRR.`
        : 'Conventional cash flow stream — unique IRR.'
    };
  }

  /**
   * Modified IRR (MIRR): assumes negative cash flows discounted at financeRate and
   * positive cash flows compounded to Year N at reinvestRate.
   */
  function computeMIRR(cashFlows, financeRate, reinvestRate) {
    const n = cashFlows.length - 1;
    if (n <= 0) return NaN;
    let pvNeg = 0;
    let fvPos = 0;
    for (let t = 0; t <= n; t++) {
      const cf = cashFlows[t];
      if (cf < 0) {
        pvNeg += Math.abs(cf) / Math.pow(1 + financeRate, t);
      } else if (cf > 0) {
        fvPos += cf * Math.pow(1 + reinvestRate, n - t);
      }
    }
    if (pvNeg <= 0 || fvPos <= 0) return NaN;
    return Math.pow(fvPos / pvNeg, 1 / n) - 1;
  }

  function calculateCapitalBudgeting(input) {
    const errors = [];
    const warnings = [];

    const initialInvestment = toNum(input.initialInvestment, NaN);
    const discountRatePct = toNum(input.discountRate, NaN);
    const salvageValue = toNum(input.salvageValue, 0);
    const includeSalvageInCF = input.includeSalvageInCF !== false;
    const patMode = input.patMode === 'manual' ? 'manual' : 'derived';
    const maxPayback = input.maxPayback === '' || input.maxPayback === null || input.maxPayback === undefined
      ? NaN
      : toNum(input.maxPayback, NaN);
    const minArrPct = input.minArr === '' || input.minArr === null || input.minArr === undefined
      ? NaN
      : toNum(input.minArr, NaN);

    const rawCashFlows = Array.isArray(input.cashFlows) ? input.cashFlows : [];
    const rawPats = Array.isArray(input.manualPats) ? input.manualPats : [];
    const n = rawCashFlows.length;

    if (!isFiniteNum(initialInvestment) || initialInvestment <= 0) {
      errors.push('Initial Investment must be greater than 0.');
    }
    if (!isFiniteNum(discountRatePct) || discountRatePct < 0 || discountRatePct > 100) {
      errors.push('Discount Rate (Cost of Capital) must be between 0% and 100%.');
    }
    if (!isFiniteNum(salvageValue) || salvageValue < 0) {
      errors.push('Salvage Value cannot be negative.');
    }
    if (isFiniteNum(initialInvestment) && isFiniteNum(salvageValue) && salvageValue > initialInvestment) {
      warnings.push('Salvage value exceeds Initial Investment; check depreciation and asset assumptions.');
    }
    if (n < 1 || n > 25) {
      errors.push('Project life must be between 1 and 25 years.');
    }

    const opCashFlows = [];
    for (let i = 0; i < n; i++) {
      const cf = toNum(rawCashFlows[i], NaN);
      if (!isFiniteNum(cf)) {
        errors.push(`Year ${i + 1} cash flow must be a valid number.`);
      }
      opCashFlows.push(cf);
    }

    const manualPats = [];
    if (patMode === 'manual') {
      for (let i = 0; i < n; i++) {
        const pat = toNum(rawPats[i], NaN);
        if (!isFiniteNum(pat)) {
          errors.push(`Year ${i + 1} Accounting Profit (PAT) must be a valid number.`);
        }
        manualPats.push(pat);
      }
    }

    if (isFiniteNum(maxPayback) && maxPayback <= 0) {
      errors.push('Maximum Acceptable Payback Period must be greater than 0.');
    }
    if (isFiniteNum(minArrPct) && minArrPct < 0) {
      errors.push('Minimum Required ARR cannot be negative.');
    }

    if (errors.length > 0) {
      return { valid: false, errors, warnings };
    }

    const r = discountRatePct / 100;
    const annualDepreciation = (initialInvestment - salvageValue) / n;
    const schedule = [];
    const totalCashFlowStream = [-initialInvestment];

    let cumCF = -initialInvestment;
    let cumPV = -initialInvestment;
    let pvOfInflows = 0;
    let totalOperatingCF = 0;
    let totalNominalInflows = 0;
    let totalAccountingProfit = 0;

    for (let i = 0; i < n; i++) {
      const year = i + 1;
      const opCF = opCashFlows[i];
      const salvageInYear = year === n && includeSalvageInCF ? salvageValue : 0;
      const totalCF = opCF + salvageInYear;
      const df = 1 / Math.pow(1 + r, year);
      const pv = totalCF * df;
      const pat = patMode === 'manual' ? manualPats[i] : (opCF - annualDepreciation);

      cumCF += totalCF;
      cumPV += pv;
      pvOfInflows += pv;
      totalOperatingCF += opCF;
      totalNominalInflows += totalCF;
      totalAccountingProfit += pat;

      totalCashFlowStream.push(totalCF);
      schedule.push({
        year,
        opCF,
        salvage: salvageInYear,
        totalCF,
        cumCF,
        discountFactor: df,
        pv,
        cumPV,
        pat
      });
    }

    // 1. Payback Period (exact fractional, finding last recovery crossing)
    let paybackYears = NaN;
    if (cumCF >= -EPS) {
      let recoveryIdx = -1;
      for (let i = n - 1; i >= 0; i--) {
        const prevCum = i === 0 ? -initialInvestment : schedule[i - 1].cumCF;
        if (schedule[i].cumCF >= -EPS && prevCum < -EPS) {
          recoveryIdx = i;
          break;
        }
      }
      if (recoveryIdx >= 0) {
        const prevCum = recoveryIdx === 0 ? -initialInvestment : schedule[recoveryIdx - 1].cumCF;
        const needed = -prevCum;
        const yearCF = schedule[recoveryIdx].totalCF;
        paybackYears = yearCF > 0 ? recoveryIdx + needed / yearCF : NaN;
      }
    }

    // 2. Discounted Payback Period
    let discountedPaybackYears = NaN;
    if (cumPV >= -EPS) {
      let dIdx = -1;
      for (let i = n - 1; i >= 0; i--) {
        const prevCumPV = i === 0 ? -initialInvestment : schedule[i - 1].cumPV;
        if (schedule[i].cumPV >= -EPS && prevCumPV < -EPS) {
          dIdx = i;
          break;
        }
      }
      if (dIdx >= 0) {
        const prevCumPV = dIdx === 0 ? -initialInvestment : schedule[dIdx - 1].cumPV;
        const needed = -prevCumPV;
        const yearPV = schedule[dIdx].pv;
        discountedPaybackYears = yearPV > 0 ? dIdx + needed / yearPV : NaN;
      }
    }

    // 3. Accounting Rate of Return (ARR)
    const averageAnnualProfit = totalAccountingProfit / n;
    const averageInvestment = (initialInvestment + salvageValue) / 2;
    const arrAverage = averageInvestment > 0 ? (averageAnnualProfit / averageInvestment) * 100 : NaN;
    const arrInitial = initialInvestment > 0 ? (averageAnnualProfit / initialInvestment) * 100 : NaN;

    // 4. Net Present Value (NPV)
    const npv = pvOfInflows - initialInvestment;

    // 5. Internal Rate of Return (IRR) & MIRR
    const irrResult = solveIRR(totalCashFlowStream);
    const irrPct = isFiniteNum(irrResult.irr) ? irrResult.irr * 100 : NaN;
    if (irrResult.multipleSignChanges) {
      warnings.push(irrResult.note);
    }
    const mirrDec = computeMIRR(totalCashFlowStream, r, r);
    const mirrPct = isFiniteNum(mirrDec) ? mirrDec * 100 : NaN;

    // 6. Profitability Index (PI)
    const pi = pvOfInflows / initialInvestment;

    // Benchmarks & Decision Matrix
    const effectiveMaxPayback = isFiniteNum(maxPayback) ? maxPayback : n;
    const effectiveMinArr = isFiniteNum(minArrPct) ? minArrPct : discountRatePct;

    const criteria = [
      {
        key: 'npv',
        name: 'Net Present Value (NPV)',
        value: npv,
        rule: 'Accept if NPV > 0',
        status: npv > 1e-4 ? 'pass' : (Math.abs(npv) <= 1e-4 ? 'neutral' : 'fail'),
        commentary: npv > 1e-4
          ? 'Creates positive shareholder wealth above the hurdle rate.'
          : (Math.abs(npv) <= 1e-4 ? 'Project breaks even at the exact cost of capital.' : 'Destroys shareholder value; PV of inflows falls short of investment.')
      },
      {
        key: 'irr',
        name: 'Internal Rate of Return (IRR)',
        value: irrPct,
        rule: `Accept if IRR > ${round(discountRatePct, 2)}%`,
        status: !isFiniteNum(irrPct)
          ? 'fail'
          : (irrPct > discountRatePct + 1e-4 ? 'pass' : (Math.abs(irrPct - discountRatePct) <= 1e-4 ? 'neutral' : 'fail')),
        commentary: !isFiniteNum(irrPct)
          ? irrResult.note
          : (irrPct > discountRatePct
            ? `Exceeds hurdle rate by +${round(irrPct - discountRatePct, 2)}% (healthy safety margin).`
            : `Lags hurdle rate by ${round(discountRatePct - irrPct, 2)}%.`)
      },
      {
        key: 'pi',
        name: 'Profitability Index (PI)',
        value: pi,
        rule: 'Accept if PI > 1.00x',
        status: pi > 1 + 1e-5 ? 'pass' : (Math.abs(pi - 1) <= 1e-5 ? 'neutral' : 'fail'),
        commentary: pi > 1
          ? `Generates ${round(pi, 2)} in present value for every 1.00 invested.`
          : `Returns only ${round(pi, 2)} in present value per 1.00 invested.`
      },
      {
        key: 'dpbp',
        name: 'Discounted Payback Period',
        value: discountedPaybackYears,
        rule: `Recover within ${round(effectiveMaxPayback, 2)} yrs`,
        status: isFiniteNum(discountedPaybackYears)
          ? (discountedPaybackYears <= effectiveMaxPayback + EPS ? 'pass' : 'warn')
          : 'fail',
        commentary: isFiniteNum(discountedPaybackYears)
          ? (discountedPaybackYears <= effectiveMaxPayback
            ? `Recovers investment on a time-adjusted basis in ${round(discountedPaybackYears, 2)} years.`
            : `Recovers within project life (${round(discountedPaybackYears, 2)} yrs), but exceeds target (${round(effectiveMaxPayback, 2)} yrs).`)
          : 'Investment is never recovered on a discounted basis within project life.'
      },
      {
        key: 'pbp',
        name: 'Payback Period (Simple)',
        value: paybackYears,
        rule: `Recover within ${round(effectiveMaxPayback, 2)} yrs`,
        status: isFiniteNum(paybackYears)
          ? (paybackYears <= effectiveMaxPayback + EPS ? 'pass' : 'warn')
          : 'fail',
        commentary: isFiniteNum(paybackYears)
          ? (paybackYears <= effectiveMaxPayback
            ? `Quick nominal capital recovery in ${round(paybackYears, 2)} years.`
            : `Nominal recovery (${round(paybackYears, 2)} yrs) exceeds benchmark (${round(effectiveMaxPayback, 2)} yrs).`)
          : 'Initial capital is not recovered even on an undiscounted basis.'
      },
      {
        key: 'arr',
        name: 'Accounting Rate of Return (ARR)',
        value: arrAverage,
        rule: `Accept if ARR ≥ ${round(effectiveMinArr, 2)}%`,
        status: isFiniteNum(arrAverage) && arrAverage >= effectiveMinArr - 1e-4 ? 'pass' : 'warn',
        commentary: isFiniteNum(arrAverage)
          ? `Avg-investment ARR is ${round(arrAverage, 2)}% (Initial-investment ARR: ${round(arrInitial, 2)}%).`
          : 'Unable to evaluate ARR.'
      }
    ];

    // Overall Feasibility Recommendation (NPV-anchored corporate finance hierarchy)
    let verdictCode = 'reject';
    let verdictTitle = 'NOT RECOMMENDED — REJECT PROJECT';
    let verdictSummary = '';
    let verdictDetails = [];

    const coreDiscountedPass = npv > 1e-4 && pi > 1 + 1e-5 && (!isFiniteNum(irrPct) || irrPct > discountRatePct || irrResult.multipleSignChanges);
    const secondaryWarnings = criteria.filter((c) => ['pbp', 'dpbp', 'arr'].includes(c.key) && c.status !== 'pass');
    const marginOfSafety = isFiniteNum(irrPct) ? irrPct - discountRatePct : NaN;

    if (coreDiscountedPass && secondaryWarnings.length === 0 && (!isFiniteNum(marginOfSafety) || marginOfSafety >= 1.5)) {
      verdictCode = 'accept';
      verdictTitle = 'FEASIBLE — STRONGLY RECOMMENDED (ACCEPT)';
      verdictSummary = 'All discounted (NPV, IRR, PI, Discounted Payback) and traditional (Payback, ARR) criteria unanimously endorse the project.';
      verdictDetails = [
        `Positive NPV confirms net wealth creation above the ${round(discountRatePct, 2)}% cost of capital.`,
        isFiniteNum(irrPct) ? `IRR (${round(irrPct, 2)}%) provides a +${round(marginOfSafety, 2)}% buffer above the discount rate.` : 'MIRR confirms positive value creation.',
        `Profitability Index of ${round(pi, 2)}x confirms efficient capital deployment.`
      ];
    } else if (npv > 1e-4) {
      verdictCode = 'conditional';
      verdictTitle = 'CONDITIONALLY FEASIBLE — ACCEPT WITH CAUTION';
      verdictSummary = 'The project creates positive economic value (NPV > 0, PI > 1), which takes theoretical priority, though secondary risk or liquidity thresholds merit attention.';
      verdictDetails = [
        'Under wealth-maximization theory, positive NPV dominates Payback and ARR because it accounts for the time value of money and all project cash flows.',
        ...(isFiniteNum(marginOfSafety) && marginOfSafety < 1.5
          ? [`Thin margin of safety: IRR (${round(irrPct, 2)}%) is only ${round(marginOfSafety, 2)}% above WACC — sensitive to interest rate rises.`]
          : []),
        ...secondaryWarnings.map((w) => `${w.name}: ${w.commentary}`)
      ];
    } else if (Math.abs(npv) <= 1e-4) {
      verdictCode = 'conditional';
      verdictTitle = 'BORDERLINE — INDIFFERENT (BREAK-EVEN)';
      verdictSummary = 'NPV is effectively zero (PI = 1.00x, IRR = Cost of Capital). The project earns exactly its required return with no excess value creation.';
      verdictDetails = [
        'Accept only if the project yields strategic, competitive, or ESG/sustainability synergies not captured in cash flows.'
      ];
    } else {
      verdictCode = 'reject';
      verdictTitle = 'UNFEASIBLE — REJECT PROJECT';
      verdictSummary = 'The project fails fundamental value-creation criteria (NPV < 0, PI < 1.00x). Investing would reduce firm value.';
      const requiredUpliftPct = pvOfInflows > 0 ? ((initialInvestment / pvOfInflows) - 1) * 100 : NaN;
      verdictDetails = [
        `Present value of cash inflows covers only ${round(pi * 100, 1)}% of the initial investment.`,
        isFiniteNum(irrPct)
          ? `IRR (${round(irrPct, 2)}%) falls below the ${round(discountRatePct, 2)}% cost of capital.`
          : 'Cash flows are insufficient to generate a positive internal rate of return.',
        isFiniteNum(requiredUpliftPct)
          ? `Cash inflows would need to increase by at least ${round(requiredUpliftPct, 1)}% (or initial outlay reduced proportionally) to break even.`
          : 'Restructure capital outlay or cash flow projections before reconsidering.'
      ];
    }

    // Generate NPV Profile curve points for chart
    const maxRatePlot = Math.max(30, discountRatePct * 2, isFiniteNum(irrPct) && irrPct > 0 && irrPct < 80 ? Math.ceil(irrPct / 5) * 5 + 10 : 30);
    const npvProfile = [];
    const steps = 30;
    for (let i = 0; i <= steps; i++) {
      const ratePct = (maxRatePlot * i) / steps;
      npvProfile.push({
        ratePct,
        npv: computeNPVForRate(totalCashFlowStream, ratePct / 100)
      });
    }

    return {
      valid: true,
      errors: [],
      warnings,
      inputs: {
        initialInvestment,
        discountRatePct,
        salvageValue,
        includeSalvageInCF,
        patMode,
        projectLife: n,
        effectiveMaxPayback,
        effectiveMinArr
      },
      metrics: {
        paybackYears,
        discountedPaybackYears,
        arrAverage,
        arrInitial,
        averageAnnualProfit,
        averageInvestment,
        annualDepreciation,
        npv,
        pvOfInflows,
        totalNominalInflows,
        irrPct,
        irrDetails: irrResult,
        mirrPct,
        pi
      },
      criteria,
      verdict: {
        code: verdictCode,
        title: verdictTitle,
        summary: verdictSummary,
        details: verdictDetails
      },
      schedule,
      npvProfile
    };
  }

  /* =========================================================================
   * MODULE 3: WORKING CAPITAL ESTIMATION
   * ========================================================================= */

  function calculateWorkingCapital(input) {
    const errors = [];
    const warnings = [];

    const daysInYear = toNum(input.daysInYear, 365) === 360 ? 360 : 365;
    const productionCost = toNum(input.productionCost, NaN);
    const creditSales = toNum(input.creditSales, NaN);
    const rmConsumedInput = input.rmConsumed === '' || input.rmConsumed === null || input.rmConsumed === undefined
      ? NaN
      : toNum(input.rmConsumed, NaN);
    const creditPurchasesInput = input.creditPurchases === '' || input.creditPurchases === null || input.creditPurchases === undefined
      ? NaN
      : toNum(input.creditPurchases, NaN);

    const rawMaterialHolding = toNum(input.rawMaterialHolding, NaN);
    const wipHolding = toNum(input.wipHolding, NaN);
    const finishedGoodsHolding = toNum(input.finishedGoodsHolding, NaN);
    const debtors = toNum(input.debtors, NaN);
    const cashBalance = toNum(input.cashBalance, 0);

    const creditors = toNum(input.creditors, NaN);
    const otherCurrentLiabilities = toNum(input.otherCurrentLiabilities, 0);
    const safetyMarginPct = toNum(input.safetyMarginPct, 0);

    // Validations
    if (!isFiniteNum(productionCost) || productionCost <= 0) {
      errors.push('Annual Production Cost (COGS) must be greater than 0.');
    }
    if (!isFiniteNum(creditSales) || creditSales <= 0) {
      errors.push('Annual Credit Sales must be greater than 0.');
    }
    if (input.rmConsumed !== '' && input.rmConsumed !== null && input.rmConsumed !== undefined) {
      if (!isFiniteNum(rmConsumedInput) || rmConsumedInput <= 0) {
        errors.push('Annual Raw Material Consumed (optional) must be greater than 0 when provided.');
      }
    }
    if (input.creditPurchases !== '' && input.creditPurchases !== null && input.creditPurchases !== undefined) {
      if (!isFiniteNum(creditPurchasesInput) || creditPurchasesInput <= 0) {
        errors.push('Annual Credit Purchases (optional) must be greater than 0 when provided.');
      }
    }

    const nonNegativeChecks = [
      ['Raw Material Holding', rawMaterialHolding],
      ['Work-in-Progress (WIP)', wipHolding],
      ['Finished Goods Holding', finishedGoodsHolding],
      ['Trade Debtors / Receivables', debtors],
      ['Cash & Other Current Assets', cashBalance],
      ['Unpaid Suppliers (Creditors)', creditors],
      ['Other Current Liabilities', otherCurrentLiabilities]
    ];
    nonNegativeChecks.forEach(([label, val]) => {
      if (!isFiniteNum(val) || val < 0) {
        errors.push(`${label} must be 0 or greater.`);
      }
    });

    if (!isFiniteNum(safetyMarginPct) || safetyMarginPct < 0 || safetyMarginPct > 100) {
      errors.push('Contingency / Safety Margin must be between 0% and 100%.');
    }

    if (errors.length > 0) {
      return { valid: false, errors, warnings };
    }

    // Bases for ratio denominators (clearly disclosed in UI!)
    const rmBase = isFiniteNum(rmConsumedInput) ? rmConsumedInput : productionCost;
    const rmBaseLabel = isFiniteNum(rmConsumedInput) ? 'Raw Material Consumed' : 'Production Cost';
    const purchaseBase = isFiniteNum(creditPurchasesInput)
      ? creditPurchasesInput
      : (isFiniteNum(rmConsumedInput) ? rmConsumedInput : productionCost);
    const purchaseBaseLabel = isFiniteNum(creditPurchasesInput)
      ? 'Annual Credit Purchases'
      : (isFiniteNum(rmConsumedInput) ? 'Raw Material Consumed' : 'Production Cost');

    if (creditSales < productionCost) {
      warnings.push('Annual Credit Sales are lower than Production Cost — check whether significant cash sales exist or margins are negative.');
    }

    // Operating cycle components (days)
    const rmHoldingPeriod = (rawMaterialHolding / rmBase) * daysInYear;
    const wipConversionPeriod = (wipHolding / productionCost) * daysInYear;
    const fgHoldingPeriod = (finishedGoodsHolding / productionCost) * daysInYear;
    const inventoryHoldingPeriod = rmHoldingPeriod + wipConversionPeriod + fgHoldingPeriod;
    const aggregateInventoryPeriod = ((rawMaterialHolding + wipHolding + finishedGoodsHolding) / productionCost) * daysInYear;

    const debtorsCollectionPeriod = (debtors / creditSales) * daysInYear;
    const creditorsPaymentPeriod = (creditors / purchaseBase) * daysInYear;

    const grossOperatingCycle = inventoryHoldingPeriod + debtorsCollectionPeriod;
    const netOperatingCycle = grossOperatingCycle - creditorsPaymentPeriod; // Cash Conversion Cycle (CCC)
    const cyclesPerYear = netOperatingCycle > EPS ? daysInYear / netOperatingCycle : NaN;

    // Balance sheet / Liquidity metrics
    const totalInventory = rawMaterialHolding + wipHolding + finishedGoodsHolding;
    const totalCurrentAssets = totalInventory + debtors + cashBalance;
    const totalCurrentLiabilities = creditors + otherCurrentLiabilities;
    const netWorkingCapital = totalCurrentAssets - totalCurrentLiabilities;
    const nwcWithSafety = netWorkingCapital * (1 + safetyMarginPct / 100);

    // Operating-Cycle Method Estimated Working Capital Requirement
    const operatingCycleWCBase = (productionCost * (netOperatingCycle / daysInYear)) + cashBalance;
    const operatingCycleWCRequired = operatingCycleWCBase > 0
      ? operatingCycleWCBase * (1 + safetyMarginPct / 100)
      : operatingCycleWCBase;

    const currentRatio = totalCurrentLiabilities > 0 ? totalCurrentAssets / totalCurrentLiabilities : Infinity;
    const quickRatio = totalCurrentLiabilities > 0 ? (totalCurrentAssets - totalInventory) / totalCurrentLiabilities : Infinity;

    // Turnover ratios
    const inventoryTurnover = totalInventory > 0 ? productionCost / totalInventory : Infinity;
    const debtorsTurnover = debtors > 0 ? creditSales / debtors : Infinity;
    const creditorsTurnover = creditors > 0 ? purchaseBase / creditors : Infinity;

    // Dynamic Optimization Suggestions Engine
    const suggestions = buildWorkingCapitalSuggestions({
      daysInYear,
      productionCost,
      creditSales,
      rmBase,
      purchaseBase,
      rawMaterialHolding,
      wipHolding,
      finishedGoodsHolding,
      debtors,
      creditors,
      rmHoldingPeriod,
      wipConversionPeriod,
      fgHoldingPeriod,
      inventoryHoldingPeriod,
      debtorsCollectionPeriod,
      creditorsPaymentPeriod,
      grossOperatingCycle,
      netOperatingCycle,
      currentRatio,
      quickRatio,
      netWorkingCapital
    });

    // What-if simulator helper (optional overrides)
    const sim = input.simulator || { reduceInvPct: 0, reduceDsoPct: 0, extendDpoPct: 0 };
    const simInvReduction = clamp(toNum(sim.reduceInvPct, 0), 0, 50) / 100;
    const simDsoReduction = clamp(toNum(sim.reduceDsoPct, 0), 0, 50) / 100;
    const simDpoExtension = clamp(toNum(sim.extendDpoPct, 0), 0, 50) / 100;

    const simNewInvDays = inventoryHoldingPeriod * (1 - simInvReduction);
    const simNewDsoDays = debtorsCollectionPeriod * (1 - simDsoReduction);
    const simNewDpoDays = creditorsPaymentPeriod * (1 + simDpoExtension);
    const simNewCCC = simNewInvDays + simNewDsoDays - simNewDpoDays;

    const cashUnlockedInv = totalInventory * simInvReduction;
    const cashUnlockedDso = debtors * simDsoReduction;
    const cashUnlockedDpo = creditors * simDpoExtension;
    const totalCashUnlocked = cashUnlockedInv + cashUnlockedDso + cashUnlockedDpo;

    return {
      valid: true,
      errors: [],
      warnings,
      daysInYear,
      bases: {
        rmBase,
        rmBaseLabel,
        purchaseBase,
        purchaseBaseLabel,
        productionCost,
        creditSales
      },
      periods: {
        rmHoldingPeriod,
        wipConversionPeriod,
        fgHoldingPeriod,
        inventoryHoldingPeriod,
        aggregateInventoryPeriod,
        debtorsCollectionPeriod,
        creditorsPaymentPeriod,
        grossOperatingCycle,
        netOperatingCycle,
        cyclesPerYear
      },
      balances: {
        rawMaterialHolding,
        wipHolding,
        finishedGoodsHolding,
        totalInventory,
        debtors,
        cashBalance,
        totalCurrentAssets,
        creditors,
        otherCurrentLiabilities,
        totalCurrentLiabilities,
        netWorkingCapital,
        nwcWithSafety,
        operatingCycleWCBase,
        operatingCycleWCRequired,
        safetyMarginPct
      },
      ratios: {
        currentRatio,
        quickRatio,
        inventoryTurnover,
        debtorsTurnover,
        creditorsTurnover
      },
      suggestions,
      simulation: {
        simNewInvDays,
        simNewDsoDays,
        simNewDpoDays,
        simNewCCC,
        daysSaved: netOperatingCycle - simNewCCC,
        cashUnlockedInv,
        cashUnlockedDso,
        cashUnlockedDpo,
        totalCashUnlocked
      }
    };
  }

  function buildWorkingCapitalSuggestions(m) {
    const items = [];

    // 1. Negative Cash Conversion Cycle
    if (m.netOperatingCycle <= 0) {
      items.push({
        priority: 'positive',
        category: 'Cash Conversion Advantage',
        title: 'Negative Cash Conversion Cycle Achieved',
        detail: `Your Net Operating Cycle is ${round(m.netOperatingCycle, 1)} days — customers pay before suppliers must be paid (similar to high-efficiency retail/e-commerce leaders).`,
        action: 'Maintain strong vendor relationships, monitor liquidity covenants, and invest surplus short-term float in safe liquid instruments.',
        potentialCashFreed: 0
      });
    }

    // 2. Debtors Collection Period
    if (m.debtorsCollectionPeriod > 45) {
      const targetCutDays = Math.min(15, m.debtorsCollectionPeriod - 35);
      const freed = (m.creditSales / m.daysInYear) * targetCutDays;
      items.push({
        priority: 'high',
        category: 'Receivables Management',
        title: `Accelerate Collections (DSO is ${round(m.debtorsCollectionPeriod, 1)} days)`,
        detail: `Debtors take ${round(m.debtorsCollectionPeriod, 1)} days to pay, tying up significant short-term capital and increasing bad-debt exposure.`,
        action: `Introduce early-payment discounts (e.g., 2/10 net 30), automate billing & aging alerts, enforce credit limits, or leverage TReDS/invoice discounting. Trimming DSO by ${round(targetCutDays, 0)} days unlocks substantial liquidity.`,
        potentialCashFreed: freed
      });
    } else if (m.debtorsCollectionPeriod > 30) {
      const targetCutDays = 7;
      const freed = (m.creditSales / m.daysInYear) * targetCutDays;
      items.push({
        priority: 'medium',
        category: 'Receivables Management',
        title: `Tighten Credit Collection Efficiency (DSO: ${round(m.debtorsCollectionPeriod, 1)} days)`,
        detail: 'Receivables turnover is moderate. Tighter follow-up on 30–60 day overdue accounts can shrink financing costs.',
        action: `Adopt digital invoicing & UPI/NEFT auto-reconciliation to cut DSO by ~${targetCutDays} days.`,
        potentialCashFreed: freed
      });
    }

    // 3. Raw Material Holding
    if (m.rmHoldingPeriod > 30) {
      const freed = m.rawMaterialHolding * 0.2;
      items.push({
        priority: 'high',
        category: 'Inventory — Raw Materials',
        title: `Optimize Raw Material Stock (${round(m.rmHoldingPeriod, 1)} days)`,
        detail: `Raw materials sit in storage for ${round(m.rmHoldingPeriod, 1)} days, incurring storage, insurance, and obsolescence costs.`,
        action: 'Implement Economic Order Quantity (EOQ), ABC-VED classification, and vendor-managed / Just-in-Time (JIT) replenishment to reduce RM stock by ~20%.',
        potentialCashFreed: freed
      });
    }

    // 4. Work-in-Progress
    if (m.wipConversionPeriod > 20) {
      const freed = m.wipHolding * 0.2;
      items.push({
        priority: 'medium',
        category: 'Inventory — Production / WIP',
        title: `Shorten Production Cycle / WIP (${round(m.wipConversionPeriod, 1)} days)`,
        detail: `Work-in-progress remains on the shop floor for ${round(m.wipConversionPeriod, 1)} days, inflating conversion costs.`,
        action: 'Apply lean manufacturing, bottleneck debottlenecking, preventive maintenance, and smaller production batches to cut WIP by ~20%.',
        potentialCashFreed: freed
      });
    }

    // 5. Finished Goods Holding
    if (m.fgHoldingPeriod > 30) {
      const freed = m.finishedGoodsHolding * 0.2;
      items.push({
        priority: 'high',
        category: 'Inventory — Finished Goods',
        title: `Speed Up Finished Goods Dispatch (${round(m.fgHoldingPeriod, 1)} days)`,
        detail: `Finished goods remain unsold for ${round(m.fgHoldingPeriod, 1)} days, locking up full production cost.`,
        action: 'Improve demand forecasting, align production to firm orders (Make-to-Order for slow SKUs), and run targeted clearance promotions to trim FG stock by ~20%.',
        potentialCashFreed: freed
      });
    }

    // 6. Creditors Payment Period
    if (m.creditorsPaymentPeriod < 30 && m.netOperatingCycle > 20) {
      const targetAddDays = Math.min(15, 45 - m.creditorsPaymentPeriod);
      const freed = (m.purchaseBase / m.daysInYear) * targetAddDays;
      items.push({
        priority: 'medium',
        category: 'Payables Optimization',
        title: `Negotiate Supplier Credit Terms (DPO: ${round(m.creditorsPaymentPeriod, 1)} days)`,
        detail: `Suppliers are paid in ${round(m.creditorsPaymentPeriod, 1)} days while cash inflows take ${round(m.grossOperatingCycle, 1)} days.`,
        action: `Negotiate +${round(targetAddDays, 0)} extra credit days with key suppliers (while respecting MSME 45-day payment norms) or use supply-chain financing.`,
        potentialCashFreed: freed
      });
    } else if (m.creditorsPaymentPeriod > 75) {
      items.push({
        priority: 'medium',
        category: 'Supplier Risk & Governance',
        title: `Monitor Extended Payables (DPO: ${round(m.creditorsPaymentPeriod, 1)} days)`,
        detail: `Very long supplier payment cycles (${round(m.creditorsPaymentPeriod, 1)} days) risk supply disruption, loss of cash discounts, and MSME Act statutory compliance penalties.`,
        action: 'Ensure MSME vendors are paid within 45 days and capture profitable early-payment supplier discounts where annualized return exceeds WACC.',
        potentialCashFreed: 0
      });
    }

    // 7. Liquidity health (Current & Quick Ratio)
    if (isFiniteNum(m.currentRatio) && m.currentRatio < 1.2) {
      items.push({
        priority: 'high',
        category: 'Liquidity & Solvency',
        title: `Strengthen Short-Term Liquidity (Current Ratio: ${round(m.currentRatio, 2)}x)`,
        detail: `Current Ratio (${round(m.currentRatio, 2)}x) and Quick Ratio (${isFiniteNum(m.quickRatio) ? round(m.quickRatio, 2) + 'x' : 'N/A'}) fall below comfortable safety cushions (1.5x / 1.0x).`,
        action: 'Build an emergency cash reserve, arrange a revolving Cash Credit / Working Capital line, and avoid funding long-term assets with short-term payables.',
        potentialCashFreed: 0
      });
    } else if (isFiniteNum(m.currentRatio) && m.currentRatio > 2.8) {
      items.push({
        priority: 'low',
        category: 'Capital Efficiency',
        title: `Deploy Idle Current Assets (Current Ratio: ${round(m.currentRatio, 2)}x)`,
        detail: 'Excessive current assets relative to short-term liabilities reduce Return on Capital Employed (ROCE).',
        action: 'Sweep surplus cash into overnight / liquid mutual funds or pay down high-cost short-term working capital borrowings.',
        potentialCashFreed: 0
      });
    }

    // Fallback constructive recommendation if everything is well-balanced
    if (items.length === 0) {
      items.push({
        priority: 'positive',
        category: 'Balanced Operations',
        title: 'Healthy Working Capital Profile — Focus on Continuous Optimization',
        detail: `Inventory (${round(m.inventoryHoldingPeriod, 1)} d), Receivables (${round(m.debtorsCollectionPeriod, 1)} d), and Payables (${round(m.creditorsPaymentPeriod, 1)} d) are well balanced.`,
        action: 'Digitize procure-to-pay & order-to-cash cycles, monitor seasonal working capital peaks, and align working capital financing with lowest-cost credit lines.',
        potentialCashFreed: (m.productionCost / m.daysInYear) * 5
      });
    }

    return items;
  }

  function capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  function formatYearsMonths(years) {
    if (!isFiniteNum(years) || years < 0) return 'Not Recovered';
    const wholeYears = Math.floor(years);
    const months = Math.round((years - wholeYears) * 12);
    if (months === 12) return `${wholeYears + 1} yrs 0 mos`;
    return `${wholeYears} yr${wholeYears === 1 ? '' : 's'} ${months} mo${months === 1 ? '' : 's'}`;
  }

  global.FinEngine = {
    CAPITAL_SOURCE_CATALOG,
    calculateCapitalSource,
    calculateWACC,
    solveIRR,
    computeMIRR,
    calculateCapitalBudgeting,
    calculateWorkingCapital,
    formatYearsMonths,
    round,
    toNum,
    isFiniteNum
  };
})(typeof window !== 'undefined' ? window : globalThis);
