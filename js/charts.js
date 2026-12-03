/**
 * FinPulse — Dependency-Free Responsive SVG Charting Engine
 * Works 100% offline with crisp vector rendering, theme CSS variables, and hover tooltips.
 */
(function (global) {
  'use strict';

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtPct(v, dec = 2) {
    return Number.isFinite(v) ? `${v.toFixed(dec)}%` : 'N/A';
  }

  function compactNum(val, symbol) {
    if (!Number.isFinite(val)) return 'N/A';
    const sign = val < 0 ? '-' : '';
    const abs = Math.abs(val);
    if (symbol === '₹') {
      if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)}Cr`;
      if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)}L`;
      if (abs >= 1e3) return `${sign}₹${(abs / 1e3).toFixed(1)}K`;
      return `${sign}₹${abs.toFixed(0)}`;
    }
    if (abs >= 1e9) return `${sign}${symbol}${(abs / 1e9).toFixed(2)}B`;
    if (abs >= 1e6) return `${sign}${symbol}${(abs / 1e6).toFixed(2)}M`;
    if (abs >= 1e3) return `${sign}${symbol}${(abs / 1e3).toFixed(1)}K`;
    return `${sign}${symbol}${abs.toFixed(0)}`;
  }

  /* -------------------------------------------------------------------------
   * 1. Capital Structure Donut Chart (Tab 1)
   * ------------------------------------------------------------------------- */
  function renderCapitalDonut(container, waccResult, fmtCurrency) {
    if (!container) return;
    if (!waccResult || !waccResult.valid || waccResult.totalCapital <= 0) {
      container.innerHTML = `<div class="chart-empty">Enter valid &amp; properly classified capital sources to visualize capital structure.</div>`;
      return;
    }

    const slices = [
      { key: 'equity', label: 'Equity', color: '#059669', data: waccResult.categories.equity },
      { key: 'preference', label: 'Preference', color: '#d97706', data: waccResult.categories.preference },
      { key: 'debt', label: 'Debt', color: '#0284c7', data: waccResult.categories.debt }
    ].filter((s) => s.data.totalAmount > 0);

    const cx = 100;
    const cy = 100;
    const r = 72;
    const strokeWidth = 26;
    const circumference = 2 * Math.PI * r;

    let offsetAcc = 0;
    const circles = slices.map((s) => {
      const frac = s.data.weight;
      const dashLen = Math.max(0, frac * circumference);
      const gapLen = Math.max(0, circumference - dashLen);
      const dashOffset = -offsetAcc;
      offsetAcc += dashLen;
      return `
        <circle
          cx="${cx}" cy="${cy}" r="${r}"
          fill="none"
          stroke="${s.color}"
          stroke-width="${strokeWidth}"
          stroke-dasharray="${dashLen.toFixed(2)} ${gapLen.toFixed(2)}"
          stroke-dashoffset="${dashOffset.toFixed(2)}"
          transform="rotate(-90 ${cx} ${cy})"
          class="donut-seg"
        >
          <title>${esc(s.label)}: ${(frac * 100).toFixed(2)}% (${fmtCurrency(s.data.totalAmount)}) | Effective Cost: ${fmtPct(s.data.effectiveCost)}</title>
        </circle>
      `;
    }).join('');

    const legend = slices.map((s) => `
      <div class="chart-legend-row">
        <div class="legend-left">
          <span class="legend-dot" style="background:${s.color}"></span>
          <div>
            <div class="legend-name">${esc(s.label)}</div>
            <div class="legend-sub">${fmtCurrency(s.data.totalAmount)}</div>
          </div>
        </div>
        <div class="legend-right">
          <div class="legend-val">${(s.data.weight * 100).toFixed(1)}%</div>
          <div class="legend-sub">Cost ${fmtPct(s.data.effectiveCost)}</div>
        </div>
      </div>
    `).join('');

    container.innerHTML = `
      <div class="donut-layout">
        <svg viewBox="0 0 200 200" class="donut-svg" role="img" aria-label="Capital structure donut chart">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--surface-muted)" stroke-width="${strokeWidth}"></circle>
          ${circles}
          <text x="${cx}" y="${cy - 8}" text-anchor="middle" class="donut-center-label">WACC</text>
          <text x="${cx}" y="${cy + 16}" text-anchor="middle" class="donut-center-val">${fmtPct(waccResult.wacc)}</text>
        </svg>
        <div class="chart-legend">${legend}</div>
      </div>
    `;
  }

  /* -------------------------------------------------------------------------
   * 2. Source-Level Cost & Weighted Contribution Bars (Tab 1)
   * ------------------------------------------------------------------------- */
  function renderWaccContributionBars(container, waccResult) {
    if (!container) return;
    if (!waccResult || !waccResult.valid) {
      container.innerHTML = `<div class="chart-empty">Fix source inputs or classifications to view cost contributions.</div>`;
      return;
    }

    const colorMap = { equity: '#059669', preference: '#d97706', debt: '#0284c7' };
    const maxCost = Math.max(10, ...waccResult.rows.map((r) => (Number.isFinite(r.afterTaxCost) ? r.afterTaxCost : 0)));

    const barsHtml = waccResult.rows.map((row) => {
      const col = colorMap[row.expectedCategory] || '#475569';
      const costPct = Number.isFinite(row.afterTaxCost) ? row.afterTaxCost : 0;
      const contribPct = Number.isFinite(row.weightedCost) ? row.weightedCost : 0;
      const costWidth = Math.max(0, Math.min(100, (costPct / maxCost) * 100));
      const contribWidth = Math.max(0, Math.min(100, (contribPct / maxCost) * 100));

      return `
        <div class="hbar-item">
          <div class="hbar-head">
            <span class="hbar-title">
              <span class="legend-dot" style="background:${col}"></span>
              ${esc(row.name)}
            </span>
            <span class="hbar-meta">
              Cost <strong>${fmtPct(costPct)}</strong> &middot; Weight ${fmtPct(row.weightPct, 1)} &middot; WACC Share <strong style="color:${col}">+${fmtPct(contribPct)}</strong>
            </span>
          </div>
          <div class="hbar-track" title="Full bar = After-tax component cost (${fmtPct(costPct)}); Solid segment = Weighted WACC contribution (${fmtPct(contribPct)})">
            <div class="hbar-fill-light" style="width:${costWidth.toFixed(1)}%; background:${col}28; border-right: 2px solid ${col};"></div>
            <div class="hbar-fill-solid" style="width:${contribWidth.toFixed(1)}%; background:${col};"></div>
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div class="hbar-list">
        ${barsHtml}
        <div class="hbar-footnote">
          <span><i class="swatch-solid"></i> Solid bar = Weighted WACC contribution</span>
          <span><i class="swatch-light"></i> Shaded extent = Standalone after-tax component cost</span>
        </div>
      </div>
    `;
  }

  /* -------------------------------------------------------------------------
   * 3. NPV Profile Chart (NPV vs Discount Rate with IRR marker) (Tab 2)
   * ------------------------------------------------------------------------- */
  function renderNpvProfileChart(container, cbResult, fmtCurrency, currencySymbol) {
    if (!container) return;
    if (!cbResult || !cbResult.valid || !cbResult.npvProfile || cbResult.npvProfile.length < 2) {
      container.innerHTML = `<div class="chart-empty">Provide valid investment and cash flows to plot the NPV profile.</div>`;
      return;
    }

    const pts = cbResult.npvProfile;
    const W = 540;
    const H = 250;
    const pad = { top: 24, right: 24, bottom: 38, left: 72 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const maxRate = pts[pts.length - 1].ratePct;
    const npvs = pts.map((p) => p.npv).filter(Number.isFinite);
    let minY = Math.min(0, ...npvs);
    let maxY = Math.max(0, ...npvs);
    if (Math.abs(maxY - minY) < 1) {
      minY -= 100;
      maxY += 100;
    }
    const yMargin = (maxY - minY) * 0.12;
    minY -= yMargin;
    maxY += yMargin;

    const xOf = (r) => pad.left + (r / maxRate) * plotW;
    const yOf = (v) => pad.top + ((maxY - v) / (maxY - minY)) * plotH;
    const zeroY = yOf(0);

    // Path for curve
    const linePath = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.ratePct).toFixed(1)} ${yOf(p.npv).toFixed(1)}`).join(' ');

    // Y gridlines (5 ticks)
    let gridLines = '';
    for (let i = 0; i <= 4; i++) {
      const val = minY + ((maxY - minY) * i) / 4;
      const y = yOf(val);
      gridLines += `
        <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${W - pad.right}" y2="${y.toFixed(1)}" class="svg-grid" />
        <text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="svg-axis-label">${esc(compactNum(val, currencySymbol))}</text>
      `;
    }

    // X ticks
    let xTicks = '';
    for (let i = 0; i <= 5; i++) {
      const rVal = (maxRate * i) / 5;
      const x = xOf(rVal);
      xTicks += `
        <line x1="${x.toFixed(1)}" y1="${pad.top}" x2="${x.toFixed(1)}" y2="${H - pad.bottom}" class="svg-grid-v" />
        <text x="${x.toFixed(1)}" y="${H - pad.bottom + 16}" text-anchor="middle" class="svg-axis-label">${rVal.toFixed(0)}%</text>
      `;
    }

    // Current Discount Rate marker
    const curRate = cbResult.inputs.discountRatePct;
    const curNpv = cbResult.metrics.npv;
    const curMarker = curRate >= 0 && curRate <= maxRate ? `
      <line x1="${xOf(curRate).toFixed(1)}" y1="${zeroY.toFixed(1)}" x2="${xOf(curRate).toFixed(1)}" y2="${yOf(curNpv).toFixed(1)}" stroke="${curNpv >= 0 ? '#059669' : '#dc2626'}" stroke-width="2" stroke-dasharray="4 3" />
      <circle cx="${xOf(curRate).toFixed(1)}" cy="${yOf(curNpv).toFixed(1)}" r="5.5" fill="${curNpv >= 0 ? '#059669' : '#dc2626'}" stroke="#ffffff" stroke-width="2">
        <title>Current Discount Rate (${curRate.toFixed(2)}%): NPV = ${fmtCurrency(curNpv)}</title>
      </circle>
      <text x="${Math.min(W - 88, Math.max(pad.left + 8, xOf(curRate) + 8)).toFixed(1)}" y="${Math.max(pad.top + 14, yOf(curNpv) - 8).toFixed(1)}" class="svg-callout" fill="${curNpv >= 0 ? '#059669' : '#dc2626'}">
        r=${curRate.toFixed(1)}%
      </text>
    ` : '';

    // IRR marker (where curve crosses 0)
    const irrPct = cbResult.metrics.irrPct;
    const irrMarker = Number.isFinite(irrPct) && irrPct >= 0 && irrPct <= maxRate ? `
      <circle cx="${xOf(irrPct).toFixed(1)}" cy="${zeroY.toFixed(1)}" r="5.5" fill="#4f46e5" stroke="#ffffff" stroke-width="2">
        <title>Internal Rate of Return (IRR): ${irrPct.toFixed(2)}% (NPV = 0)</title>
      </circle>
      <text x="${Math.min(W - 88, Math.max(pad.left + 8, xOf(irrPct) + 10)).toFixed(1)}" y="${Math.min(H - pad.bottom - 6, zeroY + 18).toFixed(1)}" class="svg-callout" fill="#4f46e5">
        IRR=${irrPct.toFixed(2)}%
      </text>
    ` : '';

    container.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="NPV Profile Chart">
        ${gridLines}
        ${xTicks}
        <line x1="${pad.left}" y1="${zeroY.toFixed(1)}" x2="${W - pad.right}" y2="${zeroY.toFixed(1)}" class="svg-zero-line" />
        <path d="${linePath}" fill="none" stroke="#0284c7" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" />
        ${curMarker}
        ${irrMarker}
        <text x="${pad.left + plotW / 2}" y="${H - 4}" text-anchor="middle" class="svg-axis-title">Discount Rate (%)</text>
      </svg>
    `;
  }

  /* -------------------------------------------------------------------------
   * 4. Cumulative Cash Flow & Payback Recovery Chart (Tab 2)
   * ------------------------------------------------------------------------- */
  function renderCashFlowTimelineChart(container, cbResult, fmtCurrency, currencySymbol) {
    if (!container) return;
    if (!cbResult || !cbResult.valid) {
      container.innerHTML = `<div class="chart-empty">Enter cash flows to visualize payback and discounted recovery.</div>`;
      return;
    }

    const W = 540;
    const H = 250;
    const pad = { top: 24, right: 20, bottom: 38, left: 72 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const I0 = cbResult.inputs.initialInvestment;
    const points = [
      { year: 0, cumCF: -I0, cumPV: -I0, cf: -I0, pv: -I0 },
      ...cbResult.schedule.map((s) => ({
        year: s.year,
        cumCF: s.cumCF,
        cumPV: s.cumPV,
        cf: s.totalCF,
        pv: s.pv
      }))
    ];

    const allVals = points.flatMap((p) => [p.cumCF, p.cumPV, 0]);
    let minY = Math.min(...allVals);
    let maxY = Math.max(...allVals);
    if (Math.abs(maxY - minY) < 1) {
      minY -= 100;
      maxY += 100;
    }
    const yMargin = (maxY - minY) * 0.12;
    minY -= yMargin;
    maxY += yMargin;

    const maxYear = points.length - 1;
    const xOf = (yr) => pad.left + (yr / maxYear) * plotW;
    const yOf = (v) => pad.top + ((maxY - v) / (maxY - minY)) * plotH;
    const zeroY = yOf(0);

    let gridLines = '';
    for (let i = 0; i <= 4; i++) {
      const val = minY + ((maxY - minY) * i) / 4;
      const y = yOf(val);
      gridLines += `
        <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${W - pad.right}" y2="${y.toFixed(1)}" class="svg-grid" />
        <text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="svg-axis-label">${esc(compactNum(val, currencySymbol))}</text>
      `;
    }

    const xLabels = points.map((p) => `
      <text x="${xOf(p.year).toFixed(1)}" y="${H - pad.bottom + 16}" text-anchor="middle" class="svg-axis-label">Y${p.year}</text>
    `).join('');

    const pathCumCF = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.year).toFixed(1)} ${yOf(p.cumCF).toFixed(1)}`).join(' ');
    const pathCumPV = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.year).toFixed(1)} ${yOf(p.cumPV).toFixed(1)}`).join(' ');

    const dotsCF = points.map((p) => `
      <circle cx="${xOf(p.year).toFixed(1)}" cy="${yOf(p.cumCF).toFixed(1)}" r="3.8" fill="#059669" stroke="#ffffff" stroke-width="1.5">
        <title>Year ${p.year} — Cumulative Nominal CF: ${fmtCurrency(p.cumCF)}</title>
      </circle>
    `).join('');

    const dotsPV = points.map((p) => `
      <circle cx="${xOf(p.year).toFixed(1)}" cy="${yOf(p.cumPV).toFixed(1)}" r="3.8" fill="#0284c7" stroke="#ffffff" stroke-width="1.5">
        <title>Year ${p.year} — Cumulative Discounted PV: ${fmtCurrency(p.cumPV)}</title>
      </circle>
    `).join('');

    const pbp = cbResult.metrics.paybackYears;
    const dpbp = cbResult.metrics.discountedPaybackYears;
    const pbpPin = Number.isFinite(pbp) && pbp <= maxYear ? `
      <circle cx="${xOf(pbp).toFixed(1)}" cy="${zeroY.toFixed(1)}" r="5" fill="#059669" stroke="#fff" stroke-width="2">
        <title>Payback Period: ${pbp.toFixed(2)} years</title>
      </circle>
    ` : '';
    const dpbpPin = Number.isFinite(dpbp) && dpbp <= maxYear ? `
      <circle cx="${xOf(dpbp).toFixed(1)}" cy="${zeroY.toFixed(1)}" r="5" fill="#0284c7" stroke="#fff" stroke-width="2">
        <title>Discounted Payback Period: ${dpbp.toFixed(2)} years</title>
      </circle>
    ` : '';

    container.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="Cumulative Cash Flow Recovery Chart">
        ${gridLines}
        ${xLabels}
        <line x1="${pad.left}" y1="${zeroY.toFixed(1)}" x2="${W - pad.right}" y2="${zeroY.toFixed(1)}" class="svg-zero-line" />
        <text x="${pad.left + 6}" y="${(zeroY - 6).toFixed(1)}" text-anchor="start" class="svg-zero-tag">Break-even (0)</text>
        <path d="${pathCumCF}" fill="none" stroke="#059669" stroke-width="2.4" />
        <path d="${pathCumPV}" fill="none" stroke="#0284c7" stroke-width="2.4" stroke-dasharray="6 3" />
        ${dotsCF}
        ${dotsPV}
        ${pbpPin}
        ${dpbpPin}
      </svg>
      <div class="chart-inline-legend">
        <span><i class="line-swatch" style="background:#059669"></i> Cumulative Nominal CF (PBP: ${Number.isFinite(pbp) ? pbp.toFixed(2) + ' yrs' : 'N/R'})</span>
        <span><i class="line-swatch dashed" style="border-color:#0284c7"></i> Cumulative Present Value (DPBP: ${Number.isFinite(dpbp) ? dpbp.toFixed(2) + ' yrs' : 'N/R'})</span>
      </div>
    `;
  }

  /* -------------------------------------------------------------------------
   * 5. Working Capital Operating Cycle / CCC Timeline Diagram (Tab 3)
   * ------------------------------------------------------------------------- */
  function renderWorkingCapitalCycleChart(container, wcResult) {
    if (!container) return;
    if (!wcResult || !wcResult.valid) {
      container.innerHTML = `<div class="chart-empty">Enter valid operating &amp; balance inputs to map the Cash Conversion Cycle.</div>`;
      return;
    }

    const p = wcResult.periods;
    const maxDays = Math.max(10, p.grossOperatingCycle, p.creditorsPaymentPeriod);
    const pct = (d) => Math.max(0, Math.min(100, (d / maxDays) * 100));

    const rmW = pct(p.rmHoldingPeriod);
    const wipW = pct(p.wipConversionPeriod);
    const fgW = pct(p.fgHoldingPeriod);
    const dsoW = pct(p.debtorsCollectionPeriod);
    const dpoW = pct(p.creditorsPaymentPeriod);
    const cccPositive = p.netOperatingCycle >= 0;
    const cccW = pct(Math.abs(p.netOperatingCycle));

    container.innerHTML = `
      <div class="ccc-diagram">
        <div class="ccc-track-group">
          <div class="ccc-track-label">
            <span>Gross Operating Cycle (Inventory + Debtors)</span>
            <strong>${p.grossOperatingCycle.toFixed(1)} days</strong>
          </div>
          <div class="ccc-bar-track">
            <div class="ccc-seg seg-rm" style="width:${rmW.toFixed(2)}%" title="Raw Material Holding: ${p.rmHoldingPeriod.toFixed(1)} days">
              ${rmW > 9 ? `RM ${p.rmHoldingPeriod.toFixed(0)}d` : ''}
            </div>
            <div class="ccc-seg seg-wip" style="width:${wipW.toFixed(2)}%" title="WIP Conversion: ${p.wipConversionPeriod.toFixed(1)} days">
              ${wipW > 9 ? `WIP ${p.wipConversionPeriod.toFixed(0)}d` : ''}
            </div>
            <div class="ccc-seg seg-fg" style="width:${fgW.toFixed(2)}%" title="Finished Goods Holding: ${p.fgHoldingPeriod.toFixed(1)} days">
              ${fgW > 9 ? `FG ${p.fgHoldingPeriod.toFixed(0)}d` : ''}
            </div>
            <div class="ccc-seg seg-dso" style="width:${dsoW.toFixed(2)}%" title="Debtors Collection Period: ${p.debtorsCollectionPeriod.toFixed(1)} days">
              ${dsoW > 11 ? `Debtors ${p.debtorsCollectionPeriod.toFixed(0)}d` : ''}
            </div>
          </div>
        </div>

        <div class="ccc-track-group">
          <div class="ccc-track-label">
            <span>Supplier Credit (DPO) &amp; Net Cash Conversion Cycle (CCC)</span>
            <strong class="${cccPositive ? 'text-amber' : 'text-emerald'}">
              CCC = ${p.netOperatingCycle.toFixed(1)} days
            </strong>
          </div>
          <div class="ccc-bar-track">
            ${cccPositive ? `
              <div class="ccc-seg seg-dpo" style="width:${dpoW.toFixed(2)}%" title="Creditors Payment Period: ${p.creditorsPaymentPeriod.toFixed(1)} days">
                ${dpoW > 11 ? `Creditors ${p.creditorsPaymentPeriod.toFixed(0)}d` : ''}
              </div>
              <div class="ccc-seg seg-ccc" style="width:${cccW.toFixed(2)}%" title="Net Operating Cycle (Cash Gap to Finance): ${p.netOperatingCycle.toFixed(1)} days">
                ${cccW > 13 ? `Cash Gap ${p.netOperatingCycle.toFixed(1)}d` : ''}
              </div>
            ` : `
              <div class="ccc-seg seg-dpo" style="width:${pct(p.grossOperatingCycle).toFixed(2)}%" title="Supplier Credit covering full Operating Cycle">
                Covered by Suppliers (${p.grossOperatingCycle.toFixed(0)}d)
              </div>
              <div class="ccc-seg seg-surplus" style="width:${cccW.toFixed(2)}%" title="Negative CCC Cash Float Surplus: ${Math.abs(p.netOperatingCycle).toFixed(1)} days">
                Surplus ${Math.abs(p.netOperatingCycle).toFixed(1)}d
              </div>
            `}
          </div>
        </div>

        <div class="ccc-legend">
          <span><i class="legend-dot" style="background:#0ea5e9"></i> Raw Material (${p.rmHoldingPeriod.toFixed(1)}d)</span>
          <span><i class="legend-dot" style="background:#6366f1"></i> WIP (${p.wipConversionPeriod.toFixed(1)}d)</span>
          <span><i class="legend-dot" style="background:#8b5cf6"></i> Finished Goods (${p.fgHoldingPeriod.toFixed(1)}d)</span>
          <span><i class="legend-dot" style="background:#f59e0b"></i> Debtors (${p.debtorsCollectionPeriod.toFixed(1)}d)</span>
          <span><i class="legend-dot" style="background:#10b981"></i> Creditors (${p.creditorsPaymentPeriod.toFixed(1)}d)</span>
          <span><i class="legend-dot" style="background:${cccPositive ? '#dc2626' : '#059669'}"></i> ${cccPositive ? 'Financed Cash Gap' : 'Negative CCC Float'}</span>
        </div>
      </div>
    `;
  }

  /* -------------------------------------------------------------------------
   * 6. Current Assets vs Current Liabilities Breakdown (Tab 3)
   * ------------------------------------------------------------------------- */
  function renderWorkingCapitalBalanceChart(container, wcResult, fmtCurrency) {
    if (!container) return;
    if (!wcResult || !wcResult.valid) {
      container.innerHTML = `<div class="chart-empty">Enter working capital balances to compare Current Assets vs Liabilities.</div>`;
      return;
    }

    const b = wcResult.balances;
    const maxVal = Math.max(1, b.totalCurrentAssets, b.totalCurrentLiabilities);
    const caWidth = (b.totalCurrentAssets / maxVal) * 100;
    const clWidth = (b.totalCurrentLiabilities / maxVal) * 100;

    const caSafe = Math.max(1, b.totalCurrentAssets);
    const clSafe = Math.max(1, b.totalCurrentLiabilities);

    container.innerHTML = `
      <div class="wc-balance-bars">
        <div class="wc-bal-row">
          <div class="wc-bal-head">
            <span>Current Assets (CA)</span>
            <strong>${fmtCurrency(b.totalCurrentAssets)}</strong>
          </div>
          <div class="wc-bal-outer">
            <div class="wc-bal-stack" style="width:${caWidth.toFixed(1)}%">
              <div style="width:${((b.rawMaterialHolding / caSafe) * 100).toFixed(1)}%; background:#0ea5e9" title="Raw Material: ${fmtCurrency(b.rawMaterialHolding)}"></div>
              <div style="width:${((b.wipHolding / caSafe) * 100).toFixed(1)}%; background:#6366f1" title="WIP: ${fmtCurrency(b.wipHolding)}"></div>
              <div style="width:${((b.finishedGoodsHolding / caSafe) * 100).toFixed(1)}%; background:#8b5cf6" title="Finished Goods: ${fmtCurrency(b.finishedGoodsHolding)}"></div>
              <div style="width:${((b.debtors / caSafe) * 100).toFixed(1)}%; background:#f59e0b" title="Debtors: ${fmtCurrency(b.debtors)}"></div>
              <div style="width:${((b.cashBalance / caSafe) * 100).toFixed(1)}%; background:#10b981" title="Cash & Bank: ${fmtCurrency(b.cashBalance)}"></div>
            </div>
          </div>
        </div>

        <div class="wc-bal-row">
          <div class="wc-bal-head">
            <span>Current Liabilities (CL)</span>
            <strong>${fmtCurrency(b.totalCurrentLiabilities)}</strong>
          </div>
          <div class="wc-bal-outer">
            <div class="wc-bal-stack" style="width:${clWidth.toFixed(1)}%">
              <div style="width:${((b.creditors / clSafe) * 100).toFixed(1)}%; background:#ef4444" title="Unpaid Suppliers (Creditors): ${fmtCurrency(b.creditors)}"></div>
              <div style="width:${((b.otherCurrentLiabilities / clSafe) * 100).toFixed(1)}%; background:#f97316" title="Other Current Liabilities: ${fmtCurrency(b.otherCurrentLiabilities)}"></div>
            </div>
          </div>
        </div>

        <div class="wc-bal-summary">
          <span>Net Working Capital (CA − CL):</span>
          <strong class="${b.netWorkingCapital >= 0 ? 'text-emerald' : 'text-rose'}">${fmtCurrency(b.netWorkingCapital)}</strong>
        </div>
      </div>
    `;
  }

  global.FinCharts = {
    renderCapitalDonut,
    renderWaccContributionBars,
    renderNpvProfileChart,
    renderCashFlowTimelineChart,
    renderWorkingCapitalCycleChart,
    renderWorkingCapitalBalanceChart
  };
})(typeof window !== 'undefined' ? window : globalThis);
