/**
 * FinPulse — Preset Scenarios, Viva Reference Data, and ESG/Sustainability Guidance
 */
(function (global) {
  'use strict';

  const PRESETS = {
    fedp_standard: {
      id: 'fedp_standard',
      name: 'Standard FEDP Case (Verifier-Friendly)',
      subtitle: 'Balanced ₹1 Cr capital structure & clean daily operating numbers for instant manual cross-check',
      currency: 'INR',
      wacc: {
        globalTaxRate: 30,
        weightBasis: 'book',
        sources: [
          {
            id: 'src_1',
            name: 'Ordinary Equity Shares (DDM)',
            type: 'equity_ddm',
            userCategory: 'equity',
            bookValue: 5000000,
            marketValue: 6500000,
            overrideTaxRate: '',
            params: {
              marketPrice: 100,
              dividend: 10,
              dividendType: 'D1',
              growthRate: 5,
              flotationValue: 0,
              flotationMode: 'percent'
            }
          },
          {
            id: 'src_2',
            name: 'Retained Earnings',
            type: 'retained_earnings',
            userCategory: 'equity',
            bookValue: 1500000,
            marketValue: 1500000,
            overrideTaxRate: '',
            params: {
              marketPrice: 100,
              dividend: 10,
              dividendType: 'D1',
              growthRate: 5,
              personalTaxRate: 0,
              brokerageRate: 0
            }
          },
          {
            id: 'src_3',
            name: '10% Redeemable Preference Shares',
            type: 'pref_redeemable',
            userCategory: 'preference',
            bookValue: 1000000,
            marketValue: 1000000,
            overrideTaxRate: '',
            params: {
              faceValue: 100,
              dividendRate: 10,
              issuePrice: 98,
              redemptionValue: 102,
              maturityYears: 10,
              flotationValue: 2,
              flotationMode: 'percent'
            }
          },
          {
            id: 'src_4',
            name: '10% Redeemable Debentures',
            type: 'debt_redeemable',
            userCategory: 'debt',
            bookValue: 2500000,
            marketValue: 2500000,
            overrideTaxRate: '',
            params: {
              faceValue: 1000,
              couponRate: 10,
              issuePrice: 980,
              redemptionValue: 1000,
              maturityYears: 10,
              flotationValue: 0,
              flotationMode: 'percent'
            }
          }
        ]
      },
      capitalBudgeting: {
        projectName: 'Automated Production Line Expansion',
        initialInvestment: 2000000,
        projectLife: 5,
        discountRate: 12.64,
        salvageValue: 200000,
        includeSalvageInCF: true,
        patMode: 'derived',
        maxPayback: 4.5,
        minArr: 15,
        cashFlows: [550000, 620000, 680000, 650000, 600000],
        manualPats: [190000, 260000, 320000, 290000, 240000]
      },
      workingCapital: {
        daysInYear: 365,
        productionCost: 3650000,
        creditSales: 5475000,
        rmConsumed: '',
        creditPurchases: '',
        rawMaterialHolding: 350000,
        wipHolding: 200000,
        finishedGoodsHolding: 300000,
        debtors: 750000,
        cashBalance: 200000,
        creditors: 400000,
        otherCurrentLiabilities: 100000,
        safetyMarginPct: 10,
        simulator: { reduceInvPct: 15, reduceDsoPct: 20, extendDpoPct: 10 }
      }
    },

    indian_sme: {
      id: 'indian_sme',
      name: 'Indian SME Venture (SuryaEco Packaging)',
      subtitle: 'Sustainable Indian SME case using Section 115BAA 25.17% tax, CAPM equity & green term loan',
      currency: 'INR',
      wacc: {
        globalTaxRate: 25.17,
        weightBasis: 'market',
        sources: [
          {
            id: 'sme_1',
            name: 'Promoter & Angel Equity (CAPM)',
            type: 'equity_capm',
            userCategory: 'equity',
            bookValue: 4000000,
            marketValue: 5500000,
            overrideTaxRate: '',
            params: {
              riskFreeRate: 7.1,
              beta: 1.2,
              marketReturn: 14.1,
              capmInputMode: 'rm'
            }
          },
          {
            id: 'sme_2',
            name: 'Ploughed-Back Reserves (Retained Earnings)',
            type: 'retained_earnings',
            userCategory: 'equity',
            bookValue: 1200000,
            marketValue: 1200000,
            overrideTaxRate: '',
            params: {
              marketPrice: 150,
              dividend: 10.5,
              dividendType: 'D0',
              growthRate: 7,
              personalTaxRate: 0,
              brokerageRate: 0
            }
          },
          {
            id: 'sme_3',
            name: '9.5% Irredeemable Preference Shares',
            type: 'pref_irredeemable',
            userCategory: 'preference',
            bookValue: 800000,
            marketValue: 800000,
            overrideTaxRate: '',
            params: {
              faceValue: 100,
              dividendRate: 9.5,
              issuePrice: 100,
              flotationValue: 1.5,
              flotationMode: 'percent'
            }
          },
          {
            id: 'sme_4',
            name: 'SIDBI Green Energy Term Loan',
            type: 'debt_term_loan',
            userCategory: 'debt',
            bookValue: 3000000,
            marketValue: 3000000,
            overrideTaxRate: '',
            params: {
              interestRate: 9.6,
              processingFeePct: 1.0
            }
          }
        ]
      },
      capitalBudgeting: {
        projectName: 'Solar-Powered Biodegradable Packaging Unit',
        initialInvestment: 4500000,
        projectLife: 6,
        discountRate: 12.58,
        salvageValue: 450000,
        includeSalvageInCF: true,
        patMode: 'derived',
        maxPayback: 4.0,
        minArr: 16,
        cashFlows: [950000, 1180000, 1350000, 1420000, 1480000, 1500000],
        manualPats: [275000, 505000, 675000, 745000, 805000, 825000]
      },
      workingCapital: {
        daysInYear: 365,
        productionCost: 7200000,
        creditSales: 10800000,
        rmConsumed: 4500000,
        creditPurchases: 4500000,
        rawMaterialHolding: 520000,
        wipHolding: 380000,
        finishedGoodsHolding: 540000,
        debtors: 1720000,
        cashBalance: 350000,
        creditors: 480000,
        otherCurrentLiabilities: 220000,
        safetyMarginPct: 10,
        simulator: { reduceInvPct: 20, reduceDsoPct: 25, extendDpoPct: 15 }
      }
    },

    stress_reject: {
      id: 'stress_reject',
      name: 'Stress Test (Unfeasible / High-Risk Case)',
      subtitle: 'Demonstrates REJECT verdict (NPV < 0, IRR < WACC) and stretched liquidity alerts',
      currency: 'INR',
      wacc: {
        globalTaxRate: 25,
        weightBasis: 'book',
        sources: [
          {
            id: 'st_1',
            name: 'High-Beta Equity Shares (CAPM)',
            type: 'equity_capm',
            userCategory: 'equity',
            bookValue: 4000000,
            marketValue: 4000000,
            overrideTaxRate: '',
            params: {
              riskFreeRate: 7.5,
              beta: 1.8,
              marketReturn: 15.5,
              capmInputMode: 'rm'
            }
          },
          {
            id: 'st_2',
            name: '13.5% High-Yield Debentures',
            type: 'debt_irredeemable',
            userCategory: 'debt',
            bookValue: 6000000,
            marketValue: 6000000,
            overrideTaxRate: '',
            params: {
              faceValue: 1000,
              couponRate: 13.5,
              issuePrice: 940,
              flotationValue: 3,
              flotationMode: 'percent'
            }
          }
        ]
      },
      capitalBudgeting: {
        projectName: 'Legacy Machinery Overhaul (Low Margin)',
        initialInvestment: 3000000,
        projectLife: 5,
        discountRate: 15.42,
        salvageValue: 100000,
        includeSalvageInCF: true,
        patMode: 'derived',
        maxPayback: 3.5,
        minArr: 18,
        cashFlows: [600000, 650000, 700000, 680000, 620000],
        manualPats: [20000, 70000, 120000, 100000, 40000]
      },
      workingCapital: {
        daysInYear: 365,
        productionCost: 5000000,
        creditSales: 6200000,
        rmConsumed: '',
        creditPurchases: '',
        rawMaterialHolding: 620000,
        wipHolding: 450000,
        finishedGoodsHolding: 580000,
        debtors: 1280000,
        cashBalance: 90000,
        creditors: 1950000,
        otherCurrentLiabilities: 780000,
        safetyMarginPct: 10,
        simulator: { reduceInvPct: 25, reduceDsoPct: 30, extendDpoPct: 0 }
      }
    },

    live_demo_classify: {
      id: 'live_demo_classify',
      name: 'Faculty Live-Test Sandbox (Unclassified)',
      subtitle: 'Starts with unclassified sources to showcase interactive classification validation live',
      currency: 'INR',
      wacc: {
        globalTaxRate: 30,
        weightBasis: 'book',
        sources: [
          {
            id: 'live_1',
            name: 'Equity Shares (DDM)',
            type: 'equity_ddm',
            userCategory: '',
            bookValue: 6000000,
            marketValue: '',
            overrideTaxRate: '',
            params: {
              marketPrice: 120,
              dividend: 12,
              dividendType: 'D1',
              growthRate: 6,
              flotationValue: 0,
              flotationMode: 'percent'
            }
          },
          {
            id: 'live_2',
            name: '9% Redeemable Preference Shares',
            type: 'pref_redeemable',
            userCategory: '',
            bookValue: 1000000,
            marketValue: '',
            overrideTaxRate: '',
            params: {
              faceValue: 100,
              dividendRate: 9,
              issuePrice: 100,
              redemptionValue: 100,
              maturityYears: 5,
              flotationValue: 2,
              flotationMode: 'percent'
            }
          },
          {
            id: 'live_3',
            name: '10% Bank Term Loan',
            type: 'debt_term_loan',
            userCategory: '',
            bookValue: 3000000,
            marketValue: '',
            overrideTaxRate: '',
            params: {
              interestRate: 10,
              processingFeePct: 0
            }
          }
        ]
      },
      capitalBudgeting: {
        projectName: 'Faculty Test Case Project',
        initialInvestment: 1000000,
        projectLife: 4,
        discountRate: 12,
        salvageValue: 0,
        includeSalvageInCF: true,
        patMode: 'derived',
        maxPayback: 3,
        minArr: 15,
        cashFlows: [350000, 350000, 350000, 350000],
        manualPats: [100000, 100000, 100000, 100000]
      },
      workingCapital: {
        daysInYear: 365,
        productionCost: 3650000,
        creditSales: 7300000,
        rmConsumed: '',
        creditPurchases: '',
        rawMaterialHolding: 300000,
        wipHolding: 150000,
        finishedGoodsHolding: 250000,
        debtors: 900000,
        cashBalance: 150000,
        creditors: 350000,
        otherCurrentLiabilities: 100000,
        safetyMarginPct: 5,
        simulator: { reduceInvPct: 10, reduceDsoPct: 15, extendDpoPct: 10 }
      }
    }
  };

  const VIVA_QA = [
    {
      topic: 'Cost of Capital (WACC)',
      questions: [
        {
          q: 'Why is interest on debt tax-adjusted while preference and equity dividends are not?',
          a: 'Interest is a tax-deductible operating/financing expense under corporate tax law, creating an Interest Tax Shield equal to I × T. Dividends on equity and preference shares are paid out of post-tax profits (PAT), so they offer no tax shield.'
        },
        {
          q: 'Why does Retained Earnings have a cost even though no cash dividend is newly issued?',
          a: 'Retained earnings carry an opportunity cost — shareholders could have invested those funds elsewhere at the firm’s cost of equity (Ke). It is slightly cheaper than new equity only because it avoids flotation/issue costs (and optionally personal tax/brokerage).'
        },
        {
          q: 'Market Value weights vs Book Value weights — which is preferred theoretically?',
          a: 'Market Value weights are preferred in financial theory because they reflect current economic opportunity costs and actual proportions at which investors value the firm’s securities today. Book Value weights are simpler and less volatile, so this dashboard lets you compare both instantly.'
        },
        {
          q: 'What is the difference between D₀ and D₁ in the Gordon Growth Model?',
          a: 'D₀ is the dividend just paid, whereas D₁ = D₀(1 + g) is the expected dividend next year. Using D₀ directly without multiplying by (1 + g) understates Cost of Equity.'
        }
      ]
    },
    {
      topic: 'Capital Budgeting',
      questions: [
        {
          q: 'Why does NPV take precedence when NPV and IRR or Payback conflict?',
          a: 'NPV directly measures absolute shareholder wealth created in today’s currency and assumes reinvestment at the realistic Cost of Capital (WACC). IRR assumes reinvestment at IRR itself and can break down with mutually exclusive projects of different scales or multiple sign changes.'
        },
        {
          q: 'What is the main limitation of Payback Period and ARR?',
          a: 'Simple Payback ignores both the Time Value of Money (TVM) and all cash flows occurring after the payback cutoff. ARR relies on accounting profits (affected by depreciation methods) rather than actual cash flows and also ignores TVM.'
        },
        {
          q: 'When can multiple IRRs occur, and how does this dashboard handle it?',
          a: 'By Descartes’ Rule of Signs, if net cash flows change sign more than once (e.g., large decommissioning cost in the final year), multiple real IRRs may exist. Our engine counts sign changes, alerts the user, and provides MIRR (Modified IRR) alongside NPV.'
        },
        {
          q: 'How are Profitability Index (PI) and NPV mathematically linked?',
          a: 'PI = PV(Inflows) / Initial Investment = 1 + (NPV / Initial Investment). Therefore, whenever NPV > 0, PI is strictly > 1.00. PI is especially useful under capital rationing to rank projects per rupee invested.'
        }
      ]
    },
    {
      topic: 'Working Capital Management',
      questions: [
        {
          q: 'What is the difference between Gross Operating Cycle and Net Operating Cycle (CCC)?',
          a: 'Gross Operating Cycle = Inventory Holding Period (RM + WIP + FG) + Debtors Collection Period. Subtracting the Creditors Payment Period gives the Net Operating Cycle (Cash Conversion Cycle), which is the exact number of days cash is tied up and must be financed.'
        },
        {
          q: 'Can the Cash Conversion Cycle be negative? Is that good or bad?',
          a: 'Yes! When Creditors Payment Period exceeds Gross Operating Cycle (as in supermarkets like DMart or e-commerce platforms like Amazon), the firm collects cash from customers before paying suppliers, creating interest-free supplier financing — provided supplier relationships and short-term liquidity stay healthy.'
        },
        {
          q: 'Explain the risk-return trade-off in Working Capital Management.',
          a: 'Holding high inventory and generous receivables maximizes liquidity and prevents stockouts (conservative policy), but locks up capital and lowers ROCE. Holding minimal current assets boosts profitability (aggressive policy), but raises stockout and liquidity-crunch risk.'
        }
      ]
    }
  ];

  const ESG_PILLARS = [
    {
      pillar: 'Sustainable Financing (Lowering WACC)',
      tag: 'Green Capital Structure',
      points: [
        'Tap Green Bonds, Sustainability-Linked Loans (SLLs), and SIDBI/IREDA green credit lines (typically 50–100 bps lower interest rate) to reduce after-tax Cost of Debt (Kd).',
        'Strong ESG governance and transparent disclosures lower perceived systematic risk (Beta β), reducing Cost of Equity (Ke) over time.',
        'Maintain prudent Debt-to-Equity leverage to preserve long-term resilience and credit ratings.'
      ]
    },
    {
      pillar: 'Responsible CapEx (Enhancing Long-Term NPV)',
      tag: 'Green Capital Budgeting',
      points: [
        'Incorporate internal carbon pricing and energy-efficiency savings (rooftop solar, waste-heat recovery, LED/VFD motors) into CapEx cash flow projections.',
        'Evaluate regulatory & climate transition risks alongside payback so projects remain profitable across tightening environmental norms.',
        'Prioritize circular asset lifecycle design (higher salvage/recycling value at end of project life).'
      ]
    },
    {
      pillar: 'Ethical & Circular Working Capital',
      tag: 'Responsible Operations',
      points: [
        'Lean & JIT inventory cuts warehousing energy footprint, packaging waste, and spoilage/obsolescence simultaneously.',
        'Honor fair supplier terms — in India, paying MSME suppliers within the statutory 45-day window under Section 43B(h) protects small vendors AND preserves income-tax deductions.',
        'Adopt digital paperless invoicing, e-way bills, and TReDS receivables factoring to cut both DSO and administrative carbon footprint.'
      ]
    }
  ];

  global.FinPresets = {
    PRESETS,
    VIVA_QA,
    ESG_PILLARS
  };
})(typeof window !== 'undefined' ? window : globalThis);
