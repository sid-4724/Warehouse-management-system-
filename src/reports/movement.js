const MovementReport = (function () {
  const { commodityLabel, godownLabel, wireCompanyGodownCascade } = ReportTools;

  /* ============================================================
     REPORT 1 & 2 — Inward Report / Outward Report
     Matches Excel: Ware Housing Co / Godown Name / Party Name /
     Commodity / Date Range header block, then a table of
     Sr No. | Date | Truck No | Bags | Weight (Kanta)
     ============================================================ */
  async function renderMovementReport(container, type) {
    const isInward = type === 'inward';
    const prefix = isInward ? 'rpi' : 'rpo';
    const title = isInward ? 'Inward Report' : 'Outward Report';

    container.innerHTML = `
      <div class="card no-print">
        <div class="card-title">${title} — Filters</div>
        <div class="filter-bar">
          <div class="form-group">
            <label>Warehousing Company</label>
            <select id="${prefix}-company"><option value="">All Companies</option></select>
          </div>
          <div class="form-group">
            <label>Godown</label>
            <select id="${prefix}-godown" disabled><option value="">All Godowns</option></select>
          </div>
          <div class="form-group">
            <label>Party</label>
            <select id="${prefix}-party"><option value="">All Parties</option></select>
          </div>
          <div class="form-group">
            <label>Commodity</label>
            <select id="${prefix}-commodity"><option value="">All Commodities</option></select>
          </div>
          <div class="form-group">
            <label>From Date</label>
            <input type="date" id="${prefix}-date-from">
          </div>
          <div class="form-group">
            <label>To Date</label>
            <input type="date" id="${prefix}-date-to">
          </div>
          <div class="form-group" style="justify-content:flex-end;">
            <label>&nbsp;</label>
            <button class="btn btn-primary" id="${prefix}-generate">📑 Generate Report</button>
          </div>
        </div>
      </div>
      <div id="${prefix}-output"></div>
    `;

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

    const totalBags   = rows.reduce((s, r) => s + (r.no_of_bags || 0), 0);
    const totalWeight = rows.reduce((s, r) => s + (r.kanta_weight || 0), 0);

    const output = document.getElementById(`${prefix}-output`);
    output.innerHTML = `
      <div class="card">
        <div style="padding:0 0 12px;">
          <h1 style="text-align:left; font-size:1.1rem; color:var(--text-heading);">${isInward ? 'Inward' : 'Outward'} Report</h1>
        </div>
        <div style="font-size:0.85rem; line-height:1.9; margin-bottom:16px;">
          <div><strong>Ware Housing Co:</strong> ${companyName}</div>
          <div><strong>Godown Name:</strong> ${godownName}</div>
          <div><strong>Party Name:</strong> ${partyName}</div>
          <div><strong>Commodity:</strong> ${commodityName}</div>
          <div><strong>Date Range:</strong> ${dateRangeText}</div>
        </div>
        <div class="header-actions no-print" style="margin-bottom:12px;">
          <button class="btn btn-secondary btn-sm" onclick="App.printCurrentPage('${isInward ? 'Inward' : 'Outward'} Report')">🖨️ Print</button>
        </div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Sr No.</th>
                <th>Date</th>
                <th>Truck No</th>
                <th>Bags</th>
                <th>Weight (Kanta)</th>
              </tr>
            </thead>
            <tbody>
              ${rows.length === 0 ? '<tr><td colspan="5" class="table-empty">No records match the selected filters</td></tr>' :
                rows.map((r, idx) => `
                  <tr>
                    <td>${idx + 1}</td>
                    <td>${App.formatDate(r.date)}</td>
                    <td>${r.vehicle_no || '—'}</td>
                    <td>${r.no_of_bags}</td>
                    <td>${App.formatNumber(r.kanta_weight)}</td>
                  </tr>
                `).join('')
              }
            </tbody>
            ${rows.length > 0 ? `
            <tfoot>
              <tr class="rent-total-row">
                <td colspan="3"><strong>Total</strong></td>
                <td><strong>${totalBags}</strong></td>
                <td><strong>${App.formatNumber(totalWeight)}</strong></td>
              </tr>
            </tfoot>` : ''}
          </table>
        </div>
      </div>
    `;
  }

  return { render: renderMovementReport };
})();
