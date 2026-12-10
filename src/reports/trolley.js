(function () {
  const { commodityLabel, godownLabel } = ReportTools;

  /* ============================================================
     REPORT 6 — Trolley Report
     Matches the client's "Trolley Wise Detail" Excel format:
     Date | G.P. | Jeans | Trolley No. | Bags | Weight | Rate |
     Freight | Godown | Company | Stock Party Name | Kanta Weight | Avg

     Filters: Date range + Type (Inward / Outward / Inward+Outward).
     A single Rate is entered once for the whole report ("asking the
     rent") and applied uniformly: Freight = Weight × Rate (the plain
     Weight field, NOT Kanta Weight — Kanta Weight is only used for Avg,
     same convention as the rest of the app).
     ============================================================ */
  async function renderTrolleyReport(container) {
    container.innerHTML = `
      <div class="card no-print">
        <div class="card-title">Trolley Report — Filters</div>
        <div class="filter-bar">
          <div class="form-group">
            <label>Stock Type</label>
            <select id="rpt-type">
              <option value="inward">Stock Inward</option>
              <option value="outward">Stock Outward</option>
              <option value="both">Stock Inward + Outward</option>
            </select>
          </div>
          <div class="form-group">
            <label>From Date</label>
            <input type="date" id="rpt-date-from">
          </div>
          <div class="form-group">
            <label>To Date</label>
            <input type="date" id="rpt-date-to">
          </div>
          <div class="form-group">
            <label>Godown</label>
            <select id="rpt-godown">
              <option value="">All Godowns</option>
            </select>
          </div>
          <div class="form-group">
            <label>Commodity</label>
            <select id="rpt-commodity">
              <option value="">All Commodities</option>
            </select>
          </div>
          <div class="form-group">
            <label>Rate (₹ / Qtl)</label>
            <input type="number" id="rpt-rate" step="0.01" min="0" placeholder="Enter rent/rate">
          </div>
          <div class="form-group" style="justify-content:flex-end;">
            <label>&nbsp;</label>
            <button class="btn btn-primary" id="rpt-generate">📑 Generate Report</button>
          </div>
        </div>
      </div>
      <div id="rpt-output"></div>
    `;

    await refreshTrolleyFilterOptions();
    document.getElementById('rpt-generate').addEventListener('click', generateTrolleyReport);
  }

  async function refreshTrolleyFilterOptions() {
    const gSel = document.getElementById('rpt-godown');
    const cSel = document.getElementById('rpt-commodity');
    if (!gSel || !cSel) return;

    const keepGodown = gSel.value;
    const godowns = await DB.getAll('godowns');
    gSel.innerHTML = '<option value="">All Godowns</option>';
    godowns.forEach(g => {
      const opt = document.createElement('option');
      opt.value = g.godown_id;
      opt.textContent = godownLabel(g);
      gSel.appendChild(opt);
    });
    gSel.value = keepGodown;

    const keepCommodity = cSel.value;
    const commodities = await DB.getAll('commodities');
    cSel.innerHTML = '<option value="">All Commodities</option>';
    commodities.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.commodity_id;
      opt.textContent = commodityLabel(c);
      cSel.appendChild(opt);
    });
    cSel.value = keepCommodity;
  }

  async function generateTrolleyReport() {
    const type = document.getElementById('rpt-type').value;
    const dateFrom = document.getElementById('rpt-date-from').value;
    const dateTo   = document.getElementById('rpt-date-to').value;
    const godownId    = parseInt(document.getElementById('rpt-godown').value) || null;
    const commodityId = parseInt(document.getElementById('rpt-commodity').value) || null;
    const rate = parseFloat(document.getElementById('rpt-rate').value) || 0;

    if (!rate || rate <= 0) {
      App.showToast('Please enter a rate to calculate freight', 'error');
      return;
    }

    const inwards  = type === 'outward' ? [] : (await DB.getAll('inward')).map(r => ({ ...r, _type: 'Inward', _ref: r.gate_pass_no }));
    const outwards = type === 'inward'  ? [] : (await DB.getAll('outward')).map(r => ({ ...r, _type: 'Outward', _ref: r.outward_no }));
    const combined = [...inwards, ...outwards];

    const parties      = await DB.getAll('parties');
    const commodities  = await DB.getAll('commodities');
    const companies     = await DB.getAll('warehousing_companies');
    const godowns        = await DB.getAll('godowns');
    const partyMap     = Object.fromEntries(parties.map(p => [p.party_id, p.name]));
    const commodityMap = Object.fromEntries(commodities.map(c => [c.commodity_id, commodityLabel(c)]));
    const companyMap   = Object.fromEntries(companies.map(c => [c.company_id, c.company_name]));
    const godownMap    = Object.fromEntries(godowns.map(g => [g.godown_id, godownLabel(g)]));

    let rows = combined.filter(r => {
      if (dateFrom && (r.date || '') < dateFrom) return false;
      if (dateTo && (r.date || '') > dateTo) return false;
      if (godownId && r.godown_id !== godownId) return false;
      if (commodityId && r.commodity_id !== commodityId) return false;
      return true;
    });

    rows.sort((a, b) => {
      const dc = (a.date || '').localeCompare(b.date || '');
      return dc !== 0 ? dc : String(a._ref || '').localeCompare(String(b._ref || ''));
    });

    rows = rows.map(r => {
      const weight = r.weight || 0;
      const bags = r.no_of_bags || 0;
      return {
        ...r,
        _freight: weight * rate,
        _avg: bags > 0 ? (r.kanta_weight || 0) / bags : 0,
      };
    });

    const totalBags       = rows.reduce((s, r) => s + (r.no_of_bags || 0), 0);
    const totalWeight     = rows.reduce((s, r) => s + (r.weight || 0), 0);
    const totalFreight    = rows.reduce((s, r) => s + r._freight, 0);
    const totalKantaWeight = rows.reduce((s, r) => s + (r.kanta_weight || 0), 0);

    const typeLabel = type === 'inward' ? 'Stock Inward' : type === 'outward' ? 'Stock Outward' : 'Stock Inward + Outward';
    const dateRangeText = (dateFrom || dateTo) ? `${dateFrom ? App.formatDate(dateFrom) : '…'} to ${dateTo ? App.formatDate(dateTo) : '…'}` : 'All Dates';
    const godownName    = godownId ? (godownMap[godownId] || '—') : 'All Godowns';
    const commodityName = commodityId ? (commodityMap[commodityId] || '—') : 'All Commodities';

    const output = document.getElementById('rpt-output');
    output.innerHTML = `
      <div class="card">
        <div style="padding:0 0 12px;">
          <h1 style="text-align:left; font-size:1.1rem; color:var(--text-heading);">Trolley Report</h1>
        </div>
        <div style="font-size:0.85rem; line-height:1.9; margin-bottom:16px;">
          <div><strong>Stock Type:</strong> ${typeLabel}</div>
          <div><strong>Date Range:</strong> ${dateRangeText}</div>
          <div><strong>Godown:</strong> ${godownName}</div>
          <div><strong>Commodity:</strong> ${commodityName}</div>
          <div><strong>Rate (₹/Qtl):</strong> ${App.formatNumber(rate)}</div>
        </div>
        <div class="header-actions no-print" style="margin-bottom:12px;">
          <button class="btn btn-secondary btn-sm" onclick="App.printCurrentPage('Trolley Report')">🖨️ Print</button>
        </div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>G.P. / No.</th>
                ${type === 'both' ? '<th>Type</th>' : ''}
                <th>Jeans</th>
                <th>Trolley No.</th>
                <th>Bags</th>
                <th>Weight</th>
                <th>Rate</th>
                <th>Freight</th>
                <th>Godown</th>
                <th>Company</th>
                <th>Stock Party Name</th>
                <th>Kanta Weight</th>
                <th>Avg</th>
              </tr>
            </thead>
            <tbody>
              ${rows.length === 0 ? `<tr><td colspan="${type === 'both' ? 13 : 12}" class="table-empty">No records match the selected filters</td></tr>` :
                rows.map(r => `
                  <tr>
                    <td>${App.formatDate(r.date)}</td>
                    <td>${r._ref || '—'}</td>
                    ${type === 'both' ? `<td>${r._type}</td>` : ''}
                    <td>${commodityMap[r.commodity_id] || '—'}</td>
                    <td>${r.vehicle_no || '—'}</td>
                    <td>${r.no_of_bags}</td>
                    <td>${App.formatNumber(r.weight)}</td>
                    <td>${App.formatNumber(rate)}</td>
                    <td>${App.formatNumber(r._freight)}</td>
                    <td>${godownMap[r.godown_id] || '—'}</td>
                    <td>${companyMap[r.company_id] || '—'}</td>
                    <td>${partyMap[r.party_id] || '—'}</td>
                    <td>${App.formatNumber(r.kanta_weight)}</td>
                    <td>${App.formatNumber(r._avg, 3)}</td>
                  </tr>
                `).join('')
              }
            </tbody>
            ${rows.length > 0 ? `
            <tfoot>
              <tr class="rent-total-row">
                <td colspan="${type === 'both' ? 5 : 4}"><strong>Total</strong></td>
                <td><strong>${totalBags}</strong></td>
                <td><strong>${App.formatNumber(totalWeight)}</strong></td>
                <td></td>
                <td><strong>${App.formatNumber(totalFreight)}</strong></td>
                <td colspan="3"></td>
                <td><strong>${App.formatNumber(totalKantaWeight)}</strong></td>
                <td></td>
              </tr>
            </tfoot>` : ''}
          </table>
        </div>
      </div>
    `;
  }

  var trolleyPage = {
    async init() {
      var el = document.getElementById('page-trolley-report');
      el.innerHTML = `
        <div class="page-header">
          <span class="page-icon">🚛</span>
          <h2>Trolley Report</h2>
        </div>
        <div id="trolley-report-content"></div>
      `;
      await renderTrolleyReport(document.getElementById('trolley-report-content'));
    },
    async show() {
      await refreshTrolleyFilterOptions();
    }
  };
  App.registerPage('trolley-report', trolleyPage);
})();
