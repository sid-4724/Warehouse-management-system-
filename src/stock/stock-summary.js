/* ============================================================
   Stock Summary Page
   Aggregated per Party + Commodity (no lot-level tracking).
   Each row also lists the godown/company locations where
   inward stock for that party+commodity was recorded.
   ============================================================ */
(function () {
  const PAGE = 'stock-summary';

  function buildHTML() {
    return `
      <div class="page-header">
        <span class="page-icon">📊</span>
        <h2>Stock Summary</h2>
        <div class="header-actions">
          <button class="btn btn-secondary btn-sm" data-print-report="Stock Summary">🖨️ Print</button>
        </div>
      </div>

      <div class="stat-row" id="ss-stats"></div>

      <div class="card">
        <div class="card-title">Filters</div>
        <div class="filter-bar">
          <div class="form-group">
            <label>Godown</label>
            <select id="ss-filter-godown">
              <option value="">All Godowns</option>
            </select>
          </div>
          <div class="form-group">
            <label>Commodity</label>
            <select id="ss-filter-commodity">
              <option value="">All Commodities</option>
            </select>
          </div>
          <div class="form-group">
            <label>Party</label>
            <select id="ss-filter-party">
              <option value="">All Parties</option>
            </select>
          </div>
          <div class="form-group" style="justify-content:flex-end;">
            <label>&nbsp;</label>
            <button class="btn btn-secondary" id="ss-refresh">🔄 Refresh</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-title">Current Stock (by Party + Commodity)</div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Party</th>
                <th>Commodity</th>
                <th>Inward Bags</th>
                <th>Outward Bags</th>
                <th>Remaining Bags</th>
                <th>Remaining Kanta Weight (Qtl)</th>
                <th>Stored At (Godown – Company)</th>
              </tr>
            </thead>
            <tbody id="ss-table-body">
              <tr><td colspan="7" class="table-empty">Loading...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  async function init() {
    const pageEl = document.getElementById('page-' + PAGE);
    SafeHTML.set(pageEl, buildHTML());

    document.getElementById('ss-refresh').addEventListener('click', refresh);
    document.getElementById('ss-filter-godown').addEventListener('change', applyFilter);
    document.getElementById('ss-filter-commodity').addEventListener('change', applyFilter);
    document.getElementById('ss-filter-party').addEventListener('change', applyFilter);
  }

  let fullData = [];

  async function show() {
    await loadFilters();
    await refresh();
  }

  async function loadFilters() {
    // Godowns
    const godowns = await DB.getAll('godowns');
    const gSel = document.getElementById('ss-filter-godown');
    SafeHTML.set(gSel, '<option value="">All Godowns</option>');
    godowns.forEach(g => {
      const opt = document.createElement('option');
      opt.value = g.godown_id;
      opt.textContent = g.chamber_no ? `${g.godown_name} – Ch.${g.chamber_no}` : g.godown_name;
      gSel.appendChild(opt);
    });

    // Commodities
    const commodities = await DB.getAll('commodities');
    const cSel = document.getElementById('ss-filter-commodity');
    SafeHTML.set(cSel, '<option value="">All Commodities</option>');
    commodities.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.commodity_id;
      opt.textContent = c.variety ? `${c.commodity_name} / ${c.variety}` : c.commodity_name;
      cSel.appendChild(opt);
    });

    // Parties
    const parties = await DB.getAll('parties');
    const pSel = document.getElementById('ss-filter-party');
    SafeHTML.set(pSel, '<option value="">All Parties</option>');
    parties.sort((a, b) => a.name.localeCompare(b.name));
    parties.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.party_id;
      opt.textContent = p.name;
      pSel.appendChild(opt);
    });
  }

  async function refresh() {
    fullData = await DB.getStockSummary();
    applyFilter();
  }

  function applyFilter() {
    const godownId    = parseInt(document.getElementById('ss-filter-godown').value) || null;
    const commodityId = parseInt(document.getElementById('ss-filter-commodity').value) || null;
    const partyId     = parseInt(document.getElementById('ss-filter-party').value) || null;

    let filtered = fullData;
    if (godownId)    filtered = filtered.filter(r => r.locations.some(l => l.godown_id === godownId));
    if (commodityId) filtered = filtered.filter(r => r.commodity_id === commodityId);
    if (partyId)     filtered = filtered.filter(r => r.party_id === partyId);

    // Stats
    const totalRemainingBags   = filtered.reduce((s, r) => s + r.remaining_bags, 0);
    const totalRemainingWeight = filtered.reduce((s, r) => s + r.remaining_kanta_weight, 0);
    const totalInward   = filtered.reduce((s, r) => s + r.inward_bags, 0);
    const totalOutward  = filtered.reduce((s, r) => s + r.outward_bags, 0);
    const uniqueParties = new Set(filtered.map(r => r.party_id)).size;

    SafeHTML.set(document.getElementById('ss-stats'), `
      <div class="stat-card">
        <div class="stat-label">Remaining Stock</div>
        <div class="stat-value" style="color:var(--accent);">${SafeHTML.text(App.formatNumber(totalRemainingBags, 0))}</div>
        <div class="stat-sub">bags (${SafeHTML.text(App.formatNumber(totalRemainingWeight))} Qtl)</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Total Inward</div>
        <div class="stat-value">${SafeHTML.text(App.formatNumber(totalInward, 0))}</div>
        <div class="stat-sub">bags</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Total Released</div>
        <div class="stat-value">${SafeHTML.text(App.formatNumber(totalOutward, 0))}</div>
        <div class="stat-sub">bags</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Active Parties</div>
        <div class="stat-value">${SafeHTML.text(uniqueParties)}</div>
        <div class="stat-sub">with stock</div>
      </div>
    `);

    // Table
    const tbody = document.getElementById('ss-table-body');
    if (filtered.length === 0) {
      SafeHTML.set(tbody, '<tr><td colspan="7" class="table-empty">No stock found</td></tr>');
      return;
    }

    filtered.sort((a, b) => {
      const pn = a.party_name.localeCompare(b.party_name);
      if (pn !== 0) return pn;
      return a.commodity_name.localeCompare(b.commodity_name);
    });

    SafeHTML.set(tbody, filtered.map(r => {
      const locationsText = r.locations.length === 0
        ? '—'
        : r.locations.map(l => `${SafeHTML.text(l.godown_name)} – ${SafeHTML.text(l.company_name)} (${SafeHTML.text(l.bags)} bags)`).join('<br>');
      return `
      <tr>
        <td>${SafeHTML.text(r.party_name)}</td>
        <td>${SafeHTML.text(r.commodity_name)}</td>
        <td>${SafeHTML.text(r.inward_bags)}</td>
        <td>${SafeHTML.text(r.outward_bags)}</td>
        <td><strong style="color:var(--accent)">${SafeHTML.text(r.remaining_bags)}</strong></td>
        <td>${SafeHTML.text(App.formatNumber(r.remaining_kanta_weight))}</td>
        <td style="font-size:0.82rem;">${locationsText}</td>
      </tr>
    `; }).join(''));
  }

  App.registerPage(PAGE, { init, show });
})();
