const StockSummaryReport = (function () {
  const { commodityLabel, godownLabel } = ReportTools;

  /* ============================================================
     REPORT 5 — Stock Summary Report
     Date | Inward (Bags, Weight) | Outward (Bags, Weight) |
     Balance (Bags, Weight) — day-by-day for a Party + Commodity,
     optionally narrowed to a company and godown.
     ============================================================ */
  function setStockOptions(select, records, idKey, label, prompt) {
    select.replaceChildren(new Option(prompt, ''));
    for (const record of records) {
      select.add(new Option(label(record), record[idKey]));
    }
    select.disabled = records.length === 0;
  }

  async function renderStockSummaryReport(container) {
    SafeHTML.set(container, `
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
            <select id="rps-company" disabled><option value="">— first select commodity —</option></select>
          </div>
          <div class="form-group">
            <label>Godown</label>
            <select id="rps-godown" disabled><option value="">— first select company —</option></select>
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
    `);

    const partyInput = container.querySelector('#rps-party');
    const commodity = container.querySelector('#rps-commodity');
    const company = container.querySelector('#rps-company');
    const godown = container.querySelector('#rps-godown');
    const output = container.querySelector('#rps-output');
    const generate = container.querySelector('#rps-generate');
    generate.disabled = true;
    const [commodities, companies, godowns, inwards, outwards] = await Promise.all([
      DB.getAll('commodities'), DB.getAll('warehousing_companies'), DB.getAll('godowns'),
      DB.getAll('inward'), DB.getAll('outward')
    ]);
    let holdings = [];
    function updateGodowns() {
      const ids = new Set(holdings.filter(row => row.commodity_id === Number(commodity.value)
        && row.company_id === Number(company.value)).map(row => row.godown_id));
      setStockOptions(godown, godowns.filter(g => ids.has(g.godown_id)), 'godown_id', godownLabel,
        company.value ? 'All matching godowns' : '— first select company —');
      output.replaceChildren();
    }
    function updateCompanies() {
      const ids = new Set(holdings.filter(row => row.commodity_id === Number(commodity.value)).map(row => row.company_id));
      setStockOptions(company, companies.filter(c => ids.has(c.company_id)), 'company_id', c => c.company_name,
        commodity.value ? 'All matching companies' : '— first select commodity —');
      generate.disabled = !commodity.value;
      updateGodowns();
    }
    function updateParty(party) {
      const balances = new Map();
      function tally(entry, sign) {
        if (entry.party_id !== party.party_id) return;
        const key = JSON.stringify([entry.commodity_id, entry.company_id, entry.godown_id]);
        const row = balances.get(key) || { ...entry, bags: 0 };
        row.bags += sign * Number(entry.no_of_bags || 0);
        balances.set(key, row);
      }
      if (party) {
        inwards.forEach(entry => tally(entry, 1));
        outwards.forEach(entry => tally(entry, -1));
      }
      holdings = Array.from(balances.values()).filter(row => row.bags > 0);
      const ids = new Set(holdings.map(row => row.commodity_id));
      setStockOptions(commodity, commodities.filter(c => ids.has(c.commodity_id)), 'commodity_id', commodityLabel,
        !party ? '— first select party —' : holdings.length ? '— select commodity —' : 'No stock held');
      updateCompanies();
    }
    const partyAC = PartyAutocomplete.create(partyInput.parentElement, updateParty);
    partyInput.addEventListener('input', () => updateParty(null));
    commodity.addEventListener('change', updateCompanies);
    company.addEventListener('change', updateGodowns);
    godown.addEventListener('change', () => output.replaceChildren());
    generate.addEventListener('click', () => generateStockSummaryReport(partyAC.getSelected()));
  }

  async function generateStockSummaryReport(party) {
    const output = document.getElementById('rps-output');
    if (!party) { App.showToast('Please select a party', 'error'); return; }
    const commoditySel = document.getElementById('rps-commodity');
    const commodityId = Number(commoditySel.value);
    if (!commodityId) { App.showToast('Please select a commodity', 'error'); return; }
    const commodityName = commoditySel.selectedOptions[0].textContent;
    const companySel = document.getElementById('rps-company');
    const godownSel = document.getElementById('rps-godown');
    const companyId = Number(companySel.value);
    const godownId = Number(godownSel.value);
    const companyName = companyId ? companySel.selectedOptions[0].textContent : 'All Companies';
    const godownName = godownId ? godownSel.selectedOptions[0].textContent : 'All Godowns';
    let dateFrom = document.getElementById('rps-date-from').value;
    let dateTo   = document.getElementById('rps-date-to').value;
    if (!dateFrom || !dateTo) {
      const today = new Date();
      dateFrom = dateFrom || `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
      dateTo   = dateTo   || App.today();
    }

    const data = await DB.getTransactionsInRange(party.party_id, commodityId, dateFrom, dateTo);

    const atLocation = entry => (!companyId || entry.company_id === companyId)
      && (!godownId || entry.godown_id === godownId);
    const inwards = data.inwards.filter(atLocation);
    const outwards = data.outwards.filter(atLocation);
    const priorInwards = data.priorInwards.filter(atLocation);
    const priorOutwards = data.priorOutwards.filter(atLocation);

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

    const start = new Date(dateFrom + 'T00:00:00Z');
    const end   = new Date(dateTo + 'T00:00:00Z');
    for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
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

    SafeHTML.set(output, `
      <div class="card">
        <div style="padding:0 0 12px;">
          <h1 style="text-align:left; font-size:1.1rem; color:var(--text-heading);">Stock Summary Report</h1>
        </div>
        <div style="font-size:0.85rem; line-height:1.9; margin-bottom:16px;">
          <div><strong>Party:</strong> ${SafeHTML.text(party.name)}</div>
          <div><strong>Commodity:</strong> ${SafeHTML.text(commodityName)}</div>
          <div><strong>Warehousing Company:</strong> ${SafeHTML.text(companyName)}</div>
          <div><strong>Godown:</strong> ${SafeHTML.text(godownName)}</div>
          <div><strong>Date Range:</strong> ${SafeHTML.text(App.formatDate(dateFrom))} to ${SafeHTML.text(App.formatDate(dateTo))}</div>
          <div><strong>Opening Balance:</strong> ${SafeHTML.text(openingBags)} bags (${SafeHTML.text(App.formatNumber(openingWeight))} qtl)</div>
        </div>
        <div class="header-actions no-print" style="margin-bottom:12px;">
          <button class="btn btn-secondary btn-sm" data-print-report="Stock Summary Report">🖨️ Print</button>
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
                  <td>${SafeHTML.text(App.formatDate(r.date))}</td>
                  <td>${SafeHTML.text(r.inwardBags || '')}</td>
                  <td>${SafeHTML.text(r.inwardWeight ? App.formatNumber(r.inwardWeight) : '')}</td>
                  <td>${SafeHTML.text(r.outwardBags || '')}</td>
                  <td>${SafeHTML.text(r.outwardWeight ? App.formatNumber(r.outwardWeight) : '')}</td>
                  <td><strong>${SafeHTML.text(r.balanceBags)}</strong></td>
                  <td><strong>${SafeHTML.text(App.formatNumber(r.balanceWeight))}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `);
  }

  return { render: renderStockSummaryReport };
})();
