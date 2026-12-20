const KantaReport = (function () {
  const { commodityLabel, godownLabel } = ReportTools;

  /* ============================================================
     REPORT 3 — Kanta Report
     Sr No. | Date | Truck No. | Commodity | Kanta Charges |
     Warehousing Company | Godown Name   (Inward + Outward combined)
     ============================================================ */
  async function renderKantaReport(container) {
    SafeHTML.set(container, `
      <div class="card no-print">
        <div class="card-title">Kanta Report — Filters</div>
        <div class="filter-bar">
          <div class="form-group">
            <label>Kanta</label>
            <select id="rpk-kanta"><option value="">All Kantas</option></select>
          </div>
          <div class="form-group">
            <label>Type</label>
            <select id="rpk-type">
              <option value="">Inward + Outward</option>
              <option value="inward">Inward Only</option>
              <option value="outward">Outward Only</option>
            </select>
          </div>
          <div class="form-group">
            <label>From Date</label>
            <input type="date" id="rpk-date-from">
          </div>
          <div class="form-group">
            <label>To Date</label>
            <input type="date" id="rpk-date-to">
          </div>
          <div class="form-group" style="justify-content:flex-end;">
            <label>&nbsp;</label>
            <button class="btn btn-primary" id="rpk-generate">📑 Generate Report</button>
          </div>
        </div>
      </div>
      <div id="rpk-output"></div>
    `);

    await App.populateSelect(document.getElementById('rpk-kanta'), 'kantas', 'kanta_id', 'kanta_name');
    document.getElementById('rpk-generate').addEventListener('click', generateKantaReport);
  }

  async function generateKantaReport() {
    const kantaId = parseInt(document.getElementById('rpk-kanta').value) || null;
    const typeFilter = document.getElementById('rpk-type').value;
    const dateFrom = document.getElementById('rpk-date-from').value;
    const dateTo   = document.getElementById('rpk-date-to').value;

    const inwards  = typeFilter === 'outward' ? [] : (await DB.getAll('inward')).map(r => ({ ...r, _type: 'Inward' }));
    const outwards = typeFilter === 'inward'  ? [] : (await DB.getAll('outward')).map(r => ({ ...r, _type: 'Outward' }));
    const combined = [...inwards, ...outwards];

    const commodities = await DB.getAll('commodities');
    const companies    = await DB.getAll('warehousing_companies');
    const godowns       = await DB.getAll('godowns');
    const commodityMap = Object.fromEntries(commodities.map(c => [c.commodity_id, commodityLabel(c)]));
    const companyMap   = Object.fromEntries(companies.map(c => [c.company_id, c.company_name]));
    const godownMap    = Object.fromEntries(godowns.map(g => [g.godown_id, godownLabel(g)]));

    let rows = combined.filter(r => {
      if (kantaId && r.kanta_id !== kantaId) return false;
      if (dateFrom && (r.date || '') < dateFrom) return false;
      if (dateTo && (r.date || '') > dateTo) return false;
      return true;
    });

    rows.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    const totalCharges = rows.reduce((s, r) => s + (r.kanta_charges || 0), 0);

    const output = document.getElementById('rpk-output');
    SafeHTML.set(output, `
      <div class="card">
        <div style="padding:0 0 12px;">
          <h1 style="text-align:left; font-size:1.1rem; color:var(--text-heading);">Kanta Report</h1>
        </div>
        <div class="header-actions no-print" style="margin-bottom:12px;">
          <button class="btn btn-secondary btn-sm" data-print-report="Kanta Report">🖨️ Print</button>
        </div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Sr No.</th>
                <th>Date</th>
                <th>Truck No.</th>
                <th>Commodity</th>
                <th>Type</th>
                <th>Kanta Charges</th>
                <th>Warehousing Company</th>
                <th>Godown Name</th>
              </tr>
            </thead>
            <tbody>
              ${rows.length === 0 ? '<tr><td colspan="8" class="table-empty">No records match the selected filters</td></tr>' :
                rows.map((r, idx) => `
                  <tr>
                    <td>${SafeHTML.text(idx + 1)}</td>
                    <td>${SafeHTML.text(App.formatDate(r.date))}</td>
                    <td>${SafeHTML.text(r.vehicle_no || '—')}</td>
                    <td>${SafeHTML.text(commodityMap[r.commodity_id] || '—')}</td>
                    <td>${SafeHTML.text(r._type)}</td>
                    <td>${SafeHTML.text(App.formatNumber(r.kanta_charges))}</td>
                    <td>${SafeHTML.text(companyMap[r.company_id] || '—')}</td>
                    <td>${SafeHTML.text(godownMap[r.godown_id] || '—')}</td>
                  </tr>
                `).join('')
              }
            </tbody>
            ${rows.length > 0 ? `
            <tfoot>
              <tr class="rent-total-row">
                <td colspan="5"><strong>Total Kanta Charges</strong></td>
                <td><strong>${SafeHTML.text(App.formatNumber(totalCharges))}</strong></td>
                <td colspan="2"></td>
              </tr>
            </tfoot>` : ''}
          </table>
        </div>
      </div>
    `);
  }

  return { render: renderKantaReport };
})();
