const StockSummaryReport = (function () {
  const { commodityLabel } = ReportTools;

  /* ============================================================
     REPORT 5 — Stock Summary Report
     Date | Inward (Bags, Weight) | Outward (Bags, Weight) |
     Balance (Bags, Weight) — day-by-day for a Party + Commodity,
     optionally narrowed to one Warehousing Company.
     ============================================================ */
  let ssPartyAC = null;
  let ssSelectedParty = null;

  async function renderStockSummaryReport(container) {
    container.innerHTML = `
      <div class="card no-print">
        <div class="card-title">Stock Summary Report — Filters</div>
        <div class="filter-bar">
          <div class="form-group autocomplete-wrapper" id="rps-party-wrapper">
            <label>Party</label>
            <input type="text" id="rps-party" placeholder="Type to search..." autocomplete="off">
          </div>
          <div class="form-group">
            <label>Commodity</label>
            <select id="rps-commodity" disabled><option value="">— first select party —</option></select>
          </div>
          <div class="form-group">
            <label>Warehousing Company</label>
            <select id="rps-company"><option value="">All Companies</option></select>
          </div>
          <div class="form-group">
            <label>From Date</label>
            <input type="date" id="rps-date-from">
          </div>
          <div class="form-group">
            <label>To Date</label>
            <input type="date" id="rps-date-to">
          </div>
          <div class="form-group" style="justify-content:flex-end;">
            <label>&nbsp;</label>
            <button class="btn btn-primary" id="rps-generate">📑 Generate Report</button>
          </div>
        </div>
      </div>
      <div id="rps-output"></div>
    `;

    ssSelectedParty = null;
    const wrapper = document.getElementById('rps-party-wrapper');
    ssPartyAC = PartyAutocomplete.create(wrapper, async party => {
      ssSelectedParty = party;
      const commodities = await DB.getDistinctCommoditiesForParty(party.party_id);
      const sel = document.getElementById('rps-commodity');
      sel.innerHTML = '<option value="">— select commodity —</option>';
      commodities.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.commodity_id;
        opt.textContent = commodityLabel(c);
        sel.appendChild(opt);
      });
      sel.disabled = false;
    });

    await App.populateSelect(document.getElementById('rps-company'), 'warehousing_companies', 'company_id', 'company_name');
    document.getElementById('rps-generate').addEventListener('click', generateStockSummaryReport);
  }

  async function generateStockSummaryReport() {
    const output = document.getElementById('rps-output');
    if (!ssSelectedParty) { App.showToast('Please select a party', 'error'); return; }
    const commodityId = parseInt(document.getElementById('rps-commodity').value);
    if (!commodityId) { App.showToast('Please select a commodity', 'error'); return; }

    const companyId = parseInt(document.getElementById('rps-company').value) || null;
    let dateFrom = document.getElementById('rps-date-from').value;
    let dateTo   = document.getElementById('rps-date-to').value;
    if (!dateFrom || !dateTo) {
      const today = new Date();
      dateFrom = dateFrom || `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
      dateTo   = dateTo   || App.today();
    }

    const data = await DB.getTransactionsInRange(ssSelectedParty.party_id, commodityId, dateFrom, dateTo);

    let inwards  = data.inwards;
    let outwards = data.outwards;
    let priorInwards  = data.priorInwards;
    let priorOutwards = data.priorOutwards;

    if (companyId) {
      inwards       = inwards.filter(i => i.company_id === companyId);
      outwards      = outwards.filter(o => o.company_id === companyId);
      priorInwards  = priorInwards.filter(i => i.company_id === companyId);
      priorOutwards = priorOutwards.filter(o => o.company_id === companyId);
    }

    let openingBags   = priorInwards.reduce((s, i) => s + (i.no_of_bags || 0), 0)
                      - priorOutwards.reduce((s, o) => s + (o.no_of_bags || 0), 0);
    let openingWeight = priorInwards.reduce((s, i) => s + (i.kanta_weight || 0), 0)
                      - priorOutwards.reduce((s, o) => s + (o.kanta_weight || 0), 0);

    const inwardByDate = {};
    inwards.forEach(i => {
      if (!inwardByDate[i.date]) inwardByDate[i.date] = { bags: 0, weight: 0 };
      inwardByDate[i.date].bags   += i.no_of_bags || 0;
      inwardByDate[i.date].weight += i.kanta_weight || 0;
    });
    const outwardByDate = {};
    outwards.forEach(o => {
      if (!outwardByDate[o.date]) outwardByDate[o.date] = { bags: 0, weight: 0 };
      outwardByDate[o.date].bags   += o.no_of_bags || 0;
      outwardByDate[o.date].weight += o.kanta_weight || 0;
    });

    const rows = [];
    let runningBags = openingBags;
    let runningWeight = openingWeight;

    const start = new Date(dateFrom + 'T00:00:00');
    const end   = new Date(dateTo + 'T00:00:00');
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      const inw = inwardByDate[dateStr] || { bags: 0, weight: 0 };
      const outw = outwardByDate[dateStr] || { bags: 0, weight: 0 };
      runningBags   += inw.bags - outw.bags;
      runningWeight += inw.weight - outw.weight;
      rows.push({
        date: dateStr,
        inwardBags: inw.bags, inwardWeight: inw.weight,
        outwardBags: outw.bags, outwardWeight: outw.weight,
        balanceBags: runningBags, balanceWeight: runningWeight,
      });
    }

    const companies = await DB.getAll('warehousing_companies');
    const companyMap = Object.fromEntries(companies.map(c => [c.company_id, c.company_name]));
    const companyName = companyId ? (companyMap[companyId] || '—') : 'All Companies';

    output.innerHTML = `
      <div class="card">
        <div style="padding:0 0 12px;">
          <h1 style="text-align:left; font-size:1.1rem; color:var(--text-heading);">Stock Summary Report</h1>
        </div>
        <div style="font-size:0.85rem; line-height:1.9; margin-bottom:16px;">
          <div><strong>Party:</strong> ${ssSelectedParty.name}</div>
          <div><strong>Commodity:</strong> ${commodityLabel(await DB.get('commodities', commodityId))}</div>
          <div><strong>Warehousing Company:</strong> ${companyName}</div>
          <div><strong>Date Range:</strong> ${App.formatDate(dateFrom)} to ${App.formatDate(dateTo)}</div>
          <div><strong>Opening Balance:</strong> ${openingBags} bags (${App.formatNumber(openingWeight)} qtl)</div>
        </div>
        <div class="header-actions no-print" style="margin-bottom:12px;">
          <button class="btn btn-secondary btn-sm" onclick="App.printCurrentPage('Stock Summary Report')">🖨️ Print</button>
        </div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th rowspan="2" style="vertical-align:middle;">Date</th>
                <th colspan="2" style="text-align:center;">Inward</th>
                <th colspan="2" style="text-align:center;">Outward</th>
                <th colspan="2" style="text-align:center;">Balance</th>
              </tr>
              <tr>
                <th>Bags</th><th>Weight</th>
                <th>Bags</th><th>Weight</th>
                <th>Bags</th><th>Weight</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map(r => `
                <tr>
                  <td>${App.formatDate(r.date)}</td>
                  <td>${r.inwardBags || ''}</td>
                  <td>${r.inwardWeight ? App.formatNumber(r.inwardWeight) : ''}</td>
                  <td>${r.outwardBags || ''}</td>
                  <td>${r.outwardWeight ? App.formatNumber(r.outwardWeight) : ''}</td>
                  <td><strong>${r.balanceBags}</strong></td>
                  <td><strong>${App.formatNumber(r.balanceWeight)}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  return { render: renderStockSummaryReport };
})();
