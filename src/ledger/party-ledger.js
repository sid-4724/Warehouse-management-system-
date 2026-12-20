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
          <button class="btn btn-secondary btn-sm" data-print-report="Party Ledger">🖨️ Print</button>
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
    SafeHTML.set(pageEl, buildHTML());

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
      SafeHTML.set(sel, '<option value="">— select company first —</option>');
      sel.disabled = true;
      return;
    }
    const godowns = await DB.getGodownsForCompany(companyId);
    if (godowns.length === 0) {
      SafeHTML.set(sel, '<option value="">— no godowns for this company —</option>');
      sel.disabled = true;
      return;
    }
    SafeHTML.set(sel, '<option value="">All Godowns (this company)</option>');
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
    SafeHTML.set(document.getElementById('pl-stats'), `
      <div class="stat-card">
        <div class="stat-label">Party</div>
        <div class="stat-value" style="font-size:1.3rem;">${SafeHTML.text(party.name)}</div>
        <div class="stat-sub">${SafeHTML.text([party.village, party.phone].filter(Boolean).join(' · '))}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Total Inward Bags${SafeHTML.text(locationFilterActive ? ' (this location)' : '')}</div>
        <div class="stat-value">${SafeHTML.text(App.formatNumber(totalInwardBags, 0))}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Total Released Bags${SafeHTML.text(locationFilterActive ? ' (this location)' : '')}</div>
        <div class="stat-value">${SafeHTML.text(App.formatNumber(totalOutwardBags, 0))}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Current Stock (Bags)${SafeHTML.text(locationFilterActive ? ' (this location)' : '')}</div>
        <div class="stat-value" style="color:var(--accent);">${SafeHTML.text(App.formatNumber(totalRemainingBags, 0))}</div>
      </div>
    `);

    if (commodityData.length === 0) {
      SafeHTML.set(document.getElementById('pl-tabs'), '');
      SafeHTML.set(document.getElementById('pl-tab-content'), `
        <div class="empty-state" style="margin-top:20px;">
          <div class="empty-icon">📦</div>
          <p>${SafeHTML.text(locationFilterActive ? 'This party has no stock or transactions at the selected location' : 'No transactions found for this party')}</p>
        </div>
      `);
      return;
    }

    if (activeTabIdx >= commodityData.length) activeTabIdx = 0;

    // Tabs
    const tabsEl = document.getElementById('pl-tabs');
    SafeHTML.set(tabsEl, commodityData.map((cd, idx) => `
      <button class="tab-btn ${SafeHTML.text(idx === activeTabIdx ? 'active' : '')}" data-idx="${SafeHTML.text(idx)}">
        ${SafeHTML.text(cd.commodity.commodity_name)}${SafeHTML.text(cd.commodity.variety ? ' / ' + cd.commodity.variety : '')}
        <span class="badge badge-green" style="margin-left:6px;">${SafeHTML.text(cd.remaining)}</span>
      </button>
    `).join(''));

    // Tab content
    const contentEl = document.getElementById('pl-tab-content');
    SafeHTML.set(contentEl, commodityData.map((cd, idx) =>
      `<div class="tab-content ${SafeHTML.text(idx === activeTabIdx ? 'active' : '')}" data-idx="${SafeHTML.text(idx)}">${renderCommoditySection(cd)}</div>`
    ).join(''));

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

  function renderCommoditySection(cd) {
    const commodity = cd.commodity;
    const label = commodity.commodity_name + (commodity.variety ? ' / ' + commodity.variety : '');
    function records(title, entries, numberKey) {
      return `
        <div class="card">
          <div class="card-title">${SafeHTML.text(title)} Records — ${SafeHTML.text(label)}</div>
          <div class="table-wrapper">
            <table>
              <thead><tr>
                <th>Gate Pass Number</th><th>Date</th><th>Bags</th>
                <th>Weight (Qtl)</th><th>Kanta Weight (Qtl)</th>
              </tr></thead>
              <tbody>
                ${entries.length ? entries.map(entry => `
                  <tr>
                    <td><strong>${SafeHTML.text(entry.gate_pass_no || entry[numberKey] || '—')}</strong></td>
                    <td>${SafeHTML.text(App.formatDate(entry.date))}</td>
                    <td>${SafeHTML.text(entry.no_of_bags)}</td>
                    <td>${SafeHTML.text(App.formatNumber(entry.weight))}</td>
                    <td>${SafeHTML.text(App.formatNumber(entry.kanta_weight))}</td>
                  </tr>`).join('') : `<tr><td colspan="5" class="table-empty">No ${SafeHTML.text(title.toLowerCase())} records match the current filter</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>`;
    }
    return records('Inward', cd.inwards, 'gate_pass_no') + records('Outward', cd.outwards, 'outward_no');
  }

  App.registerPage(PAGE, { init, show });
})();
