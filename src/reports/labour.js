const LabourReport = (function () {
  const { commodityLabel, godownLabel, wireCompanyGodownCascade } = ReportTools;

  /* ============================================================
     REPORT 4 — Labour Report
     Sr No | Date | Labour Name | Ware Housing Co | Godown Name |
     Commodity | Bags   (Inward + Outward combined)
     ============================================================ */
  async function renderLabourReport(container) {
    SafeHTML.set(container, `
      <div class="card no-print">
        <div class="card-title">Labour Report — Filters</div>
        <div class="filter-bar">
          <div class="form-group">
            <label>Labour Name</label>
            <select id="rpl-labour"><option value="">All Labour</option></select>
          </div>
          <div class="form-group">
            <label>Warehousing Company</label>
            <select id="rpl-company"><option value="">All Companies</option></select>
          </div>
          <div class="form-group">
            <label>Godown</label>
            <select id="rpl-godown" disabled><option value="">All Godowns</option></select>
          </div>
          <div class="form-group">
            <label>From Date</label>
            <input type="date" id="rpl-date-from">
          </div>
          <div class="form-group">
            <label>To Date</label>
            <input type="date" id="rpl-date-to">
          </div>
          <div class="form-group" style="justify-content:flex-end;">
            <label>&nbsp;</label>
            <button class="btn btn-primary" id="rpl-generate">📑 Generate Report</button>
          </div>
        </div>
      </div>
      <div id="rpl-output"></div>
    `);

    await wireCompanyGodownCascade('rpl-company', 'rpl-godown');
    await App.populateSelect(document.getElementById('rpl-labour'), 'labours', 'labour_name', 'labour_name');
    document.getElementById('rpl-generate').addEventListener('click', generateLabourReport);
  }

  async function generateLabourReport() {
    const labourValue = document.getElementById('rpl-labour').value;
    const companyId = parseInt(document.getElementById('rpl-company').value) || null;
    const godownId  = parseInt(document.getElementById('rpl-godown').value) || null;
    const dateFrom = document.getElementById('rpl-date-from').value;
    const dateTo   = document.getElementById('rpl-date-to').value;

    const inwards  = (await DB.getAll('inward')).map(r => ({ ...r, _type: 'Inward' }));
    const outwards = (await DB.getAll('outward')).map(r => ({ ...r, _type: 'Outward' }));
    const combined = [...inwards, ...outwards];

    const commodities = await DB.getAll('commodities');
    const companies    = await DB.getAll('warehousing_companies');
    const godowns       = await DB.getAll('godowns');
    const commodityMap = Object.fromEntries(commodities.map(c => [c.commodity_id, commodityLabel(c)]));
    const companyMap   = Object.fromEntries(companies.map(c => [c.company_id, c.company_name]));
    const godownMap    = Object.fromEntries(godowns.map(g => [g.godown_id, godownLabel(g)]));

    let rows = combined.filter(r => {
      if (labourValue && (r.labour_name || '') !== labourValue) return false;
      if (companyId && r.company_id !== companyId) return false;
      if (godownId && r.godown_id !== godownId) return false;
      if (dateFrom && (r.date || '') < dateFrom) return false;
      if (dateTo && (r.date || '') > dateTo) return false;
      return true;
    });

    rows.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    const totalBags = rows.reduce((s, r) => s + (r.no_of_bags || 0), 0);

    const output = document.getElementById('rpl-output');
    SafeHTML.set(output, `
      <div class="card">
        <div style="padding:0 0 12px;">
          <h1 style="text-align:left; font-size:1.1rem; color:var(--text-heading);">Labour Report</h1>
        </div>
        <div class="header-actions no-print" style="margin-bottom:12px;">
          <button class="btn btn-secondary btn-sm" data-print-report="Labour Report">🖨️ Print</button>
        </div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Sr No</th>
                <th>Date</th>
                <th>Labour Name</th>
                <th>Type</th>
                <th>Ware Housing Co</th>
                <th>Godown Name</th>
                <th>Commodity</th>
                <th>Bags</th>
                <th>Price per bag (₹)</th>
                <th>Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              ${rows.length === 0 ? '<tr><td colspan="10" class="table-empty">No records match the selected filters</td></tr>' :
                rows.map((r, idx) => `
                  <tr>
                    <td>${SafeHTML.text(idx + 1)}</td>
                    <td>${SafeHTML.text(App.formatDate(r.date))}</td>
                    <td>${SafeHTML.text(r.labour_name || '—')}</td>
                    <td>${SafeHTML.text(r._type)}</td>
                    <td>${SafeHTML.text(companyMap[r.company_id] || '—')}</td>
                    <td>${SafeHTML.text(godownMap[r.godown_id] || '—')}</td>
                    <td>${SafeHTML.text(commodityMap[r.commodity_id] || '—')}</td>
                    <td>${SafeHTML.text(r.no_of_bags)}</td>
                    <td>${SafeHTML.text(App.formatNumber(r.labour_price_per_bag))}</td>
                    <td>${SafeHTML.text(r.labour_price_per_bag == null ? '—' : App.formatNumber(r.labour_price_per_bag * r.no_of_bags))}</td>
                  </tr>
                `).join('')
              }
            </tbody>
            ${rows.length > 0 ? `
            <tfoot>
              <tr class="rent-total-row">
                <td colspan="7"><strong>Total Bags</strong></td>
                <td><strong>${SafeHTML.text(totalBags)}</strong></td>
                <td colspan="2"></td>
              </tr>
            </tfoot>` : ''}
          </table>
        </div>
      </div>
    `);
  }

  return { render: renderLabourReport };
})();
