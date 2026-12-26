/* ============================================================
   Rent Calculator Page
   Day-by-day rent calculation matching the Excel format.
   
   Flow:
     Step 1 → Select Jeans (commodity) & set rate
     Step 2 → Select Party, Month/Year & Calculate
   
   Rate = ₹ per quintal per month.
   Daily rent = closing_weight_quintals × rate / days_in_month
   ============================================================ */
(function () {
  const PAGE = 'rent';
  let partyAC = null;
  let selectedParty = null;
  let selectedCommodityId = null;
  let confirmedRate = 0;
  let lastCalculation = null;

  function invalidateCalculation() {
    lastCalculation = null;
    const button = document.getElementById('rent-save-calculated');
    const hint = document.getElementById('rent-save-hint');
    if (button) button.disabled = true;
    if (hint) hint.textContent = 'Recalculate after changing inputs.';
  }

  function buildHTML() {
    return `
      <div class="page-header">
        <span class="page-icon">💰</span>
        <h2>Rent Calculator</h2>
        <div class="header-actions">
          <button class="btn btn-secondary btn-sm" data-print-report="Rent Calculation">🖨️ Print</button>
        </div>
      </div>

      <!-- ====== STEP 1: Select Jeans & Rate ====== -->
      <div class="card" id="rent-step1">
        <div class="card-title">Step 1 — Select Jeans (Commodity) & Rate</div>
        <p style="color:var(--text-dim); margin-bottom:16px; font-size:0.88rem;">
          First select the commodity (जिन्स) and confirm the rent rate to use for calculation.
        </p>
        <div class="form-grid" style="grid-template-columns: 2fr 1fr auto;">
          <div class="form-group">
            <label>Jeans (Commodity) *</label>
            <select id="rent-commodity">
              <option value="">— select jeans —</option>
            </select>
          </div>
          <div class="form-group">
            <label>Rate (₹ / quintal / month)</label>
            <input type="number" id="rent-rate" step="0.01" min="0" placeholder="0.00" disabled>
            <span id="rent-rate-hint" style="font-size:0.73rem; color:var(--text-muted); margin-top:3px;"></span>
          </div>
          <div class="form-group" style="justify-content:flex-end;">
            <label>&nbsp;</label>
            <button class="btn btn-primary" id="rent-confirm-jins">✓ Confirm Jeans & Rate</button>
          </div>
        </div>
      </div>

      <!-- ====== STEP 2: Party, Month, Calculate (hidden initially) ====== -->
      <div class="card" id="rent-step2" style="display:none;">
        <div class="card-title">Step 2 — Select Party & Period</div>
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:16px; padding:10px 14px; background:var(--bg-active); border-radius:var(--radius); border:1px solid var(--border);">
          <span style="font-size:1.1rem;">🌾</span>
          <div>
            <strong id="rent-confirmed-commodity" style="color:var(--text-heading);"></strong>
            <span style="color:var(--text-dim); margin-left:8px;">@</span>
            <strong id="rent-confirmed-rate" style="color:var(--accent); margin-left:4px;"></strong>
            <span style="color:var(--text-dim); font-size:0.82rem;"> / quintal / month</span>
          </div>
          <button class="btn btn-sm btn-secondary" id="rent-change-jins" style="margin-left:auto;">Change</button>
        </div>
        <div class="form-grid" style="grid-template-columns: 2fr 1fr 1fr auto;">
          <div class="form-group autocomplete-wrapper" id="rent-party-wrapper">
            <label>Party</label>
            <input type="text" id="rent-party" placeholder="Type to search..." autocomplete="off">
          </div>
          <div class="form-group">
            <label>Month</label>
            <select id="rent-month">
              ${[...Array(12)].map((_, i) => {
                const m = i + 1;
                const name = new Date(2024, i).toLocaleString('default', { month: 'long' });
                const sel = (new Date().getMonth() === i) ? 'selected' : '';
                return `<option value="${SafeHTML.text(m)}" ${SafeHTML.text(sel)}>${SafeHTML.text(name)}</option>`;
              }).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Year</label>
            <input type="number" id="rent-year" value="${SafeHTML.text(new Date().getFullYear())}" min="2020" max="2050">
          </div>
          <div class="form-group" style="justify-content:flex-end;">
            <label>&nbsp;</label>
            <button class="btn btn-primary" id="rent-calc">📊 Calculate Rent</button>
          </div>
        </div>
        <div class="form-grid" style="grid-template-columns: 1fr 1fr; margin-top:12px;">
          <div class="form-group">
            <label>Warehousing Company</label>
            <select id="rent-company">
              <option value="">All Companies (combined)</option>
            </select>
            <span style="font-size:0.73rem; color:var(--text-muted); margin-top:3px;">Select a party first — this fills in with companies actually holding their stock.</span>
          </div>
          <div class="form-group">
            <label>Godown</label>
            <select id="rent-godown" disabled>
              <option value="">All Godowns (this company)</option>
            </select>
            <span style="font-size:0.73rem; color:var(--text-muted); margin-top:3px;">Select a warehousing company first.</span>
          </div>
        </div>
      </div>

      <!-- ====== RESULTS ====== -->
      <div id="rent-result" style="display:none;">
        <div class="stat-row" id="rent-stats"></div>
        <div class="card">
          <div class="card-title" id="rent-table-title">Daily Rent Breakdown</div>
          <div class="table-wrapper" style="max-height:600px; overflow-y:auto;">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Commodity</th>
                  <th>Opening Bags</th>
                  <th>Opening Kanta Wt. (qtl)</th>
                  <th>Inward Bags</th>
                  <th>Inward Kanta Wt. (qtl)</th>
                  <th>Outward Bags</th>
                  <th>Outward Kanta Wt. (qtl)</th>
                  <th>Closing Bags</th>
                  <th>Closing Kanta Wt. (qtl)</th>
                  <th>Rate</th>
                  <th>Daily Rent (₹)</th>
                </tr>
              </thead>
              <tbody id="rent-table-body"></tbody>
            </table>
          </div>
          <div class="btn-group no-print" style="margin-top:16px; align-items:center;">
            <button class="btn btn-primary" id="rent-save-calculated" disabled>Save calculated rent</button>
            <span id="rent-save-hint" role="status"></span>
          </div>
        </div>
      </div>

      <div id="rent-empty" class="empty-state" style="margin-top:40px;">
        <div class="empty-icon">💰</div>
        <p>Select jeans (commodity) and rate first, then pick party and month to calculate rent</p>
      </div>
    `;
  }

  async function init() {
    const pageEl = document.getElementById('page-' + PAGE);
    SafeHTML.set(pageEl, buildHTML());

    // Populate commodity dropdown from all commodities
    await App.populateSelect(
      document.getElementById('rent-commodity'), 'commodities', 'commodity_id',
      c => c.variety ? `${c.commodity_name} / ${c.variety}` : c.commodity_name
    );

    // When commodity changes, load its rate from Rate Master
    document.getElementById('rent-commodity').addEventListener('change', onCommodityChanged);

    // Confirm jeans & rate → show step 2
    document.getElementById('rent-confirm-jins').addEventListener('click', confirmJins);

    // Change jeans → go back to step 1
    document.getElementById('rent-change-jins').addEventListener('click', goBackToStep1);

    // Party autocomplete
    const wrapper = document.getElementById('rent-party-wrapper');
    partyAC = PartyAutocomplete.create(wrapper, onPartySelected);

    // Calculate first; saving is offered below the completed breakdown.
    document.getElementById('rent-calc').addEventListener('click', async event => {
      const button = event.currentTarget;
      button.disabled = true;
      try { await calculate(); }
      catch (error) { App.showToast(error.message, 'error'); }
      finally { button.disabled = false; }
    });
    document.getElementById('rent-save-calculated').addEventListener('click', () => {
      if (lastCalculation) RentSave.open(lastCalculation);
    });
    for (const id of ['rent-commodity', 'rent-rate', 'rent-party', 'rent-month', 'rent-year', 'rent-company', 'rent-godown']) {
      const field = document.getElementById(id);
      field.addEventListener('input', invalidateCalculation);
      field.addEventListener('change', invalidateCalculation);
    }

    // Warehousing Company change -> load its godowns (scoped to this party's stock)
    document.getElementById('rent-company').addEventListener('change', function () {
      const companyId = parseInt(this.value) || null;
      populateGodownFilter(companyId);
    });
  }

  async function show() {
    // Refresh commodity dropdown (master data may have changed)
    await App.populateSelect(
      document.getElementById('rent-commodity'), 'commodities', 'commodity_id',
      c => c.variety ? `${c.commodity_name} / ${c.variety}` : c.commodity_name
    );

    // If a calculation was already run in this session, silently re-run it
    // so any inward/outward edits made elsewhere (e.g. via Edit/Delete on
    // Stock Inward or Outward) are reflected instead of showing stale numbers.
    if (selectedCommodityId && confirmedRate > 0 && selectedParty) {
      await calculate();
    }
  }

  async function onCommodityChanged() {
    const commodityId = parseInt(document.getElementById('rent-commodity').value);
    const rateInput = document.getElementById('rent-rate');
    const rateHint  = document.getElementById('rent-rate-hint');

    if (!commodityId) {
      rateInput.value = '';
      rateInput.disabled = true;
      rateHint.textContent = '';
      return;
    }

    rateInput.disabled = false;

    // Try to load rate from Rate Master
    const rateObj = await DB.getRateForCommodity(commodityId);
    if (rateObj) {
      rateInput.value = rateObj.rate_per_quintal_per_month;
      rateHint.textContent = `Loaded from Rate Master (effective ${App.formatDate(rateObj.effective_from)})`;
      rateHint.style.color = 'var(--success)';
    } else {
      rateInput.value = '';
      rateHint.textContent = 'No rate found in Rate Master — enter manually';
      rateHint.style.color = 'var(--warning)';
    }
  }

  async function confirmJins() {
    const commodityId = parseInt(document.getElementById('rent-commodity').value);
    if (!commodityId) {
      App.showToast('Please select a jeans (commodity)', 'error');
      return;
    }

    const rate = parseFloat(document.getElementById('rent-rate').value);
    if (!rate || rate <= 0) {
      App.showToast('Please enter a valid rate', 'error');
      return;
    }

    selectedCommodityId = commodityId;
    confirmedRate = rate;

    // Get commodity name for display
    const commodity = await DB.get('commodities', commodityId);
    const commodityName = commodity
      ? (commodity.variety ? `${commodity.commodity_name} / ${commodity.variety}` : commodity.commodity_name)
      : '—';

    // Update confirmed display
    document.getElementById('rent-confirmed-commodity').textContent = commodityName;
    document.getElementById('rent-confirmed-rate').textContent = `₹${App.formatNumber(rate)}`;

    // Show step 2, dim step 1
    document.getElementById('rent-step1').style.opacity = '0.5';
    document.getElementById('rent-step1').style.pointerEvents = 'none';
    document.getElementById('rent-step2').style.display = 'block';
    document.getElementById('rent-result').style.display = 'none';
    document.getElementById('rent-empty').style.display = 'none';

    App.showToast(`Jeans confirmed: ${commodityName} @ ₹${App.formatNumber(rate)}/qtl/month`);

    // If a party was already picked (e.g. user clicked "Change" and re-confirmed
    // a different jeans), refresh the company list for the new commodity.
    if (selectedParty) {
      await populateCompanyFilter(selectedParty.party_id, selectedCommodityId);
      await populateGodownFilter(null);
    }
  }

  function goBackToStep1() {
    invalidateCalculation();
    // Reset step 2
    document.getElementById('rent-step1').style.opacity = '1';
    document.getElementById('rent-step1').style.pointerEvents = 'auto';
    document.getElementById('rent-step2').style.display = 'none';
    document.getElementById('rent-result').style.display = 'none';
    document.getElementById('rent-empty').style.display = 'block';
    selectedCommodityId = null;
    confirmedRate = 0;
    selectedParty = null;
    if (partyAC) partyAC.clear();
    const companySel = document.getElementById('rent-company');
    if (companySel) SafeHTML.set(companySel, '<option value="">All Companies (combined)</option>');
    const godownSel = document.getElementById('rent-godown');
    if (godownSel) {
      SafeHTML.set(godownSel, '<option value="">All Godowns (this company)</option>');
      godownSel.disabled = true;
    }
  }

  async function onPartySelected(party) {
    invalidateCalculation();
    selectedParty = party;
    await populateCompanyFilter(party.party_id, selectedCommodityId);
    await populateGodownFilter(null);
  }

  async function populateCompanyFilter(partyId, commodityId) {
    const sel = document.getElementById('rent-company');
    if (!sel) return;
    SafeHTML.set(sel, '<option value="">All Companies (combined)</option>');
    if (!partyId || !commodityId) return;
    const companies = await DB.getCompaniesForPartyCommodity(partyId, commodityId);
    companies.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.company_id;
      opt.textContent = c.company_name;
      sel.appendChild(opt);
    });
  }

  async function populateGodownFilter(companyId) {
    const sel = document.getElementById('rent-godown');
    if (!sel) return;
    if (!companyId || !selectedParty || !selectedCommodityId) {
      SafeHTML.set(sel, '<option value="">All Godowns (this company)</option>');
      sel.disabled = true;
      return;
    }
    const godowns = await DB.getGodownsForPartyCompany(selectedParty.party_id, companyId);
    if (godowns.length === 0) {
      SafeHTML.set(sel, '<option value="">All Godowns (this company)</option>');
      sel.disabled = true;
      return;
    }
    SafeHTML.set(sel, '<option value="">All Godowns (this company)</option>');
    godowns.forEach(g => {
      const opt = document.createElement('option');
      opt.value = g.godown_id;
      opt.textContent = g.chamber_no ? `${g.godown_name} – Ch.${g.chamber_no}` : g.godown_name;
      sel.appendChild(opt);
    });
    sel.disabled = false;
  }

  async function calculate() {
    invalidateCalculation();
    if (!selectedCommodityId || confirmedRate <= 0) {
      App.showToast('Please confirm jeans and rate first (Step 1)', 'error');
      return;
    }
    if (!selectedParty) {
      App.showToast('Select a party', 'error');
      return;
    }

    const party = { ...selectedParty };
    const commodityId = selectedCommodityId;
    const rate = confirmedRate;
    const companyId = parseInt(document.getElementById('rent-company').value) || null;
    const godownId  = parseInt(document.getElementById('rent-godown').value) || null;

    const month = parseInt(document.getElementById('rent-month').value);
    const year  = parseInt(document.getElementById('rent-year').value);

    // Date range for the month
    const daysInMonth = new Date(year, month, 0).getDate();
    const startDate = `${year}-${String(month).padStart(2,'0')}-01`;
    const endDate   = `${year}-${String(month).padStart(2,'0')}-${String(daysInMonth).padStart(2,'0')}`;

    // Get all transactions
    const data = await DB.getTransactionsInRange(selectedParty.party_id, commodityId, startDate, endDate);

    // If a specific warehousing company (and optionally godown) is selected,
    // narrow every bucket down to just those entries.
    if (companyId) {
      data.inwards       = data.inwards.filter(i => i.company_id === companyId);
      data.outwards      = data.outwards.filter(o => o.company_id === companyId);
      data.priorInwards  = data.priorInwards.filter(i => i.company_id === companyId);
      data.priorOutwards = data.priorOutwards.filter(o => o.company_id === companyId);
    }
    if (godownId) {
      data.inwards       = data.inwards.filter(i => i.godown_id === godownId);
      data.outwards      = data.outwards.filter(o => o.godown_id === godownId);
      data.priorInwards  = data.priorInwards.filter(i => i.godown_id === godownId);
      data.priorOutwards = data.priorOutwards.filter(o => o.godown_id === godownId);
    }

    let companyName = 'All Companies';
    if (companyId) {
      const companyObj = await DB.get('warehousing_companies', companyId);
      companyName = companyObj ? companyObj.company_name : 'All Companies';
    }
    let godownName = 'All Godowns';
    if (godownId) {
      const godownObj = await DB.get('godowns', godownId);
      godownName = godownObj ? (godownObj.chamber_no ? `${godownObj.godown_name} – Ch.${godownObj.chamber_no}` : godownObj.godown_name) : 'All Godowns';
    }

    // Calculate opening balance (all prior transactions)
    let openingBags   = data.priorInwards.reduce((s, i) => s + (i.no_of_bags || 0), 0)
                      - data.priorOutwards.reduce((s, o) => s + (o.no_of_bags || 0), 0);
    let openingWeight = data.priorInwards.reduce((s, i) => s + (i.kanta_weight || 0), 0)
                      - data.priorOutwards.reduce((s, o) => s + (o.kanta_weight || 0), 0);

    // Kanta weight is already stored in quintals — no conversion needed
    const toQtl = (qtl) => qtl;

    // Group inward/outward by date
    const inwardByDate = {};
    data.inwards.forEach(i => {
      if (!inwardByDate[i.date]) inwardByDate[i.date] = { bags: 0, weight: 0 };
      inwardByDate[i.date].bags   += i.no_of_bags || 0;
      inwardByDate[i.date].weight += i.kanta_weight || 0;
    });
    const outwardByDate = {};
    data.outwards.forEach(o => {
      if (!outwardByDate[o.date]) outwardByDate[o.date] = { bags: 0, weight: 0 };
      outwardByDate[o.date].bags   += o.no_of_bags || 0;
      outwardByDate[o.date].weight += o.kanta_weight || 0;
    });

    // Get commodity name
    const commodity = await DB.get('commodities', commodityId);
    const commodityName = commodity
      ? (commodity.variety ? `${commodity.commodity_name} / ${commodity.variety}` : commodity.commodity_name)
      : '—';

    // Build day-by-day table
    const rows = [];
    let totalRent = 0;
    let runningBags   = openingBags;
    let runningWeight = openingWeight;

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
      const displayDate = `${String(day).padStart(2,'0')}-${new Date(year, month - 1).toLocaleString('default', { month: 'short' })}-${String(year).slice(2)}`;

      const opening_bags   = runningBags;
      const opening_weight = runningWeight;

      const inw = inwardByDate[dateStr] || { bags: 0, weight: 0 };
      const out = outwardByDate[dateStr] || { bags: 0, weight: 0 };

      const closing_bags   = opening_bags + inw.bags - out.bags;
      const closing_weight = opening_weight + inw.weight - out.weight;

      const closing_weight_qtl = toQtl(closing_weight);
      const dailyRent = closing_weight_qtl * rate / daysInMonth;
      totalRent += dailyRent;

      rows.push({
        displayDate,
        commodityName,
        opening_bags,
        opening_weight_qtl: toQtl(opening_weight),
        inward_bags: inw.bags,
        inward_weight_qtl: toQtl(inw.weight),
        outward_bags: out.bags,
        outward_weight_qtl: toQtl(out.weight),
        closing_bags,
        closing_weight_qtl,
        rate,
        dailyRent,
      });

      runningBags   = closing_bags;
      runningWeight = closing_weight;
    }

    // Render
    document.getElementById('rent-empty').style.display = 'none';
    document.getElementById('rent-result').style.display = 'block';

    const monthName = new Date(year, month - 1).toLocaleString('default', { month: 'long' });
    document.getElementById('rent-table-title').textContent = `Daily Rent Breakdown — ${monthName} ${year}`;

    SafeHTML.set(document.getElementById('rent-stats'), `
      <div class="stat-card">
        <div class="stat-label">Party</div>
        <div class="stat-value" style="font-size:1.2rem;">${SafeHTML.text(selectedParty.name)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Jeans (Commodity)</div>
        <div class="stat-value" style="font-size:1.2rem;">${SafeHTML.text(commodityName)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Warehousing Company</div>
        <div class="stat-value" style="font-size:1.2rem;">${SafeHTML.text(companyName)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Godown</div>
        <div class="stat-value" style="font-size:1.2rem;">${SafeHTML.text(godownName)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Rate</div>
        <div class="stat-value" style="font-size:1.2rem;">₹${SafeHTML.text(App.formatNumber(rate))}</div>
        <div class="stat-sub">per quintal / month</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Total Rent — ${SafeHTML.text(monthName)}</div>
        <div class="stat-value" style="color:var(--accent);">₹${SafeHTML.text(App.formatNumber(totalRent))}</div>
      </div>
    `);

    const tbody = document.getElementById('rent-table-body');
    SafeHTML.set(tbody, rows.map(r => `
      <tr>
        <td>${SafeHTML.text(r.displayDate)}</td>
        <td>${SafeHTML.text(r.commodityName)}</td>
        <td>${SafeHTML.text(r.opening_bags)}</td>
        <td>${SafeHTML.text(App.formatNumber(r.opening_weight_qtl))}</td>
        <td>${SafeHTML.text(r.inward_bags || '0')}</td>
        <td>${SafeHTML.text(App.formatNumber(r.inward_weight_qtl))}</td>
        <td>${SafeHTML.text(r.outward_bags || '0')}</td>
        <td>${SafeHTML.text(App.formatNumber(r.outward_weight_qtl))}</td>
        <td>${SafeHTML.text(r.closing_bags)}</td>
        <td>${SafeHTML.text(App.formatNumber(r.closing_weight_qtl))}</td>
        <td>${SafeHTML.text(App.formatNumber(r.rate))}</td>
        <td>${SafeHTML.text(App.formatNumber(r.dailyRent))}</td>
      </tr>
    `).join('') + `
      <tr class="rent-total-row">
        <td colspan="11" style="text-align:right;">Total Rent for ${SafeHTML.text(monthName)} ${SafeHTML.text(year)}</td>
        <td>₹${SafeHTML.text(App.formatNumber(totalRent))}</td>
      </tr>
    `);
    let saveCompanyId = companyId;
    if (!saveCompanyId) {
      const ids = new Set([...data.inwards, ...data.outwards, ...data.priorInwards, ...data.priorOutwards]
        .map(row => row.company_id).filter(Boolean));
      if (ids.size === 1) saveCompanyId = [...ids][0];
    }
    const company = saveCompanyId ? await DB.get('warehousing_companies', saveCompanyId) : null;
    const amount = Math.round((totalRent + Number.EPSILON) * 100);
    const hint = document.getElementById('rent-save-hint');
    if (!company) {
      hint.textContent = 'Select one warehousing company and recalculate to save this rent.';
    } else if (!Number.isSafeInteger(amount) || amount < 0) {
      hint.textContent = 'Check the balance and rate before saving.';
    } else {
      lastCalculation = { company_id: saveCompanyId, company_name: company.company_name,
        party_id: party.party_id, party_name: party.name, commodity_id: commodityId,
        godown_id: godownId, period: startDate.slice(0, 7), rate, amount_paise: amount };
      document.getElementById('rent-save-calculated').disabled = false;
      hint.textContent = 'Review the breakdown, then save when ready.';
    }

  }

  App.registerPage(PAGE, { init, show });
})();
