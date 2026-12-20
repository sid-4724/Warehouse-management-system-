const MovementReport = (function () {
  const { commodityLabel, godownLabel, wireCompanyGodownCascade } = ReportTools;

  /* ============================================================
     REPORT 1 & 2 — Inward Report / Outward Report
     Party, commodity, warehousing company, godown and date.
     ============================================================ */
  async function renderMovementReport(container, type) {
    const isInward = type === 'inward';
    const prefix = isInward ? 'rpi' : 'rpo';
    const title = isInward ? 'Inward Report' : 'Outward Report';

    SafeHTML.set(container, `
      <div class="card no-print">
        <div class="card-title">${SafeHTML.text(title)} — Filters</div>
        <div class="filter-bar">
          <div class="form-group">
            <label>Warehousing Company</label>
            <select id="${SafeHTML.text(prefix)}-company"><option value="">All Companies</option></select>
          </div>
          <div class="form-group">
            <label>Godown</label>
            <select id="${SafeHTML.text(prefix)}-godown" disabled><option value="">All Godowns</option></select>
          </div>
          <div class="form-group">
            <label>Party</label>
            <select id="${SafeHTML.text(prefix)}-party"><option value="">All Parties</option></select>
          </div>
          <div class="form-group">
            <label>Commodity</label>
            <select id="${SafeHTML.text(prefix)}-commodity"><option value="">All Commodities</option></select>
          </div>
          <div class="form-group">
            <label>From Date</label>
            <input type="date" id="${SafeHTML.text(prefix)}-date-from">
          </div>
          <div class="form-group">
            <label>To Date</label>
            <input type="date" id="${SafeHTML.text(prefix)}-date-to">
          </div>
          <div class="form-group" style="justify-content:flex-end;">
            <label>&nbsp;</label>
            <button class="btn btn-primary" id="${SafeHTML.text(prefix)}-generate">📑 Generate Report</button>
          </div>
        </div>
      </div>
      <div id="${SafeHTML.text(prefix)}-output"></div>
    `);

    await wireCompanyGodownCascade(`${prefix}-company`, `${prefix}-godown`);
    await App.populateSelect(document.getElementById(`${prefix}-party`), 'parties', 'party_id', 'name');
    await App.populateSelect(document.getElementById(`${prefix}-commodity`), 'commodities', 'commodity_id', commodityLabel);

    document.getElementById(`${prefix}-generate`).addEventListener('click', () => generateMovementReport(prefix, isInward));
  }

  async function generateMovementReport(prefix, isInward) {
    const companyId    = parseInt(document.getElementById(`${prefix}-company`).value) || null;
    const godownId      = parseInt(document.getElementById(`${prefix}-godown`).value) || null;
    const partyId        = parseInt(document.getElementById(`${prefix}-party`).value) || null;
    const commodityId    = parseInt(document.getElementById(`${prefix}-commodity`).value) || null;
    const dateFrom = document.getElementById(`${prefix}-date-from`).value;
    const dateTo   = document.getElementById(`${prefix}-date-to`).value;

    const storeName = isInward ? 'inward' : 'outward';
    const all = await DB.getAll(storeName);
    const parties     = await DB.getAll('parties');
    const commodities = await DB.getAll('commodities');
    const companies    = await DB.getAll('warehousing_companies');
    const godowns       = await DB.getAll('godowns');

    const partyMap     = Object.fromEntries(parties.map(p => [p.party_id, p.name]));
    const commodityMap = Object.fromEntries(commodities.map(c => [c.commodity_id, commodityLabel(c)]));
    const companyMap   = Object.fromEntries(companies.map(c => [c.company_id, c.company_name]));
    const godownMap    = Object.fromEntries(godowns.map(g => [g.godown_id, godownLabel(g)]));

    let rows = all.filter(r => {
      if (companyId && r.company_id !== companyId) return false;
      if (godownId && r.godown_id !== godownId) return false;
      if (partyId && r.party_id !== partyId) return false;
      if (commodityId && r.commodity_id !== commodityId) return false;
      if (dateFrom && (r.date || '') < dateFrom) return false;
      if (dateTo && (r.date || '') > dateTo) return false;
      return true;
    });

    rows.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    const companyName   = companyId ? (companyMap[companyId] || '—') : 'All Companies';
    const godownName     = godownId ? (godownMap[godownId] || '—') : 'All Godowns';
    const partyName       = partyId ? (partyMap[partyId] || '—') : 'All Parties';
    const commodityName   = commodityId ? (commodityMap[commodityId] || '—') : 'All Commodities';
    const dateRangeText = (dateFrom || dateTo) ? `${dateFrom ? App.formatDate(dateFrom) : '…'} to ${dateTo ? App.formatDate(dateTo) : '…'}` : 'All Dates';

    const output = document.getElementById(`${prefix}-output`);
    SafeHTML.set(output, `
      <div class="card movement-report-output">
        <div style="padding:0 0 12px;">
          <h1 style="text-align:left; font-size:1.1rem; color:var(--text-heading);">${SafeHTML.text(isInward ? 'Inward' : 'Outward')} Report</h1>
        </div>
        <div style="font-size:0.85rem; line-height:1.9; margin-bottom:16px;">
          <div><strong>Ware Housing Co:</strong> ${SafeHTML.text(companyName)}</div>
          <div><strong>Godown Name:</strong> ${SafeHTML.text(godownName)}</div>
          <div><strong>Party Name:</strong> ${SafeHTML.text(partyName)}</div>
          <div><strong>Commodity:</strong> ${SafeHTML.text(commodityName)}</div>
          <div><strong>Date Range:</strong> ${SafeHTML.text(dateRangeText)}</div>
        </div>
        <div class="header-actions no-print" style="margin-bottom:12px;">
          <button class="btn btn-secondary btn-sm" data-print-report="${SafeHTML.text(isInward ? 'Inward' : 'Outward')} Report">🖨️ Print</button>
        </div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr><th>SR NO.</th><th>DATE</th><th>TRUCK NO.</th><th>BAGS</th><th>WEIGHT (KANTA)</th></tr>
            </thead>
            <tbody>
              ${rows.length === 0 ? '<tr><td colspan="5" class="table-empty">No records match the selected filters</td></tr>' :
                rows.map((r, index) => `
                  <tr><td>${SafeHTML.text(index + 1)}</td><td>${SafeHTML.text(App.formatDate(r.date))}</td><td>${SafeHTML.text(r.vehicle_no || r.truck_no || '—')}</td><td>${SafeHTML.text(App.formatNumber(r.no_of_bags))}</td><td>${SafeHTML.text(App.formatNumber(r.kanta_weight))}</td></tr>
                `).join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `);
  }

  return { render: renderMovementReport };
})();
