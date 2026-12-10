/* ============================================================
   Party Ledger Page
   ============================================================ */
(function () {
  const PAGE = 'party-ledger';
  let partyAC = null;
  let currentParty = null;
  let activeTabIdx = 0;

  function godownLabel(g) {
    return g.chamber_no ? `${g.godown_name} – Ch.${g.chamber_no}` : g.godown_name;
  }

  function buildHTML() {
    return `
      <div class="page-header">
        <span class="page-icon">📋</span>
        <h2>Party Ledger</h2>
        <div class="header-actions">
          <button class="btn btn-secondary btn-sm" onclick="App.printCurrentPage('Party Ledger')">🖨️ Print</button>
        </div>
      </div>

      <div class="card no-print">
        <div class="form-grid" style="grid-template-columns: 1fr;">
          <div class="form-group autocomplete-wrapper" id="pl-party-wrapper" style="max-width:420px;">
            <label>Search Party</label>
            <input type="text" id="pl-party" placeholder="Type party name to search..." autocomplete="off">
          </div>
        </div>
      </div>

      <div id="pl-content" style="display:none;">
        <!-- Overall summary -->
        <div class="stat-row" id="pl-stats"></div>

        <!-- Company / Godown filter -->
        <div class="card no-print">
          <div class="card-title">Filter Records</div>
          <div class="filter-bar">
            <div class="form-group">
              <label>Warehousing Company</label>
              <select id="pl-filter-company">
                <option value="">All Companies</option>
              </select>
            </div>
            <div class="form-group">
              <label>Godown</label>
              <select id="pl-filter-godown" disabled>
                <option value="">— select company first —</option>
              </select>
            </div>
            <div class="form-group" style="justify-content:flex-end;">
              <label>&nbsp;</label>
              <button class="btn btn-secondary" id="pl-filter-clear">✕ Clear Filters</button>
            </div>
          </div>
        </div>

        <!-- Commodity tabs -->
        <div class="tabs" id="pl-tabs"></div>

        <!-- Tab content area -->
        <div id="pl-tab-content"></div>
      </div>

      <div id="pl-empty" class="empty-state" style="margin-top:40px;">
        <div class="empty-icon">🔍</div>
        <p>Search for a party to view their transaction history</p>
      </div>
    `;
  }

  async function init() {
    const pageEl = document.getElementById('page-' + PAGE);
    pageEl.innerHTML = buildHTML();

    const wrapper = document.getElementById('pl-party-wrapper');
    partyAC = PartyAutocomplete.create(wrapper, onPartySelected);

    document.getElementById('pl-filter-company').addEventListener('change', async function () {
      const companyId = parseInt(this.value) || null;
      await populateGodownFilter(companyId);
      activeTabIdx = 0;
      if (currentParty) await renderPartyData(currentParty);
    });
    document.getElementById('pl-filter-godown').addEventListener('change', async function () {
      activeTabIdx = 0;
      if (currentParty) await renderPartyData(currentParty);
    });
    document.getElementById('pl-filter-clear').addEventListener('click', async function () {
      document.getElementById('pl-filter-company').value = '';
      await populateGodownFilter(null);
      activeTabIdx = 0;
      if (currentParty) await renderPartyData(currentParty);
    });
  }

  async function populateGodownFilter(companyId) {
    const sel = document.getElementById('pl-filter-godown');
    if (!companyId) {
      sel.innerHTML = '<option value="">— select company first —</option>';
      sel.disabled = true;
      return;
    }
    const godowns = await DB.getGodownsForCompany(companyId);
    if (godowns.length === 0) {
      sel.innerHTML = '<option value="">— no godowns for this company —</option>';
      sel.disabled = true;
      return;
    }
    sel.innerHTML = '<option value="">All Godowns (this company)</option>';
    godowns.forEach(g => {
      const opt = document.createElement('option');
      opt.value = g.godown_id;
      opt.textContent = godownLabel(g);
      sel.appendChild(opt);
    });
    sel.disabled = false;
  }

  async function show() {
    if (currentParty) {
      await renderPartyData(currentParty);
    }
  }

  async function onPartySelected(party) {
    currentParty = party;
    activeTabIdx = 0;
    document.getElementById('pl-filter-company').value = '';
    await populateGodownFilter(null);
    await App.populateSelect(document.getElementById('pl-filter-company'), 'warehousing_companies', 'company_id', 'company_name');
    await renderPartyData(party);
  }

  async function renderPartyData(party) {
    document.getElementById('pl-empty').style.display = 'none';
    document.getElementById('pl-content').style.display = 'block';

    const companies = await DB.getAll('warehousing_companies');
    const godowns   = await DB.getAll('godowns');
    const companyMap = Object.fromEntries(companies.map(c => [c.company_id, c.company_name]));
    const godownMap  = Object.fromEntries(godowns.map(g => [g.godown_id, godownLabel(g)]));

    const filterCompany = parseInt(document.getElementById('pl-filter-company').value) || null;
    const filterGodown  = parseInt(document.getElementById('pl-filter-godown').value) || null;
    const locationFilterActive = !!(filterCompany || filterGodown);

    const commodities = await DB.getDistinctCommoditiesForParty(party.party_id);

    // When a company/godown is selected, every number shown (stats, tab
    // badges, and which commodities even appear) should reflect ONLY that
    // location — not the party's totals across every warehousing company.
    let totalRemainingBags = 0;
    let totalInwardBags = 0;
    let totalOutwardBags = 0;

    const commodityData = [];
    for (const c of commodities) {
      const allInwards  = await DB.getInwardsForParty(party.party_id, c.commodity_id);
      const allOutwards = await DB.getOutwardsForParty(party.party_id, c.commodity_id);

      // Apply Company/Godown filter for what's actually DISPLAYED
      const inwards  = allInwards.filter(i =>
        (!filterCompany || i.company_id === filterCompany) &&
        (!filterGodown  || i.godown_id  === filterGodown)
      );
      const outwards = allOutwards.filter(o =>
        (!filterCompany || o.company_id === filterCompany) &&
        (!filterGodown  || o.godown_id  === filterGodown)
      );

      // If a location filter is active and this commodity has no inward or
      // outward records at all at that location, it doesn't belong to this
      // party at that warehousing company/godown — skip it entirely rather
      // than showing an empty "0" tab for it.
      if (locationFilterActive && inwards.length === 0 && outwards.length === 0) {
        continue;
      }

      let inBags = 0, outBags = 0;
      inwards.forEach(i => inBags += i.no_of_bags || 0);
      outwards.forEach(o => outBags += o.no_of_bags || 0);
      const remaining = inBags - outBags;

      totalInwardBags  += inBags;
      totalOutwardBags += outBags;
      totalRemainingBags += remaining;

      commodityData.push({
        commodity: c,
        inwards,
        outwards,
        inBags,
        outBags,
        remaining
      });
    }

    // Stats
    document.getElementById('pl-stats').innerHTML = `
      <div class="stat-card">
        <div class="stat-label">Party</div>
        <div class="stat-value" style="font-size:1.3rem;">${party.name}</div>
        <div class="stat-sub">${[party.village, party.phone].filter(Boolean).join(' · ')}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Total Inward Bags${locationFilterActive ? ' (this location)' : ''}</div>
        <div class="stat-value">${App.formatNumber(totalInwardBags, 0)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Total Released Bags${locationFilterActive ? ' (this location)' : ''}</div>
        <div class="stat-value">${App.formatNumber(totalOutwardBags, 0)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Current Stock (Bags)${locationFilterActive ? ' (this location)' : ''}</div>
        <div class="stat-value" style="color:var(--accent);">${App.formatNumber(totalRemainingBags, 0)}</div>
      </div>
    `;

    if (commodityData.length === 0) {
      document.getElementById('pl-tabs').innerHTML = '';
      document.getElementById('pl-tab-content').innerHTML = `
        <div class="empty-state" style="margin-top:20px;">
          <div class="empty-icon">📦</div>
          <p>${locationFilterActive ? 'This party has no stock or transactions at the selected location' : 'No transactions found for this party'}</p>
        </div>
      `;
      return;
    }

    if (activeTabIdx >= commodityData.length) activeTabIdx = 0;

    // Tabs
    const tabsEl = document.getElementById('pl-tabs');
    tabsEl.innerHTML = commodityData.map((cd, idx) => `
      <button class="tab-btn ${idx === activeTabIdx ? 'active' : ''}" data-idx="${idx}">
        ${cd.commodity.commodity_name}${cd.commodity.variety ? ' / ' + cd.commodity.variety : ''}
        <span class="badge badge-green" style="margin-left:6px;">${cd.remaining}</span>
      </button>
    `).join('');

    // Tab content
    const contentEl = document.getElementById('pl-tab-content');
    contentEl.innerHTML = commodityData.map((cd, idx) =>
      `<div class="tab-content ${idx === activeTabIdx ? 'active' : ''}" data-idx="${idx}">${renderCommoditySection(cd, party, companyMap, godownMap)}</div>`
    ).join('');

    // Tab switching
    tabsEl.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeTabIdx = parseInt(btn.dataset.idx);
        tabsEl.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        contentEl.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        contentEl.querySelector(`.tab-content[data-idx="${btn.dataset.idx}"]`).classList.add('active');
      });
    });
  }

  function renderCommoditySection(cd, party, companyMap, godownMap) {
    return `
      <!-- Inward Records -->
      <div class="card">
        <div class="card-title">Inward Records — ${cd.commodity.commodity_name}${cd.commodity.variety ? ' / ' + cd.commodity.variety : ''}</div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Gate Pass</th>
                <th>Date</th>
                <th>Bags</th>
                <th>Weight (Qtl)</th>
                <th>Kanta Wt. (Qtl)</th>
                <th>Rate</th>
                <th>Freight</th>
                <th>Avg</th>
                <th>Company</th>
                <th>Godown</th>
                <th>Vehicle</th>
                <th>Driver</th>
              </tr>
            </thead>
            <tbody>
              ${cd.inwards.length === 0 ? '<tr><td colspan="12" class="table-empty">No inward records match the current filter</td></tr>' :
                cd.inwards.map(i => `
                  <tr>
                    <td><strong>${i.gate_pass_no || '—'}</strong></td>
                    <td>${App.formatDate(i.date)}</td>
                    <td>${i.no_of_bags}</td>
                    <td>${App.formatNumber(i.weight)}</td>
                    <td>${App.formatNumber(i.kanta_weight)}</td>
                    <td>${App.formatNumber(i.rate)}</td>
                    <td>${App.formatNumber(i.freight)}</td>
                    <td>${App.formatNumber(i.avg, 3)}</td>
                    <td>${companyMap[i.company_id] || '—'}</td>
                    <td>${godownMap[i.godown_id] || '—'}</td>
                    <td>${i.vehicle_no || '—'}</td>
                    <td>${i.driver_name || '—'}</td>
                  </tr>
                `).join('')
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Outward Records -->
      <div class="card">
        <div class="card-title">Outward Records — ${cd.commodity.commodity_name}${cd.commodity.variety ? ' / ' + cd.commodity.variety : ''}</div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Outward #</th>
                <th>Date</th>
                <th>Bags Released</th>
                <th>Weight (Qtl)</th>
                <th>Kanta Wt. (Qtl)</th>
                <th>Avg</th>
                <th>Company</th>
                <th>Godown</th>
                <th>Vehicle</th>
              </tr>
            </thead>
            <tbody>
              ${cd.outwards.length === 0 ? '<tr><td colspan="9" class="table-empty">No outward records match the current filter</td></tr>' :
                cd.outwards.map(o => `
                    <tr>
                      <td><strong>${o.outward_no || '—'}</strong></td>
                      <td>${App.formatDate(o.date)}</td>
                      <td>${o.no_of_bags}</td>
                      <td>${App.formatNumber(o.weight)}</td>
                      <td>${App.formatNumber(o.kanta_weight)}</td>
                      <td>${App.formatNumber(o.avg, 3)}</td>
                      <td>${companyMap[o.company_id] || '—'}</td>
                      <td>${godownMap[o.godown_id] || '—'}</td>
                      <td>${o.vehicle_no || '—'}</td>
                    </tr>
                  `).join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  App.registerPage(PAGE, { init, show });
})();
