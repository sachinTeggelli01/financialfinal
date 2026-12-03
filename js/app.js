/**
 * FinPulse — Interactive Dashboard Controller (FEDP Assignment 2)
 * Manages UI state, live validation, focus-preserving edits, charts,
 * cross-tab WACC sync, What-If simulation, and viva formula proofs.
 */
(function () {
  'use strict';

  const Engine = window.FinEngine;
  const Presets = window.FinPresets;
  const Charts = window.FinCharts;

  const CURRENCIES = {
    INR: { symbol: '₹', locale: 'en-IN', name: 'INR' },
    USD: { symbol: '$', locale: 'en-US', name: 'USD' },
    EUR: { symbol: '€', locale: 'en-IE', name: 'EUR' }
  };

  let state = {
    activeTab: 'wacc',
    presetId: 'fedp_standard',
    currency: 'INR',
    theme: 'light',
    wacc: null,
    cb: null,
    wc: null,
    results: {
      wacc: null,
      cb: null,
      wc: null
    }
  };

  let nextSourceUid = 100;

  /* =========================================================================
   * FORMATTING HELPERS
   * ========================================================================= */
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getCurrencyMeta() {
    return CURRENCIES[state.currency] || CURRENCIES.INR;
  }

  function fmtCurrency(val, decimals = 0) {
    if (!Engine.isFiniteNum(val)) return 'N/A';
    const c = getCurrencyMeta();
    const sign = val < 0 ? '-' : '';
    const abs = Math.abs(val);
    const formatted = abs.toLocaleString(c.locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
    return `${sign}${c.symbol}${formatted}`;
  }

  function fmtPct(val, dec = 2) {
    return Engine.isFiniteNum(val) ? `${val.toFixed(dec)}%` : 'N/A';
  }

  function fmtNum(val, dec = 2, suffix = '') {
    return Engine.isFiniteNum(val) ? `${val.toFixed(dec)}${suffix}` : 'N/A';
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function syncCurrencySymbolsInDOM() {
    const sym = getCurrencyMeta().symbol;
    document.querySelectorAll('.currency-sym').forEach((el) => {
      el.textContent = sym;
    });
  }

  /* =========================================================================
   * PRESET LOADING & GLOBAL NAVIGATION
   * ========================================================================= */
  function loadPreset(presetId) {
    const preset = Presets.PRESETS[presetId] || Presets.PRESETS.fedp_standard;
    state.presetId = preset.id;
    state.wacc = clone(preset.wacc);
    state.cb = clone(preset.capitalBudgeting);
    state.wc = clone(preset.workingCapital);

    document.getElementById('presetSelect').value = preset.id;
    document.getElementById('scenarioSubtitle').textContent = `${preset.name} — ${preset.subtitle}`;

    // Populate Tab 1 global fields
    document.getElementById('waccTaxRate').value = state.wacc.globalTaxRate;
    setSegmentedActive('[data-weight-basis]', 'weightBasis', state.wacc.weightBasis);
    renderCapitalSourcesList();

    // Populate Tab 2 fields
    populateCbStaticInputs();
    renderCashFlowInputs();

    // Populate Tab 3 fields
    populateWcStaticInputs();

    recalculateAll();
  }

  function setSegmentedActive(selector, datasetKey, activeValue) {
    document.querySelectorAll(selector).forEach((btn) => {
      btn.classList.toggle('active', String(btn.dataset[datasetKey]) === String(activeValue));
    });
  }

  function switchTab(tabId) {
    state.activeTab = tabId;
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const isActive = btn.dataset.tab === tabId;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `panel-${tabId}`);
    });
    if (tabId === 'summary') {
      renderSummaryTab();
    }
  }

  function recalculateAll() {
    syncCurrencySymbolsInDOM();
    recalculateWACC();
    recalculateCB();
    recalculateWC();
    renderSummaryTab();
  }

  /* =========================================================================
   * TAB 1: COST OF CAPITAL (WACC)
   * ========================================================================= */
  function renderSourceParamFields(source) {
    const p = source.params;
    const sym = getCurrencyMeta().symbol;

    if (source.type === 'equity_ddm') {
      return `
        <div class="field-row-3">
          <div class="field">
            <label>Market Price (P<sub>0</sub>)</label>
            <div class="input-with-prefix">
              <span class="prefix currency-sym">${sym}</span>
              <input type="number" step="0.01" data-param="marketPrice" value="${esc(p.marketPrice)}" />
            </div>
          </div>
          <div class="field">
            <label>Dividend (${p.dividendType === 'D0' ? 'D₀ Current' : 'D₁ Expected'})</label>
            <div class="input-with-mode">
              <input type="number" step="0.01" class="form-input" data-param="dividend" value="${esc(p.dividend)}" />
              <select class="form-select" data-param-select="dividendType" title="Dividend timing">
                <option value="D1" ${p.dividendType !== 'D0' ? 'selected' : ''}>D₁</option>
                <option value="D0" ${p.dividendType === 'D0' ? 'selected' : ''}>D₀</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label>Growth Rate (g %)</label>
            <div class="input-with-suffix">
              <input type="number" step="0.1" data-param="growthRate" value="${esc(p.growthRate)}" />
              <span class="suffix">%</span>
            </div>
          </div>
        </div>
        <div class="field-row-2 mt-sm">
          <div class="field">
            <label>Flotation Cost (Optional)</label>
            <div class="input-with-mode">
              <input type="number" step="0.1" min="0" class="form-input" data-param="flotationValue" value="${esc(p.flotationValue)}" />
              <select class="form-select" data-param-select="flotationMode">
                <option value="percent" ${p.flotationMode !== 'amount' ? 'selected' : ''}>%</option>
                <option value="amount" ${p.flotationMode === 'amount' ? 'selected' : ''}>${sym}</option>
              </select>
            </div>
          </div>
        </div>
      `;
    }

    if (source.type === 'equity_capm') {
      const isMrp = p.capmInputMode === 'mrp';
      return `
        <div class="field-row-3">
          <div class="field">
            <label>Risk-Free Rate (R<sub>f</sub>)</label>
            <div class="input-with-suffix">
              <input type="number" step="0.1" data-param="riskFreeRate" value="${esc(p.riskFreeRate)}" />
              <span class="suffix">%</span>
            </div>
          </div>
          <div class="field">
            <label>Equity Beta (&beta;)</label>
            <input type="number" step="0.05" class="form-input" data-param="beta" value="${esc(p.beta)}" />
          </div>
          <div class="field">
            <label>${isMrp ? 'Risk Premium (Rₘ−R_f)' : 'Market Return (Rₘ)'}</label>
            <div class="input-with-mode">
              <input type="number" step="0.1" class="form-input" data-param="marketReturn" value="${esc(p.marketReturn)}" />
              <select class="form-select" data-param-select="capmInputMode">
                <option value="rm" ${!isMrp ? 'selected' : ''}>Rₘ</option>
                <option value="mrp" ${isMrp ? 'selected' : ''}>MRP</option>
              </select>
            </div>
          </div>
        </div>
      `;
    }

    if (source.type === 'equity_ep') {
      return `
        <div class="field-row-3">
          <div class="field">
            <label>Expected EPS (E<sub>1</sub>)</label>
            <div class="input-with-prefix">
              <span class="prefix currency-sym">${sym}</span>
              <input type="number" step="0.01" data-param="eps" value="${esc(p.eps)}" />
            </div>
          </div>
          <div class="field">
            <label>Market Price (P<sub>0</sub>)</label>
            <div class="input-with-prefix">
              <span class="prefix currency-sym">${sym}</span>
              <input type="number" step="0.01" data-param="marketPrice" value="${esc(p.marketPrice)}" />
            </div>
          </div>
          <div class="field">
            <label>Flotation Cost</label>
            <div class="input-with-mode">
              <input type="number" step="0.1" min="0" class="form-input" data-param="flotationValue" value="${esc(p.flotationValue)}" />
              <select class="form-select" data-param-select="flotationMode">
                <option value="percent" ${p.flotationMode !== 'amount' ? 'selected' : ''}>%</option>
                <option value="amount" ${p.flotationMode === 'amount' ? 'selected' : ''}>${sym}</option>
              </select>
            </div>
          </div>
        </div>
      `;
    }

    if (source.type === 'retained_earnings') {
      return `
        <div class="field-row-3">
          <div class="field">
            <label>Market Price (P<sub>0</sub>)</label>
            <div class="input-with-prefix">
              <span class="prefix currency-sym">${sym}</span>
              <input type="number" step="0.01" data-param="marketPrice" value="${esc(p.marketPrice)}" />
            </div>
          </div>
          <div class="field">
            <label>Dividend (${p.dividendType === 'D0' ? 'D₀' : 'D₁'})</label>
            <div class="input-with-mode">
              <input type="number" step="0.01" class="form-input" data-param="dividend" value="${esc(p.dividend)}" />
              <select class="form-select" data-param-select="dividendType">
                <option value="D1" ${p.dividendType !== 'D0' ? 'selected' : ''}>D₁</option>
                <option value="D0" ${p.dividendType === 'D0' ? 'selected' : ''}>D₀</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label>Growth Rate (g %)</label>
            <div class="input-with-suffix">
              <input type="number" step="0.1" data-param="growthRate" value="${esc(p.growthRate)}" />
              <span class="suffix">%</span>
            </div>
          </div>
        </div>
        <div class="field-row-2 mt-sm">
          <div class="field">
            <label>Personal Tax (t<sub>p</sub> % optional)</label>
            <div class="input-with-suffix">
              <input type="number" step="0.1" min="0" data-param="personalTaxRate" value="${esc(p.personalTaxRate ?? 0)}" />
              <span class="suffix">%</span>
            </div>
          </div>
          <div class="field">
            <label>Brokerage (b % optional)</label>
            <div class="input-with-suffix">
              <input type="number" step="0.1" min="0" data-param="brokerageRate" value="${esc(p.brokerageRate ?? 0)}" />
              <span class="suffix">%</span>
            </div>
          </div>
        </div>
      `;
    }

    if (source.type === 'pref_irredeemable') {
      return `
        <div class="field-row-2">
          <div class="field">
            <label>Face Value (FV)</label>
            <div class="input-with-prefix">
              <span class="prefix currency-sym">${sym}</span>
              <input type="number" step="1" data-param="faceValue" value="${esc(p.faceValue)}" />
            </div>
          </div>
          <div class="field">
            <label>Pref. Dividend Rate (%)</label>
            <div class="input-with-suffix">
              <input type="number" step="0.1" data-param="dividendRate" value="${esc(p.dividendRate)}" />
              <span class="suffix">%</span>
            </div>
          </div>
        </div>
        <div class="field-row-2 mt-sm">
          <div class="field">
            <label>Issue Price (IP)</label>
            <div class="input-with-prefix">
              <span class="prefix currency-sym">${sym}</span>
              <input type="number" step="0.1" data-param="issuePrice" value="${esc(p.issuePrice)}" />
            </div>
          </div>
          <div class="field">
            <label>Flotation Cost</label>
            <div class="input-with-mode">
              <input type="number" step="0.1" min="0" class="form-input" data-param="flotationValue" value="${esc(p.flotationValue)}" />
              <select class="form-select" data-param-select="flotationMode">
                <option value="percent" ${p.flotationMode !== 'amount' ? 'selected' : ''}>%</option>
                <option value="amount" ${p.flotationMode === 'amount' ? 'selected' : ''}>${sym}</option>
              </select>
            </div>
          </div>
        </div>
      `;
    }

    if (source.type === 'pref_redeemable') {
      return `
        <div class="field-row-3">
          <div class="field">
            <label>Face Value (FV)</label>
            <div class="input-with-prefix">
              <span class="prefix currency-sym">${sym}</span>
              <input type="number" step="1" data-param="faceValue" value="${esc(p.faceValue)}" />
            </div>
          </div>
          <div class="field">
            <label>Dividend Rate (%)</label>
            <div class="input-with-suffix">
              <input type="number" step="0.1" data-param="dividendRate" value="${esc(p.dividendRate)}" />
              <span class="suffix">%</span>
            </div>
          </div>
          <div class="field">
            <label>Maturity (n yrs)</label>
            <input type="number" step="1" min="1" class="form-input" data-param="maturityYears" value="${esc(p.maturityYears)}" />
          </div>
        </div>
        <div class="field-row-3 mt-sm">
          <div class="field">
            <label>Issue Price (IP)</label>
            <div class="input-with-prefix">
              <span class="prefix currency-sym">${sym}</span>
              <input type="number" step="0.1" data-param="issuePrice" value="${esc(p.issuePrice)}" />
            </div>
          </div>
          <div class="field">
            <label>Redemption (RV)</label>
            <div class="input-with-prefix">
              <span class="prefix currency-sym">${sym}</span>
              <input type="number" step="0.1" data-param="redemptionValue" value="${esc(p.redemptionValue)}" />
            </div>
          </div>
          <div class="field">
            <label>Flotation Cost</label>
            <div class="input-with-mode">
              <input type="number" step="0.1" min="0" class="form-input" data-param="flotationValue" value="${esc(p.flotationValue)}" />
              <select class="form-select" data-param-select="flotationMode">
                <option value="percent" ${p.flotationMode !== 'amount' ? 'selected' : ''}>%</option>
                <option value="amount" ${p.flotationMode === 'amount' ? 'selected' : ''}>${sym}</option>
              </select>
            </div>
          </div>
        </div>
      `;
    }

    if (source.type === 'debt_irredeemable') {
      return `
        <div class="field-row-2">
          <div class="field">
            <label>Bond Face Value (FV)</label>
            <div class="input-with-prefix">
              <span class="prefix currency-sym">${sym}</span>
              <input type="number" step="10" data-param="faceValue" value="${esc(p.faceValue)}" />
            </div>
          </div>
          <div class="field">
            <label>Coupon / Interest Rate (%)</label>
            <div class="input-with-suffix">
              <input type="number" step="0.1" data-param="couponRate" value="${esc(p.couponRate)}" />
              <span class="suffix">%</span>
            </div>
          </div>
        </div>
        <div class="field-row-2 mt-sm">
          <div class="field">
            <label>Issue Price (IP)</label>
            <div class="input-with-prefix">
              <span class="prefix currency-sym">${sym}</span>
              <input type="number" step="1" data-param="issuePrice" value="${esc(p.issuePrice)}" />
            </div>
          </div>
          <div class="field">
            <label>Flotation / Issue Cost</label>
            <div class="input-with-mode">
              <input type="number" step="0.1" min="0" class="form-input" data-param="flotationValue" value="${esc(p.flotationValue)}" />
              <select class="form-select" data-param-select="flotationMode">
                <option value="percent" ${p.flotationMode !== 'amount' ? 'selected' : ''}>%</option>
                <option value="amount" ${p.flotationMode === 'amount' ? 'selected' : ''}>${sym}</option>
              </select>
            </div>
          </div>
        </div>
      `;
    }

    if (source.type === 'debt_redeemable') {
      return `
        <div class="field-row-3">
          <div class="field">
            <label>Face Value (FV)</label>
            <div class="input-with-prefix">
              <span class="prefix currency-sym">${sym}</span>
              <input type="number" step="10" data-param="faceValue" value="${esc(p.faceValue)}" />
            </div>
          </div>
          <div class="field">
            <label>Coupon Rate (%)</label>
            <div class="input-with-suffix">
              <input type="number" step="0.1" data-param="couponRate" value="${esc(p.couponRate)}" />
              <span class="suffix">%</span>
            </div>
          </div>
          <div class="field">
            <label>Maturity (n yrs)</label>
            <input type="number" step="1" min="1" class="form-input" data-param="maturityYears" value="${esc(p.maturityYears)}" />
          </div>
        </div>
        <div class="field-row-3 mt-sm">
          <div class="field">
            <label>Issue Price (IP)</label>
            <div class="input-with-prefix">
              <span class="prefix currency-sym">${sym}</span>
              <input type="number" step="1" data-param="issuePrice" value="${esc(p.issuePrice)}" />
            </div>
          </div>
          <div class="field">
            <label>Redemption (RV)</label>
            <div class="input-with-prefix">
              <span class="prefix currency-sym">${sym}</span>
              <input type="number" step="1" data-param="redemptionValue" value="${esc(p.redemptionValue)}" />
            </div>
          </div>
          <div class="field">
            <label>Flotation Cost</label>
            <div class="input-with-mode">
              <input type="number" step="0.1" min="0" class="form-input" data-param="flotationValue" value="${esc(p.flotationValue)}" />
              <select class="form-select" data-param-select="flotationMode">
                <option value="percent" ${p.flotationMode !== 'amount' ? 'selected' : ''}>%</option>
                <option value="amount" ${p.flotationMode === 'amount' ? 'selected' : ''}>${sym}</option>
              </select>
            </div>
          </div>
        </div>
      `;
    }

    // debt_term_loan
    return `
      <div class="field-row-2">
        <div class="field">
          <label>Annual Interest Rate (r %)</label>
          <div class="input-with-suffix">
            <input type="number" step="0.1" data-param="interestRate" value="${esc(p.interestRate)}" />
            <span class="suffix">%</span>
          </div>
        </div>
        <div class="field">
          <label>Upfront Processing Fee (%)</label>
          <div class="input-with-suffix">
            <input type="number" step="0.1" min="0" data-param="processingFeePct" value="${esc(p.processingFeePct ?? 0)}" />
            <span class="suffix">%</span>
          </div>
        </div>
      </div>
    `;
  }

  function renderCapitalSourcesList() {
    const container = document.getElementById('capitalSourcesList');
    const sym = getCurrencyMeta().symbol;
    document.getElementById('waccSourceCountChip').textContent = `${state.wacc.sources.length} source${state.wacc.sources.length === 1 ? '' : 's'}`;

    if (state.wacc.sources.length === 0) {
      container.innerHTML = `<div class="chart-empty">No capital sources added yet. Choose an instrument above and click <strong>+ Add Source</strong>.</div>`;
      return;
    }

    container.innerHTML = state.wacc.sources.map((src) => {
      const spec = Engine.CAPITAL_SOURCE_CATALOG[src.type];
      return `
        <div class="source-card" data-source-id="${esc(src.id)}">
          <div class="source-card-head">
            <input type="text" class="source-name-input" data-field="name" value="${esc(src.name)}" aria-label="Source name" />
            <span class="hint-chip">${esc(spec ? spec.label : src.type)}</span>
            <button type="button" class="btn-danger-ghost" data-action="remove-source" title="Remove this source">&times; Remove</button>
          </div>

          <div class="source-classify-bar">
            <div class="classify-select-wrap">
              <label>Classify Capital As:</label>
              <select class="classify-select" data-field="userCategory">
                <option value="" ${src.userCategory === '' ? 'selected' : ''}>-- Select Class --</option>
                <option value="equity" ${src.userCategory === 'equity' ? 'selected' : ''}>Equity</option>
                <option value="preference" ${src.userCategory === 'preference' ? 'selected' : ''}>Preference</option>
                <option value="debt" ${src.userCategory === 'debt' ? 'selected' : ''}>Debt</option>
              </select>
            </div>
            <div class="classify-status-slot"></div>
          </div>

          <div class="source-errors-slot"></div>

          <div class="field-row-2" style="margin-bottom: 10px;">
            <div class="field">
              <label>Book Value / Funds Raised</label>
              <div class="input-with-prefix">
                <span class="prefix currency-sym">${sym}</span>
                <input type="number" step="10000" min="0" data-field="bookValue" value="${esc(src.bookValue)}" />
              </div>
            </div>
            <div class="field">
              <label>Market Value <small>(blank = Book Value)</small></label>
              <div class="input-with-prefix">
                <span class="prefix currency-sym">${sym}</span>
                <input type="number" step="10000" min="0" data-field="marketValue" value="${esc(src.marketValue ?? '')}" placeholder="Matches Book Value" />
              </div>
            </div>
          </div>

          ${renderSourceParamFields(src)}

          <div class="source-card-footer">
            <span class="source-formula-mini" data-slot="formula"></span>
            <span class="source-cost-pill" data-slot="cost">Cost: --</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function updateSourceCardMeta(cardEl, row) {
    if (!cardEl || !row) return;
    cardEl.classList.remove('cat-equity', 'cat-preference', 'cat-debt', 'has-error');
    if (row.classificationValid) {
      cardEl.classList.add(`cat-${row.expectedCategory}`);
    }
    if (!row.valid) {
      cardEl.classList.add('has-error');
    }

    const statusSlot = cardEl.querySelector('.classify-status-slot');
    if (row.classificationValid) {
      statusSlot.innerHTML = `<span class="classify-badge ok-${row.expectedCategory}">&#10003; Verified ${esc(row.spec.categoryLabel)}</span>`;
    } else if (!row.userCategory) {
      statusSlot.innerHTML = `<span class="classify-badge bad">Classification Required</span>`;
    } else {
      statusSlot.innerHTML = `
        <span class="classify-badge bad">&#9888; Wrong Class</span>
        <button type="button" class="btn-fix" data-action="fix-class">Fix &rarr; ${esc(row.spec.categoryLabel)}</button>
      `;
    }

    const errSlot = cardEl.querySelector('.source-errors-slot');
    if (row.errors.length > 0) {
      errSlot.innerHTML = `<div class="source-errors">${row.errors.map((e) => `<div>&bull; ${esc(e)}</div>`).join('')}</div>`;
    } else {
      errSlot.innerHTML = '';
    }

    const formulaSlot = cardEl.querySelector('[data-slot="formula"]');
    const costSlot = cardEl.querySelector('[data-slot="cost"]');
    formulaSlot.textContent = row.formulaText || 'Complete inputs & classification';
    if (row.valid) {
      const preNote = row.spec.taxDeductible ? `Pre-tax ${fmtPct(row.preTaxCost)} &rarr; ` : '';
      costSlot.innerHTML = `${preNote}After-Tax Cost: <strong>${fmtPct(row.afterTaxCost)}</strong>`;
    } else {
      costSlot.textContent = 'Pending valid inputs';
    }
  }

  function recalculateWACC() {
    const res = Engine.calculateWACC(state.wacc.sources, state.wacc.globalTaxRate, state.wacc.weightBasis);
    state.results.wacc = res;

    // Update each source card's inline badges without disturbing active inputs
    res.rows.forEach((row) => {
      const cardEl = document.querySelector(`.source-card[data-source-id="${CSS.escape(row.id)}"]`);
      updateSourceCardMeta(cardEl, row);
    });

    // Global alerts
    const alertBox = document.getElementById('waccAlertContainer');
    const alerts = [];
    res.errors.forEach((e) => alerts.push(`<div class="alert alert-error"><strong>Validation:</strong> <span>${esc(e)}</span></div>`));
    res.warnings.forEach((w) => alerts.push(`<div class="alert alert-warning"><strong>Advisory:</strong> <span>${esc(w)}</span></div>`));
    alertBox.innerHTML = alerts.join('');

    // Tab pills & sync preview
    const pill = document.getElementById('tabPillWacc');
    const pullPreview = document.getElementById('pullWaccPreview');
    if (res.valid) {
      pill.textContent = fmtPct(res.wacc);
      pill.className = 'tab-pill pill-accept';
      pullPreview.textContent = fmtPct(res.wacc);
    } else {
      pill.textContent = 'Check Inputs';
      pill.className = 'tab-pill pill-error';
      pullPreview.textContent = 'N/A';
    }

    // KPI Cards
    document.getElementById('kpiWacc').textContent = res.valid ? fmtPct(res.wacc) : '--';
    document.getElementById('kpiWaccSub').textContent = res.totalCapital > 0
      ? `Total Capital (${res.weightBasis === 'market' ? 'MV' : 'BV'}): ${fmtCurrency(res.totalCapital)}`
      : 'Total Capital: --';

    const eq = res.categories.equity;
    const pr = res.categories.preference;
    const db = res.categories.debt;

    document.getElementById('kpiKe').textContent = res.valid && eq.count > 0 ? fmtPct(eq.effectiveCost) : 'Not Used';
    document.getElementById('kpiKeSub').textContent = eq.count > 0
      ? `Weight: ${fmtPct(eq.weight * 100, 1)} (${fmtCurrency(eq.totalAmount)})`
      : 'No equity sources';

    document.getElementById('kpiKp').textContent = res.valid && pr.count > 0 ? fmtPct(pr.effectiveCost) : 'Not Issued';
    document.getElementById('kpiKpSub').textContent = pr.count > 0
      ? `Weight: ${fmtPct(pr.weight * 100, 1)} (${fmtCurrency(pr.totalAmount)})`
      : 'Optional preference capital';

    document.getElementById('kpiKd').textContent = res.valid && db.count > 0 ? fmtPct(db.effectiveCost) : 'Not Used';
    document.getElementById('kpiKdSub').textContent = db.count > 0
      ? `Weight: ${fmtPct(db.weight * 100, 1)} (${fmtCurrency(db.totalAmount)})`
      : 'Unlevered (zero debt)';

    // Badges
    document.getElementById('waccDeRatioBadge').textContent = res.valid
      ? (Engine.isFiniteNum(res.debtToEquity) ? `Debt/Equity: ${res.debtToEquity.toFixed(2)}x` : 'All-Debt')
      : 'D/E: --';
    document.getElementById('waccTaxShieldBadge').textContent = res.valid && Engine.isFiniteNum(res.taxShieldBenefit)
      ? `Tax Shield Saves: ${res.taxShieldBenefit.toFixed(2)}%`
      : 'Tax Shield: --';
    document.getElementById('waccBasisBadge').textContent = res.weightBasis === 'market' ? 'Market Value Weights' : 'Book Value Weights';

    // Charts
    Charts.renderCapitalDonut(document.getElementById('waccDonutChart'), res, fmtCurrency);
    Charts.renderWaccContributionBars(document.getElementById('waccBarsChart'), res);

    // WACC Table
    const tbody = document.getElementById('waccTableBody');
    const tfoot = document.getElementById('waccTableFoot');
    if (res.rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-muted" style="text-align:center">No capital sources added.</td></tr>`;
      tfoot.innerHTML = '';
    } else {
      tbody.innerHTML = res.rows.map((r) => `
        <tr>
          <td><strong>${esc(r.name)}</strong></td>
          <td>${r.classificationValid
            ? `<span class="cat-pill ${r.expectedCategory}">${esc(r.spec.categoryLabel)}</span>`
            : `<span class="status-chip status-fail">Unverified</span>`}</td>
          <td class="num">${Engine.isFiniteNum(r.weightAmount) ? fmtCurrency(r.weightAmount) : '--'}</td>
          <td class="num">${Engine.isFiniteNum(r.weightPct) ? fmtPct(r.weightPct) : '--'}</td>
          <td class="num">${Engine.isFiniteNum(r.preTaxCost) ? fmtPct(r.preTaxCost) : '--'}</td>
          <td class="num"><strong>${Engine.isFiniteNum(r.afterTaxCost) ? fmtPct(r.afterTaxCost) : '--'}</strong></td>
          <td class="num"><strong>${Engine.isFiniteNum(r.weightedCost) ? fmtPct(r.weightedCost) : '--'}</strong></td>
        </tr>
      `).join('');

      tfoot.innerHTML = res.valid ? `
        <tr>
          <td colspan="2">Total / Weighted Average Cost of Capital (WACC)</td>
          <td class="num">${fmtCurrency(res.totalCapital)}</td>
          <td class="num">100.00%</td>
          <td class="num">${fmtPct(res.totalPreTaxWacc)}</td>
          <td class="num">&mdash;</td>
          <td class="num text-emerald">${fmtPct(res.wacc)}</td>
        </tr>
      ` : '';
    }

    // Formula Proof Drawer
    const proofEl = document.getElementById('waccFormulaProof');
    if (res.valid) {
      const componentProofs = res.rows.map((r) => `
        <div class="proof-item">
          <div class="proof-title">${esc(r.name)} (${esc(r.spec.categoryLabel)})</div>
          <div class="proof-formula">${esc(r.formulaText)}</div>
          <div class="proof-sub">${esc(r.substitutionText)}</div>
        </div>
      `).join('');

      const waccTerms = res.rows.map((r) => `(${r.weight.toFixed(4)} × ${r.afterTaxCost.toFixed(2)}%)`).join(' + ');
      proofEl.innerHTML = `
        ${componentProofs}
        <div class="proof-item">
          <div class="proof-title">Overall Weighted Average Cost of Capital (WACC)</div>
          <div class="proof-formula">WACC = Σ (wᵢ × Kᵢ) = WₑKₑ + WₚKₚ + W_dK_d</div>
          <div class="proof-sub">WACC = ${esc(waccTerms)} = ${res.wacc.toFixed(2)}%</div>
        </div>
      `;
    } else {
      proofEl.innerHTML = `<div class="text-muted">Resolve all classification and input errors above to generate the full calculation proof.</div>`;
    }
  }

  /* =========================================================================
   * TAB 2: CAPITAL BUDGETING
   * ========================================================================= */
  function populateCbStaticInputs() {
    const cb = state.cb;
    document.getElementById('cbProjectName').value = cb.projectName || '';
    document.getElementById('cbInitialInvestment').value = cb.initialInvestment;
    document.getElementById('cbDiscountRate').value = cb.discountRate;
    document.getElementById('cbProjectLife').value = cb.projectLife;
    document.getElementById('cbProjectLifeRange').value = Math.min(15, cb.projectLife);
    document.getElementById('cbProjectLifeLabel').textContent = `${cb.projectLife} Year${cb.projectLife === 1 ? '' : 's'}`;
    document.getElementById('cbSalvageValue').value = cb.salvageValue ?? 0;
    document.getElementById('cbIncludeSalvage').checked = cb.includeSalvageInCF !== false;
    document.getElementById('cbMaxPayback').value = cb.maxPayback ?? '';
    document.getElementById('cbMinArr').value = cb.minArr ?? '';
    setSegmentedActive('[data-pat-mode]', 'patMode', cb.patMode || 'derived');
  }

  function resizeCbArrays(newLife) {
    const life = Math.max(1, Math.min(20, Math.round(newLife)));
    state.cb.projectLife = life;
    const lastCf = state.cb.cashFlows.length > 0 ? state.cb.cashFlows[state.cb.cashFlows.length - 1] : 250000;
    const lastPat = state.cb.manualPats.length > 0 ? state.cb.manualPats[state.cb.manualPats.length - 1] : 100000;

    while (state.cb.cashFlows.length < life) state.cb.cashFlows.push(lastCf);
    while (state.cb.cashFlows.length > life) state.cb.cashFlows.pop();

    while (state.cb.manualPats.length < life) state.cb.manualPats.push(lastPat);
    while (state.cb.manualPats.length > life) state.cb.manualPats.pop();
  }

  function renderCashFlowInputs() {
    const container = document.getElementById('cbCashFlowInputs');
    const sym = getCurrencyMeta().symbol;
    const isManualPat = state.cb.patMode === 'manual';

    const header = `
      <div class="cf-row ${isManualPat ? 'with-pat' : ''} cf-header-row">
        <span>Period</span>
        <span>Annual Cash Flow (CFAT)</span>
        ${isManualPat ? '<span>Accounting PAT</span>' : ''}
      </div>
    `;

    const rows = state.cb.cashFlows.map((cf, idx) => `
      <div class="cf-row ${isManualPat ? 'with-pat' : ''}">
        <span class="cf-year-tag">Year ${idx + 1}</span>
        <div class="input-with-prefix">
          <span class="prefix currency-sym">${sym}</span>
          <input type="number" step="1000" data-cf-index="${idx}" value="${esc(cf)}" aria-label="Year ${idx + 1} Cash Flow" />
        </div>
        ${isManualPat ? `
          <div class="input-with-prefix">
            <span class="prefix currency-sym">${sym}</span>
            <input type="number" step="1000" data-pat-index="${idx}" value="${esc(state.cb.manualPats[idx] ?? 0)}" aria-label="Year ${idx + 1} PAT" />
          </div>
        ` : ''}
      </div>
    `).join('');

    container.innerHTML = header + rows;
  }

  function recalculateCB() {
    const res = Engine.calculateCapitalBudgeting(state.cb);
    state.results.cb = res;

    // Alerts
    const alertBox = document.getElementById('cbAlertContainer');
    const alerts = [];
    res.errors.forEach((e) => alerts.push(`<div class="alert alert-error"><strong>Validation:</strong> <span>${esc(e)}</span></div>`));
    res.warnings.forEach((w) => alerts.push(`<div class="alert alert-warning"><strong>Financial Note:</strong> <span>${esc(w)}</span></div>`));
    alertBox.innerHTML = alerts.join('');

    const verdictBanner = document.getElementById('cbVerdictBanner');
    const tabPill = document.getElementById('tabPillCb');

    if (!res.valid) {
      verdictBanner.className = 'verdict-banner verdict-neutral';
      document.getElementById('cbVerdictIcon').textContent = '!';
      document.getElementById('cbVerdictTitle').textContent = 'Fix Validation Errors to Evaluate Project';
      document.getElementById('cbVerdictSummary').textContent = 'One or more inputs are invalid or missing.';
      document.getElementById('cbVerdictDetails').innerHTML = '';
      tabPill.textContent = 'Error';
      tabPill.className = 'tab-pill pill-error';
      ['kpiNpv', 'kpiIrr', 'kpiPi', 'kpiPbp', 'kpiDpbp', 'kpiArr'].forEach((id) => {
        document.getElementById(id).textContent = '--';
      });
      document.getElementById('cbCriteriaBody').innerHTML = '';
      document.getElementById('cbScheduleBody').innerHTML = '';
      document.getElementById('cbScheduleFoot').innerHTML = '';
      Charts.renderNpvProfileChart(document.getElementById('cbNpvChart'), null, fmtCurrency, getCurrencyMeta().symbol);
      Charts.renderCashFlowTimelineChart(document.getElementById('cbRecoveryChart'), null, fmtCurrency, getCurrencyMeta().symbol);
      return;
    }

    const m = res.metrics;
    const v = res.verdict;

    // Verdict Banner
    verdictBanner.className = `verdict-banner verdict-${v.code}`;
    document.getElementById('cbVerdictIcon').innerHTML = v.code === 'accept' ? '&#10003;' : (v.code === 'conditional' ? '!' : '&times;');
    document.getElementById('cbVerdictTitle').textContent = v.title;
    document.getElementById('cbVerdictSummary').textContent = v.summary;
    document.getElementById('cbVerdictDetails').innerHTML = v.details.map((d) => `<li>${esc(d)}</li>`).join('');

    // Tab Pill
    tabPill.textContent = v.code === 'accept' ? 'ACCEPT' : (v.code === 'conditional' ? 'CAUTION' : 'REJECT');
    tabPill.className = `tab-pill pill-${v.code}`;

    // KPI Cards
    const npvEl = document.getElementById('kpiNpv');
    npvEl.textContent = fmtCurrency(m.npv, 0);
    npvEl.className = `kpi-value ${m.npv > 0 ? 'text-emerald' : (m.npv < 0 ? 'text-rose' : '')}`;
    document.getElementById('kpiNpvSub').textContent = `PV of Inflows: ${fmtCurrency(m.pvOfInflows, 0)}`;

    const irrEl = document.getElementById('kpiIrr');
    irrEl.textContent = Engine.isFiniteNum(m.irrPct) ? fmtPct(m.irrPct) : 'N/A';
    irrEl.className = `kpi-value ${Engine.isFiniteNum(m.irrPct) ? (m.irrPct > res.inputs.discountRatePct ? 'text-emerald' : 'text-rose') : ''}`;
    document.getElementById('kpiIrrSub').textContent = `MIRR: ${fmtPct(m.mirrPct)} | Hurdle: ${fmtPct(res.inputs.discountRatePct)}`;

    const piEl = document.getElementById('kpiPi');
    piEl.textContent = fmtNum(m.pi, 2, 'x');
    piEl.className = `kpi-value ${m.pi > 1 ? 'text-emerald' : (m.pi < 1 ? 'text-rose' : '')}`;

    document.getElementById('kpiPbp').textContent = Engine.isFiniteNum(m.paybackYears) ? `${m.paybackYears.toFixed(2)} yrs` : 'N/R';
    document.getElementById('kpiPbpSub').textContent = Engine.formatYearsMonths(m.paybackYears);

    document.getElementById('kpiDpbp').textContent = Engine.isFiniteNum(m.discountedPaybackYears) ? `${m.discountedPaybackYears.toFixed(2)} yrs` : 'N/R';
    document.getElementById('kpiDpbpSub').textContent = Engine.formatYearsMonths(m.discountedPaybackYears);

    document.getElementById('kpiArr').textContent = fmtPct(m.arrAverage);
    document.getElementById('kpiArrSub').textContent = `On Init Inv: ${fmtPct(m.arrInitial)}`;

    document.getElementById('cbDeprBadge').textContent = state.cb.patMode === 'manual'
      ? 'Manual PAT Input'
      : `SL Depr: ${fmtCurrency(m.annualDepreciation)}/yr`;

    // Charts
    Charts.renderNpvProfileChart(document.getElementById('cbNpvChart'), res, fmtCurrency, getCurrencyMeta().symbol);
    Charts.renderCashFlowTimelineChart(document.getElementById('cbRecoveryChart'), res, fmtCurrency, getCurrencyMeta().symbol);

    // Decision Criteria Matrix
    const formatCriterionVal = (c) => {
      if (c.key === 'npv') return fmtCurrency(c.value, 0);
      if (c.key === 'irr' || c.key === 'arr') return fmtPct(c.value);
      if (c.key === 'pi') return fmtNum(c.value, 2, 'x');
      return Engine.isFiniteNum(c.value) ? `${c.value.toFixed(2)} yrs` : 'Not Recovered';
    };

    document.getElementById('cbCriteriaBody').innerHTML = res.criteria.map((c) => `
      <tr>
        <td><strong>${esc(c.name)}</strong></td>
        <td class="num"><strong>${esc(formatCriterionVal(c))}</strong></td>
        <td>${esc(c.rule)}</td>
        <td><span class="status-chip status-${c.status}">${c.status === 'pass' ? 'Pass' : (c.status === 'fail' ? 'Fail' : 'Watch')}</span></td>
        <td>${esc(c.commentary)}</td>
      </tr>
    `).join('');

    // Schedule Table
    const I0 = res.inputs.initialInvestment;
    const year0Row = `
      <tr>
        <td><strong>Year 0</strong></td>
        <td class="num text-rose">${fmtCurrency(-I0)}</td>
        <td class="num">&mdash;</td>
        <td class="num text-rose"><strong>${fmtCurrency(-I0)}</strong></td>
        <td class="num text-rose">${fmtCurrency(-I0)}</td>
        <td class="num">1.0000</td>
        <td class="num text-rose"><strong>${fmtCurrency(-I0)}</strong></td>
        <td class="num text-rose">${fmtCurrency(-I0)}</td>
        <td class="num">&mdash;</td>
      </tr>
    `;

    const yrRows = res.schedule.map((s) => `
      <tr>
        <td>Year ${s.year}</td>
        <td class="num">${fmtCurrency(s.opCF)}</td>
        <td class="num">${s.salvage > 0 ? fmtCurrency(s.salvage) : '&mdash;'}</td>
        <td class="num"><strong>${fmtCurrency(s.totalCF)}</strong></td>
        <td class="num ${s.cumCF >= 0 ? 'text-emerald' : 'text-rose'}">${fmtCurrency(s.cumCF)}</td>
        <td class="num">${s.discountFactor.toFixed(4)}</td>
        <td class="num"><strong>${fmtCurrency(s.pv)}</strong></td>
        <td class="num ${s.cumPV >= 0 ? 'text-emerald' : 'text-rose'}">${fmtCurrency(s.cumPV)}</td>
        <td class="num">${fmtCurrency(s.pat)}</td>
      </tr>
    `).join('');

    document.getElementById('cbScheduleBody').innerHTML = year0Row + yrRows;
    document.getElementById('cbScheduleFoot').innerHTML = `
      <tr>
        <td>Net Total</td>
        <td class="num">&mdash;</td>
        <td class="num">${res.inputs.includeSalvageInCF && res.inputs.salvageValue > 0 ? fmtCurrency(res.inputs.salvageValue) : '&mdash;'}</td>
        <td class="num">${fmtCurrency(m.totalNominalInflows - I0)}</td>
        <td class="num">&mdash;</td>
        <td class="num">&mdash;</td>
        <td class="num ${m.npv >= 0 ? 'text-emerald' : 'text-rose'}">NPV: ${fmtCurrency(m.npv)}</td>
        <td class="num">&mdash;</td>
        <td class="num">Avg: ${fmtCurrency(m.averageAnnualProfit)}</td>
      </tr>
    `;

    // Formula Proof Drawer
    document.getElementById('cbFormulaProof').innerHTML = `
      <div class="proof-item">
        <div class="proof-title">1. Net Present Value (NPV)</div>
        <div class="proof-formula">NPV = Σ [CFₜ / (1 + r)ᵗ] − I₀</div>
        <div class="proof-sub">NPV = ${fmtCurrency(m.pvOfInflows)} − ${fmtCurrency(I0)} = ${fmtCurrency(m.npv)} (at r = ${res.inputs.discountRatePct.toFixed(2)}%)</div>
      </div>
      <div class="proof-item">
        <div class="proof-title">2. Internal Rate of Return (IRR) &amp; MIRR</div>
        <div class="proof-formula">Solve r* where Σ [CFₜ / (1 + r*)ᵗ] − I₀ = 0</div>
        <div class="proof-sub">IRR = ${fmtPct(m.irrPct)} (${esc(m.irrDetails.note)}) | MIRR = ${fmtPct(m.mirrPct)}</div>
      </div>
      <div class="proof-item">
        <div class="proof-title">3. Profitability Index (PI)</div>
        <div class="proof-formula">PI = PV of Future Inflows / I₀ = 1 + (NPV / I₀)</div>
        <div class="proof-sub">PI = ${fmtCurrency(m.pvOfInflows)} / ${fmtCurrency(I0)} = ${m.pi.toFixed(4)}x</div>
      </div>
      <div class="proof-item">
        <div class="proof-title">4. Payback Period &amp; Discounted Payback Period</div>
        <div class="proof-formula">PBP = Year_before_recovery + (Unrecovered_Amount / CashFlow_in_recovery_year)</div>
        <div class="proof-sub">Simple PBP = ${Engine.isFiniteNum(m.paybackYears) ? `${m.paybackYears.toFixed(2)} yrs (${Engine.formatYearsMonths(m.paybackYears)})` : 'Not recovered'} | Discounted PBP = ${Engine.isFiniteNum(m.discountedPaybackYears) ? `${m.discountedPaybackYears.toFixed(2)} yrs (${Engine.formatYearsMonths(m.discountedPaybackYears)})` : 'Not recovered'}</div>
      </div>
      <div class="proof-item">
        <div class="proof-title">5. Accounting Rate of Return (ARR)</div>
        <div class="proof-formula">ARR (Avg Inv) = [Avg Annual PAT / ((I₀ + Salvage) / 2)] × 100</div>
        <div class="proof-sub">Avg PAT = ${fmtCurrency(m.averageAnnualProfit)}; Avg Investment = ${fmtCurrency(m.averageInvestment)}; ARR (Avg) = ${fmtPct(m.arrAverage)} | ARR (Initial Inv ${fmtCurrency(I0)}) = ${fmtPct(m.arrInitial)}</div>
      </div>
    `;
  }

  /* =========================================================================
   * TAB 3: WORKING CAPITAL ESTIMATION
   * ========================================================================= */
  function populateWcStaticInputs() {
    const wc = state.wc;
    setSegmentedActive('[data-days-basis]', 'daysBasis', wc.daysInYear || 365);
    document.getElementById('wcProductionCost').value = wc.productionCost;
    document.getElementById('wcCreditSales').value = wc.creditSales;
    document.getElementById('wcRmConsumed').value = wc.rmConsumed ?? '';
    document.getElementById('wcCreditPurchases').value = wc.creditPurchases ?? '';
    document.getElementById('wcRawMaterial').value = wc.rawMaterialHolding;
    document.getElementById('wcWip').value = wc.wipHolding;
    document.getElementById('wcFinishedGoods').value = wc.finishedGoodsHolding;
    document.getElementById('wcDebtors').value = wc.debtors;
    document.getElementById('wcCash').value = wc.cashBalance;
    document.getElementById('wcCreditors').value = wc.creditors;
    document.getElementById('wcOtherLiab').value = wc.otherCurrentLiabilities;
    document.getElementById('wcSafetyMargin').value = wc.safetyMarginPct ?? 10;

    const sim = wc.simulator || { reduceInvPct: 15, reduceDsoPct: 20, extendDpoPct: 10 };
    document.getElementById('simInvRange').value = sim.reduceInvPct;
    document.getElementById('simDsoRange').value = sim.reduceDsoPct;
    document.getElementById('simDpoRange').value = sim.extendDpoPct;
    document.getElementById('simInvVal').textContent = `${sim.reduceInvPct}%`;
    document.getElementById('simDsoVal').textContent = `${sim.reduceDsoPct}%`;
    document.getElementById('simDpoVal').textContent = `${sim.extendDpoPct}%`;
  }

  function recalculateWC() {
    const res = Engine.calculateWorkingCapital(state.wc);
    state.results.wc = res;

    const alertBox = document.getElementById('wcAlertContainer');
    const alerts = [];
    res.errors.forEach((e) => alerts.push(`<div class="alert alert-error"><strong>Validation:</strong> <span>${esc(e)}</span></div>`));
    res.warnings.forEach((w) => alerts.push(`<div class="alert alert-warning"><strong>Advisory:</strong> <span>${esc(w)}</span></div>`));
    alertBox.innerHTML = alerts.join('');

    const tabPill = document.getElementById('tabPillWc');
    if (!res.valid) {
      tabPill.textContent = 'Check Inputs';
      tabPill.className = 'tab-pill pill-error';
      ['kpiDio', 'kpiDso', 'kpiDpo', 'kpiGoc', 'kpiCcc', 'kpiNwc'].forEach((id) => {
        document.getElementById(id).textContent = '--';
      });
      Charts.renderWorkingCapitalCycleChart(document.getElementById('wcCycleChart'), null);
      Charts.renderWorkingCapitalBalanceChart(document.getElementById('wcBalanceChart'), null, fmtCurrency);
      document.getElementById('wcSuggestionsList').innerHTML = '';
      document.getElementById('wcTableBody').innerHTML = '';
      return;
    }

    const p = res.periods;
    const b = res.balances;
    const r = res.ratios;
    const sim = res.simulation;

    tabPill.textContent = `${p.netOperatingCycle.toFixed(1)}d CCC`;
    tabPill.className = `tab-pill ${p.netOperatingCycle <= 60 ? 'pill-accept' : (p.netOperatingCycle <= 105 ? 'pill-conditional' : 'pill-reject')}`;

    // KPI Cards
    document.getElementById('kpiDio').textContent = `${p.inventoryHoldingPeriod.toFixed(1)} d`;
    document.getElementById('kpiDioSub').textContent = `RM ${p.rmHoldingPeriod.toFixed(0)}d + WIP ${p.wipConversionPeriod.toFixed(0)}d + FG ${p.fgHoldingPeriod.toFixed(0)}d`;

    document.getElementById('kpiDso').textContent = `${p.debtorsCollectionPeriod.toFixed(1)} d`;
    document.getElementById('kpiDsoSub').textContent = `Turnover: ${Engine.isFiniteNum(r.debtorsTurnover) ? r.debtorsTurnover.toFixed(2) + 'x' : '∞'}`;

    document.getElementById('kpiDpo').textContent = `${p.creditorsPaymentPeriod.toFixed(1)} d`;
    document.getElementById('kpiDpoSub').textContent = `Turnover: ${Engine.isFiniteNum(r.creditorsTurnover) ? r.creditorsTurnover.toFixed(2) + 'x' : '∞'}`;

    document.getElementById('kpiGoc').textContent = `${p.grossOperatingCycle.toFixed(1)} d`;

    const cccEl = document.getElementById('kpiCcc');
    cccEl.textContent = `${p.netOperatingCycle.toFixed(1)} d`;
    cccEl.className = `kpi-value ${p.netOperatingCycle <= 60 ? 'text-emerald' : (p.netOperatingCycle > 110 ? 'text-rose' : '')}`;
    document.getElementById('kpiCccSub').textContent = Engine.isFiniteNum(p.cyclesPerYear)
      ? `${p.cyclesPerYear.toFixed(2)} cycles / year`
      : 'Negative CCC (Supplier Funded)';

    const nwcEl = document.getElementById('kpiNwc');
    nwcEl.textContent = fmtCurrency(b.netWorkingCapital);
    nwcEl.className = `kpi-value ${b.netWorkingCapital >= 0 ? 'text-emerald' : 'text-rose'}`;
    document.getElementById('kpiNwcSub').textContent = `CR: ${Engine.isFiniteNum(r.currentRatio) ? r.currentRatio.toFixed(2) + 'x' : '∞'} | QR: ${Engine.isFiniteNum(r.quickRatio) ? r.quickRatio.toFixed(2) + 'x' : '∞'}`;

    document.getElementById('wcCycleBadge').textContent = `${p.grossOperatingCycle.toFixed(1)}d − ${p.creditorsPaymentPeriod.toFixed(1)}d = ${p.netOperatingCycle.toFixed(1)}d`;
    document.getElementById('wcLiquidityBadge').textContent = `CR ${Engine.isFiniteNum(r.currentRatio) ? r.currentRatio.toFixed(2) + 'x' : '∞'} · QR ${Engine.isFiniteNum(r.quickRatio) ? r.quickRatio.toFixed(2) + 'x' : '∞'}`;

    // Charts
    Charts.renderWorkingCapitalCycleChart(document.getElementById('wcCycleChart'), res);
    Charts.renderWorkingCapitalBalanceChart(document.getElementById('wcBalanceChart'), res, fmtCurrency);

    // Simulator
    document.getElementById('wcSimSavingsBadge').textContent = `Cash Freed: ${fmtCurrency(sim.totalCashUnlocked)}`;
    document.getElementById('wcSimResultBox').innerHTML = `
      <div>
        <div class="sim-stat-label">Projected New CCC</div>
        <div class="sim-stat-val">${sim.simNewCCC.toFixed(1)} days</div>
        <div class="kpi-sub">Saved: ${sim.daysSaved.toFixed(1)} days</div>
      </div>
      <div>
        <div class="sim-stat-label">Total Cash Unlocked</div>
        <div class="sim-stat-val">${fmtCurrency(sim.totalCashUnlocked)}</div>
        <div class="kpi-sub">Inv ${fmtCurrency(sim.cashUnlockedInv)} · DSO ${fmtCurrency(sim.cashUnlockedDso)}</div>
      </div>
    `;

    // Optimization Suggestions
    document.getElementById('wcSuggestionsList').innerHTML = res.suggestions.map((s) => `
      <div class="suggestion-card prio-${s.priority}">
        <div class="suggestion-top">
          <span class="suggestion-cat">${esc(s.category)}</span>
          ${s.potentialCashFreed > 0 ? `<span class="suggestion-cash">Est. Cash Freed: ${fmtCurrency(s.potentialCashFreed)}</span>` : ''}
        </div>
        <h4 class="suggestion-title">${esc(s.title)}</h4>
        <p class="suggestion-detail">${esc(s.detail)}</p>
        <p class="suggestion-action"><strong>Action:</strong> ${esc(s.action)}</p>
      </div>
    `).join('');

    // Statement Table
    const D = res.daysInYear;
    const rows = [
      ['Raw Material Holding Period (RMHP)', `(Raw Material / ${res.bases.rmBaseLabel}) × ${D}`, `${p.rmHoldingPeriod.toFixed(2)} days`],
      ['Work-in-Progress Conversion Period (WIPP)', `(WIP / Production Cost) × ${D}`, `${p.wipConversionPeriod.toFixed(2)} days`],
      ['Finished Goods Holding Period (FGHP)', `(Finished Goods / Production Cost) × ${D}`, `${p.fgHoldingPeriod.toFixed(2)} days`],
      ['Total Inventory Holding Period (DIO)', 'RMHP + WIPP + FGHP', `<strong>${p.inventoryHoldingPeriod.toFixed(2)} days</strong>`],
      ['Debtors Collection Period (DSO)', `(Trade Debtors / Credit Sales) × ${D}`, `<strong>${p.debtorsCollectionPeriod.toFixed(2)} days</strong>`],
      ['Gross Operating Cycle (GOC)', 'Inventory Holding Period + Debtors Collection Period', `<strong>${p.grossOperatingCycle.toFixed(2)} days</strong>`],
      ['Creditors Payment Period (DPO)', `(Unpaid Suppliers / ${res.bases.purchaseBaseLabel}) × ${D}`, `<strong>${p.creditorsPaymentPeriod.toFixed(2)} days</strong>`],
      ['Net Operating Cycle / Cash Conversion Cycle (CCC)', 'Gross Operating Cycle − Creditors Payment Period', `<strong class="${p.netOperatingCycle <= 60 ? 'text-emerald' : 'text-rose'}">${p.netOperatingCycle.toFixed(2)} days</strong>`],
      ['Total Current Assets (CA)', 'RM + WIP + FG + Debtors + Cash', fmtCurrency(b.totalCurrentAssets)],
      ['Total Current Liabilities (CL)', 'Unpaid Suppliers + Other Short-Term Liabilities', fmtCurrency(b.totalCurrentLiabilities)],
      ['Net Working Capital (Balance Sheet NWC)', 'Current Assets − Current Liabilities', `<strong>${fmtCurrency(b.netWorkingCapital)}</strong>`],
      [`NWC incl. ${b.safetyMarginPct}% Safety Margin`, `NWC × (1 + ${b.safetyMarginPct}%)`, `<strong>${fmtCurrency(b.nwcWithSafety)}</strong>`],
      ['Estimated WC Requirement (Operating Cycle Method)', `(Production Cost × CCC / ${D}) + Cash + ${b.safetyMarginPct}% Margin`, `<strong>${fmtCurrency(b.operatingCycleWCRequired)}</strong>`],
      ['Current Ratio / Quick Ratio', 'CA / CL  |  (CA − Inventory) / CL', `${Engine.isFiniteNum(r.currentRatio) ? r.currentRatio.toFixed(2) + 'x' : '∞'}  /  ${Engine.isFiniteNum(r.quickRatio) ? r.quickRatio.toFixed(2) + 'x' : '∞'}`]
    ];

    document.getElementById('wcTableBody').innerHTML = rows.map(([metric, formula, val]) => `
      <tr>
        <td>${metric}</td>
        <td class="text-muted">${esc(formula)}</td>
        <td class="num">${val}</td>
      </tr>
    `).join('');

    // Formula Proof Drawer
    document.getElementById('wcFormulaProof').innerHTML = `
      <div class="proof-item">
        <div class="proof-title">1. Inventory Holding Period (DIO = RMHP + WIPP + FGHP)</div>
        <div class="proof-formula">RMHP = (RM / ${esc(res.bases.rmBaseLabel)}) × ${D}; WIPP = (WIP / ProdCost) × ${D}; FGHP = (FG / ProdCost) × ${D}</div>
        <div class="proof-sub">RMHP = (${fmtCurrency(b.rawMaterialHolding)} / ${fmtCurrency(res.bases.rmBase)}) × ${D} = ${p.rmHoldingPeriod.toFixed(2)}d | WIPP = ${p.wipConversionPeriod.toFixed(2)}d | FGHP = ${p.fgHoldingPeriod.toFixed(2)}d &rArr; Total DIO = ${p.inventoryHoldingPeriod.toFixed(2)} days</div>
      </div>
      <div class="proof-item">
        <div class="proof-title">2. Debtors Collection Period (DSO) &amp; Creditors Payment Period (DPO)</div>
        <div class="proof-formula">DSO = (Debtors / Credit Sales) × ${D}  |  DPO = (Creditors / ${esc(res.bases.purchaseBaseLabel)}) × ${D}</div>
        <div class="proof-sub">DSO = (${fmtCurrency(b.debtors)} / ${fmtCurrency(res.bases.creditSales)}) × ${D} = ${p.debtorsCollectionPeriod.toFixed(2)} days | DPO = (${fmtCurrency(b.creditors)} / ${fmtCurrency(res.bases.purchaseBase)}) × ${D} = ${p.creditorsPaymentPeriod.toFixed(2)} days</div>
      </div>
      <div class="proof-item">
        <div class="proof-title">3. Cash Conversion Cycle (CCC) &amp; Working Capital Estimate</div>
        <div class="proof-formula">CCC = DIO + DSO − DPO  |  Operating-Cycle WC = (Production Cost × CCC / ${D}) + Cash</div>
        <div class="proof-sub">CCC = ${p.inventoryHoldingPeriod.toFixed(2)} + ${p.debtorsCollectionPeriod.toFixed(2)} − ${p.creditorsPaymentPeriod.toFixed(2)} = ${p.netOperatingCycle.toFixed(2)} days | Base WC = ${fmtCurrency(b.operatingCycleWCBase)} &rArr; With ${b.safetyMarginPct}% margin: ${fmtCurrency(b.operatingCycleWCRequired)}</div>
      </div>
    `;
  }

  /* =========================================================================
   * TAB 4: EXECUTIVE SUMMARY, ESG & VIVA GUIDE
   * ========================================================================= */
  function renderSummaryTab() {
    const w = state.results.wacc;
    const cb = state.results.cb;
    const wc = state.results.wc;
    const preset = Presets.PRESETS[state.presetId];
    document.getElementById('summaryPresetBadge').textContent = preset ? preset.name : 'Custom Analysis';

    const snapGrid = document.getElementById('summarySnapshotGrid');
    snapGrid.innerHTML = `
      <div class="kpi-card kpi-featured">
        <div class="kpi-label">Weighted Avg. Cost of Capital</div>
        <div class="kpi-value">${w && w.valid ? fmtPct(w.wacc) : '--'}</div>
        <div class="kpi-sub">${w && w.valid ? `Capital Pool: ${fmtCurrency(w.totalCapital)} | D/E: ${Engine.isFiniteNum(w.debtToEquity) ? w.debtToEquity.toFixed(2) + 'x' : 'All-Debt'}` : 'Pending Tab 1'}</div>
      </div>
      <div class="kpi-card ${cb && cb.valid ? (cb.verdict.code === 'accept' ? 'kpi-equity' : (cb.verdict.code === 'conditional' ? 'kpi-pref' : 'kpi-debt')) : ''}">
        <div class="kpi-label">Capital Budgeting Verdict</div>
        <div class="kpi-value ${cb && cb.valid ? (cb.verdict.code === 'accept' ? 'text-emerald' : (cb.verdict.code === 'reject' ? 'text-rose' : 'text-amber')) : ''}">${cb && cb.valid ? cb.verdict.code.toUpperCase() : '--'}</div>
        <div class="kpi-sub">${cb && cb.valid ? `NPV: ${fmtCurrency(cb.metrics.npv)} | IRR: ${fmtPct(cb.metrics.irrPct)}` : 'Pending Tab 2'}</div>
      </div>
      <div class="kpi-card kpi-debt">
        <div class="kpi-label">Cash Conversion Cycle (CCC)</div>
        <div class="kpi-value">${wc && wc.valid ? `${wc.periods.netOperatingCycle.toFixed(1)} d` : '--'}</div>
        <div class="kpi-sub">${wc && wc.valid ? `DIO ${wc.periods.inventoryHoldingPeriod.toFixed(0)}d + DSO ${wc.periods.debtorsCollectionPeriod.toFixed(0)}d − DPO ${wc.periods.creditorsPaymentPeriod.toFixed(0)}d` : 'Pending Tab 3'}</div>
      </div>
      <div class="kpi-card kpi-equity">
        <div class="kpi-label">Net Working Capital &amp; Liquidity</div>
        <div class="kpi-value">${wc && wc.valid ? fmtCurrency(wc.balances.netWorkingCapital) : '--'}</div>
        <div class="kpi-sub">${wc && wc.valid ? `Current Ratio: ${Engine.isFiniteNum(wc.ratios.currentRatio) ? wc.ratios.currentRatio.toFixed(2) + 'x' : '∞'} | Cash Potential: ${fmtCurrency(wc.simulation.totalCashUnlocked)}` : 'Pending Tab 3'}</div>
      </div>
    `;

    // ESG Cards
    const esgEl = document.getElementById('esgGrid');
    esgEl.innerHTML = Presets.ESG_PILLARS.map((item) => `
      <div class="esg-card">
        <span class="badge-soft badge-emerald">${esc(item.tag)}</span>
        <h4>${esc(item.pillar)}</h4>
        <ul>
          ${item.points.map((pt) => `<li>${esc(pt)}</li>`).join('')}
        </ul>
      </div>
    `).join('');

    // Viva Q&A (render once if empty)
    const vivaEl = document.getElementById('vivaGuideContainer');
    if (!vivaEl.dataset.rendered) {
      vivaEl.innerHTML = Presets.VIVA_QA.map((sec) => `
        <div class="viva-col">
          <h4>${esc(sec.topic)}</h4>
          ${sec.questions.map((qa, i) => `
            <details class="viva-item" ${i === 0 ? 'open' : ''}>
              <summary>${esc(qa.q)}</summary>
              <p>${esc(qa.a)}</p>
            </details>
          `).join('')}
        </div>
      `).join('');
      vivaEl.dataset.rendered = '1';
    }
  }

  /* =========================================================================
   * EVENT WIRING
   * ========================================================================= */
  function bindEvents() {
    // Tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Header Controls
    document.getElementById('presetSelect').addEventListener('change', (e) => {
      loadPreset(e.target.value);
    });

    document.getElementById('resetCurrentPresetBtn').addEventListener('click', () => {
      loadPreset(state.presetId);
    });

    document.getElementById('currencySelect').addEventListener('change', (e) => {
      state.currency = e.target.value;
      recalculateAll();
    });

    document.getElementById('themeToggleBtn').addEventListener('click', () => {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', state.theme);
      document.getElementById('themeIconSun').classList.toggle('hidden', state.theme === 'light');
      document.getElementById('themeIconMoon').classList.toggle('hidden', state.theme === 'dark');
    });

    document.getElementById('printReportBtn').addEventListener('click', () => {
      window.print();
    });

    // ---------------- TAB 1 EVENTS ----------------
    document.getElementById('waccTaxRate').addEventListener('input', (e) => {
      state.wacc.globalTaxRate = e.target.value;
      recalculateWACC();
    });

    document.querySelectorAll('[data-weight-basis]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.wacc.weightBasis = btn.dataset.weightBasis;
        setSegmentedActive('[data-weight-basis]', 'weightBasis', state.wacc.weightBasis);
        recalculateWACC();
      });
    });

    document.getElementById('addSourceBtn').addEventListener('click', () => {
      const type = document.getElementById('addSourceTypeSelect').value;
      const spec = Engine.CAPITAL_SOURCE_CATALOG[type];
      if (!spec) return;
      nextSourceUid += 1;
      state.wacc.sources.push({
        id: `src_${nextSourceUid}`,
        name: spec.label,
        type,
        userCategory: '', // Deliberately prompt user to classify accurately!
        bookValue: 1000000,
        marketValue: '',
        overrideTaxRate: '',
        params: clone(spec.defaultParams)
      });
      renderCapitalSourcesList();
      recalculateWACC();
    });

    // Delegated inputs inside capital source cards (NO focus loss!)
    const srcList = document.getElementById('capitalSourcesList');
    srcList.addEventListener('input', (e) => {
      const card = e.target.closest('.source-card');
      if (!card) return;
      const src = state.wacc.sources.find((s) => s.id === card.dataset.sourceId);
      if (!src) return;

      if (e.target.dataset.field) {
        src[e.target.dataset.field] = e.target.value;
      } else if (e.target.dataset.param) {
        src.params[e.target.dataset.param] = e.target.value;
      }
      recalculateWACC();
    });

    srcList.addEventListener('change', (e) => {
      const card = e.target.closest('.source-card');
      if (!card) return;
      const src = state.wacc.sources.find((s) => s.id === card.dataset.sourceId);
      if (!src) return;

      if (e.target.dataset.field === 'userCategory') {
        src.userCategory = e.target.value;
        recalculateWACC();
      } else if (e.target.dataset.paramSelect) {
        src.params[e.target.dataset.paramSelect] = e.target.value;
        // Re-render cards so dynamic labels (e.g. D0 vs D1 or Rm vs MRP) update cleanly
        renderCapitalSourcesList();
        recalculateWACC();
      }
    });

    srcList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const card = btn.closest('.source-card');
      if (!card) return;
      const id = card.dataset.sourceId;

      if (btn.dataset.action === 'remove-source') {
        state.wacc.sources = state.wacc.sources.filter((s) => s.id !== id);
        renderCapitalSourcesList();
        recalculateWACC();
      } else if (btn.dataset.action === 'fix-class') {
        const src = state.wacc.sources.find((s) => s.id === id);
        if (src && Engine.CAPITAL_SOURCE_CATALOG[src.type]) {
          src.userCategory = Engine.CAPITAL_SOURCE_CATALOG[src.type].expectedCategory;
          const sel = card.querySelector('select[data-field="userCategory"]');
          if (sel) sel.value = src.userCategory;
          recalculateWACC();
        }
      }
    });

    // Cross-tab WACC sync buttons
    function applyWaccToCb(navigate) {
      const w = state.results.wacc;
      if (w && w.valid && Engine.isFiniteNum(w.wacc)) {
        const rounded = Engine.round(w.wacc, 2);
        state.cb.discountRate = rounded;
        document.getElementById('cbDiscountRate').value = rounded;
        recalculateCB();
        if (navigate) switchTab('cb');
      }
    }

    document.getElementById('syncWaccToCbBtn').addEventListener('click', () => applyWaccToCb(true));
    document.getElementById('pullWaccBtn').addEventListener('click', () => applyWaccToCb(false));

    // ---------------- TAB 2 EVENTS ----------------
    document.getElementById('cbProjectName').addEventListener('input', (e) => {
      state.cb.projectName = e.target.value;
    });

    document.getElementById('cbInitialInvestment').addEventListener('input', (e) => {
      state.cb.initialInvestment = e.target.value;
      recalculateCB();
    });

    document.getElementById('cbDiscountRate').addEventListener('input', (e) => {
      state.cb.discountRate = e.target.value;
      recalculateCB();
    });

    function handleLifeChange(val) {
      const num = parseInt(val, 10);
      if (!Number.isFinite(num) || num < 1 || num > 20) return;
      resizeCbArrays(num);
      document.getElementById('cbProjectLife').value = num;
      document.getElementById('cbProjectLifeRange').value = Math.min(15, num);
      document.getElementById('cbProjectLifeLabel').textContent = `${num} Year${num === 1 ? '' : 's'}`;
      renderCashFlowInputs();
      recalculateCB();
    }

    document.getElementById('cbProjectLifeRange').addEventListener('input', (e) => handleLifeChange(e.target.value));
    document.getElementById('cbProjectLife').addEventListener('change', (e) => handleLifeChange(e.target.value));

    document.getElementById('cbSalvageValue').addEventListener('input', (e) => {
      state.cb.salvageValue = e.target.value;
      recalculateCB();
    });

    document.getElementById('cbIncludeSalvage').addEventListener('change', (e) => {
      state.cb.includeSalvageInCF = e.target.checked;
      recalculateCB();
    });

    document.getElementById('cbMaxPayback').addEventListener('input', (e) => {
      state.cb.maxPayback = e.target.value;
      recalculateCB();
    });

    document.getElementById('cbMinArr').addEventListener('input', (e) => {
      state.cb.minArr = e.target.value;
      recalculateCB();
    });

    document.querySelectorAll('[data-pat-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.cb.patMode = btn.dataset.patMode;
        setSegmentedActive('[data-pat-mode]', 'patMode', state.cb.patMode);
        renderCashFlowInputs();
        recalculateCB();
      });
    });

    document.getElementById('cbApplyUniformBtn').addEventListener('click', () => {
      const val = Engine.toNum(document.getElementById('cbUniformCfInput').value, NaN);
      if (!Engine.isFiniteNum(val)) return;
      state.cb.cashFlows = state.cb.cashFlows.map(() => val);
      renderCashFlowInputs();
      recalculateCB();
    });

    document.getElementById('cbCashFlowInputs').addEventListener('input', (e) => {
      if (e.target.dataset.cfIndex !== undefined) {
        const idx = parseInt(e.target.dataset.cfIndex, 10);
        state.cb.cashFlows[idx] = e.target.value;
        recalculateCB();
      } else if (e.target.dataset.patIndex !== undefined) {
        const idx = parseInt(e.target.dataset.patIndex, 10);
        state.cb.manualPats[idx] = e.target.value;
        recalculateCB();
      }
    });

    // ---------------- TAB 3 EVENTS ----------------
    document.querySelectorAll('[data-days-basis]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.wc.daysInYear = parseInt(btn.dataset.daysBasis, 10);
        setSegmentedActive('[data-days-basis]', 'daysBasis', state.wc.daysInYear);
        recalculateWC();
      });
    });

    const wcBindings = [
      ['wcProductionCost', 'productionCost'],
      ['wcCreditSales', 'creditSales'],
      ['wcRmConsumed', 'rmConsumed'],
      ['wcCreditPurchases', 'creditPurchases'],
      ['wcRawMaterial', 'rawMaterialHolding'],
      ['wcWip', 'wipHolding'],
      ['wcFinishedGoods', 'finishedGoodsHolding'],
      ['wcDebtors', 'debtors'],
      ['wcCash', 'cashBalance'],
      ['wcCreditors', 'creditors'],
      ['wcOtherLiab', 'otherCurrentLiabilities'],
      ['wcSafetyMargin', 'safetyMarginPct']
    ];

    wcBindings.forEach(([domId, key]) => {
      document.getElementById(domId).addEventListener('input', (e) => {
        state.wc[key] = e.target.value;
        recalculateWC();
      });
    });

    // Simulator Sliders
    const simBindings = [
      ['simInvRange', 'simInvVal', 'reduceInvPct'],
      ['simDsoRange', 'simDsoVal', 'reduceDsoPct'],
      ['simDpoRange', 'simDpoVal', 'extendDpoPct']
    ];
    simBindings.forEach(([rangeId, valId, key]) => {
      document.getElementById(rangeId).addEventListener('input', (e) => {
        const v = parseInt(e.target.value, 10);
        state.wc.simulator[key] = v;
        document.getElementById(valId).textContent = `${v}%`;
        recalculateWC();
      });
    });
  }

  /* =========================================================================
   * BOOTSTRAP
   * ========================================================================= */
  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    loadPreset('fedp_standard');
  });
})();
