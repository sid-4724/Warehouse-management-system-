/* ============================================================
   Stock Inward (Gate Pass) Page
   ============================================================ */
(function () {
  var PAGE = 'inward';
  var partyAC = null;

  function commodityLabel(c) {
    return c.variety ? c.commodity_name + ' / ' + c.variety : c.commodity_name;
  }
  function godownLabel(g) {
    return g.chamber_no ? g.godown_name + ' – Ch.' + g.chamber_no : g.godown_name;
  }

  function buildHTML() {
    return `
      <div class="page-header">
        <span class="page-icon">📥</span>
        <h2>Stock Inward</h2>
        <div class="header-actions">
          <button class="btn btn-secondary btn-sm" data-print-report="Stock Inward">🖨️ Print</button>
        </div>
      </div>

      <div class="card no-print">
        <!-- Row 1: Gate Pass | Date -->
        <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr;">
          <div class="form-group">
            <label>Gate Pass No.</label>
            <input type="text" id="inw-gate-pass" placeholder="Enter gate pass no.">
          </div>
          <div class="form-group">
            <label>Date</label>
            <input type="date" id="inw-date">
          </div>
          <div class="form-group"></div>
        </div>

        <!-- Row 2: Party | Commodity -->
        <div class="form-grid" style="grid-template-columns: 1fr 1fr; margin-top:12px;">
          <div class="form-group autocomplete-wrapper">
            <label>Party Name</label>
            <input type="text" id="inw-party" placeholder="Type to search..." autocomplete="off">
          </div>
          <div class="form-group">
            <label>Commodity / Variety</label>
            <select id="inw-commodity"></select>
          </div>
        </div>

        <!-- Row 3: Warehousing Company | Godown | Bags -->
        <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr; margin-top:12px;">
          <div class="form-group">
            <label>Warehousing Company</label>
            <select id="inw-company"></select>
          </div>
          <div class="form-group">
            <label>Godown / Chamber</label>
            <select id="inw-godown" disabled>
              <option value="">— first select company —</option>
            </select>
          </div>
          <div class="form-group">
            <label>No. of Bags</label>
            <input type="number" id="inw-bags" min="1">
          </div>
        </div>

        <!-- Row 4: Weight | Kanta Weight | Kanta | Kanta Charges -->
        <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr 1fr; margin-top:12px;">
          <div class="form-group">
            <label>Weight (Qtl)</label>
            <input type="number" id="inw-weight" step="0.01" min="0">
          </div>
          <div class="form-group">
            <label>Kanta Weight (Qtl)</label>
            <input type="number" id="inw-kanta-weight" step="0.01" min="0">
          </div>
          <div class="form-group">
            <label>Kanta</label>
            <select id="inw-kanta"></select>
          </div>
          <div class="form-group">
            <label>Kanta Charges (₹)</label>
            <input type="number" id="inw-kanta-charges" step="0.01" min="0" value="0">
          </div>
        </div>

        <!-- Row 5: Rate | Freight | Avg -->
        <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr; margin-top:12px;">
          <div class="form-group">
            <label>Rate (₹ / Qtl)</label>
            <input type="number" id="inw-rate" step="0.01" min="0">
          </div>
          <div class="form-group">
            <label>Freight (₹) — Weight × Rate</label>
            <input type="text" id="inw-freight" readonly>
          </div>
          <div class="form-group">
            <label>Avg (Kanta Weight ÷ Bags)</label>
            <input type="text" id="inw-avg" readonly>
          </div>
        </div>

        <!-- Row 6: Vehicle | Driver | Labour -->
        <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr; margin-top:12px;">
          <div class="form-group">
            <label>Vehicle No.</label>
            <input type="text" id="inw-vehicle" placeholder="e.g. HR-55 AB 1234">
          </div>
          <div class="form-group">
            <label>Driver Name</label>
            <input type="text" id="inw-driver" placeholder="Driver's name">
          </div>
          <div class="form-group">
            <label>Labour Name</label>
            <select id="inw-labour">
              <option value="">— select labour —</option>
            </select>
          </div>
          <div class="form-group">
            <label for="inw-labour-price">Labour price per bag (₹)</label>
            <input type="number" id="inw-labour-price" min="0" step="0.01">
          </div>
        </div>

        <!-- Row 7: Remarks -->
        <div class="form-grid" style="grid-template-columns: 1fr; margin-top:12px;">
          <div class="form-group">
            <label>Remarks</label>
            <input type="text" id="inw-remarks" placeholder="Optional">
          </div>
        </div>

        <div class="btn-group">
          <button class="btn btn-primary" id="inw-save">💾 Save Inward Entry</button>
          <button class="btn btn-secondary" id="inw-reset">Reset</button>
        </div>
      </div>

      <h3 style="margin-bottom:12px; color:var(--text-heading); font-size:1.05rem;">All Inward Entries</h3>

      <div class="card no-print">
        <div class="card-title">Filters</div>
        <div class="filter-bar">
          <div class="form-group">
            <label>From Date</label>
            <input type="date" id="inw-filter-date-from">
          </div>
          <div class="form-group">
            <label>To Date</label>
            <input type="date" id="inw-filter-date-to">
          </div>
          <div class="form-group">
            <label>Godown</label>
            <select id="inw-filter-godown">
              <option value="">All Godowns</option>
            </select>
          </div>
          <div class="form-group">
            <label>Warehousing Company</label>
            <select id="inw-filter-company">
              <option value="">All Companies</option>
            </select>
          </div>
          <div class="form-group">
            <label>Party</label>
            <select id="inw-filter-party">
              <option value="">All Parties</option>
            </select>
          </div>
          <div class="form-group" style="justify-content:flex-end;">
            <label>&nbsp;</label>
            <button class="btn btn-secondary" id="inw-filter-clear">✕ Clear Filters</button>
          </div>
        </div>
      </div>

      <div class="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Gate Pass #</th>
              <th>Date</th>
              <th>Party</th>
              <th>Commodity</th>
              <th>Bags</th>
              <th>Weight (Qtl)</th>
              <th>Kanta Wt. (Qtl)</th>
              <th>Rate</th>
              <th>Freight</th>
              <th>Avg</th>
              <th>Kanta Charges</th>
              <th>Godown</th>
              <th>Company</th>
              <th>Kanta</th>
              <th>Vehicle</th>
              <th>Driver</th>
              <th>Labour</th>
              <th class="no-print">Actions</th>
            </tr>
          </thead>
          <tbody id="inw-table-body">
            <tr><td colspan="18" class="table-empty">No entries yet</td></tr>
          </tbody>
        </table>
      </div>
    `;
  }

  async function populateGodowns(companyId, selectedId) {
    var sel = document.getElementById('inw-godown');
    if (!companyId) {
      SafeHTML.set(sel, '<option value="">— first select company —</option>');
      sel.disabled = true;
      return;
    }
    var godowns = await DB.getGodownsForCompany(companyId);
    if (godowns.length === 0) {
      SafeHTML.set(sel, '<option value="">— no godowns for this company —</option>');
      sel.disabled = true;
      return;
    }
    SafeHTML.set(sel, '<option value="">— select godown —</option>');
    godowns.forEach(function (g) {
      var opt = document.createElement('option');
      opt.value = g.godown_id;
      opt.textContent = godownLabel(g);
      if (selectedId && g.godown_id === selectedId) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.disabled = false;
  }

  function recalc() {
    var weight      = parseFloat(document.getElementById('inw-weight').value) || 0;
    var kantaWeight = parseFloat(document.getElementById('inw-kanta-weight').value) || 0;
    var bags        = parseFloat(document.getElementById('inw-bags').value) || 0;
    var rate        = parseFloat(document.getElementById('inw-rate').value) || 0;

    var freight = weight * rate;
    var avg     = bags > 0 ? kantaWeight / bags : 0;

    document.getElementById('inw-freight').value = freight ? App.formatNumber(freight) : '';
    document.getElementById('inw-avg').value      = avg ? App.formatNumber(avg, 3) : '';
  }

  async function init() {
    SafeHTML.set(document.getElementById('page-' + PAGE), buildHTML());

    // Party autocomplete
    var partyWrapper = document.querySelector('#page-inward .autocomplete-wrapper');
    partyAC = PartyAutocomplete.create(partyWrapper, function (party) {});

    // Populate dropdowns
    await App.populateSelect(document.getElementById('inw-commodity'), 'commodities', 'commodity_id', commodityLabel);
    await App.populateSelect(document.getElementById('inw-company'), 'warehousing_companies', 'company_id', 'company_name');
    await App.populateSelect(document.getElementById('inw-kanta'), 'kantas', 'kanta_id', 'kanta_name');
    await App.populateSelect(document.getElementById('inw-labour'), 'labours', 'labour_name', 'labour_name');

    document.getElementById('inw-date').value = App.today();
    document.getElementById('inw-gate-pass').value = String(await DB.peekNextSequentialNumber('inward', 'gate_pass_no'));
    document.getElementById('inw-gate-pass').addEventListener('input', function () {
      this.dataset.userEdited = 'true';
    });

    document.getElementById('inw-company').addEventListener('change', function () {
      var companyId = parseInt(this.value) || null;
      populateGodowns(companyId);
    });

    ['inw-weight', 'inw-kanta-weight', 'inw-bags', 'inw-rate'].forEach(function (id) {
      document.getElementById(id).addEventListener('input', recalc);
    });

    document.getElementById('inw-save').addEventListener('click', save);
    document.getElementById('inw-reset').addEventListener('click', resetForm);

    // Filters
    await loadFilterOptions();
    ['inw-filter-date-from', 'inw-filter-date-to', 'inw-filter-godown', 'inw-filter-company', 'inw-filter-party'].forEach(function (id) {
      document.getElementById(id).addEventListener('change', refreshTable);
    });
    document.getElementById('inw-filter-clear').addEventListener('click', function () {
      document.getElementById('inw-filter-date-from').value = '';
      document.getElementById('inw-filter-date-to').value = '';
      document.getElementById('inw-filter-godown').value = '';
      document.getElementById('inw-filter-company').value = '';
      document.getElementById('inw-filter-party').value = '';
      refreshTable();
    });
  }

  async function loadFilterOptions() {
    var godowns   = await DB.getAll('godowns');
    var companies = await DB.getAll('warehousing_companies');
    var parties   = await DB.getAll('parties');

    var gSel = document.getElementById('inw-filter-godown');
    var keepG = gSel.value;
    SafeHTML.set(gSel, '<option value="">All Godowns</option>');
    godowns.forEach(function (g) {
      var opt = document.createElement('option');
      opt.value = g.godown_id;
      opt.textContent = godownLabel(g);
      gSel.appendChild(opt);
    });
    gSel.value = keepG;

    var cSel = document.getElementById('inw-filter-company');
    var keepC = cSel.value;
    SafeHTML.set(cSel, '<option value="">All Companies</option>');
    companies.forEach(function (c) {
      var opt = document.createElement('option');
      opt.value = c.company_id;
      opt.textContent = c.company_name;
      cSel.appendChild(opt);
    });
    cSel.value = keepC;

    var pSel = document.getElementById('inw-filter-party');
    var keepP = pSel.value;
    SafeHTML.set(pSel, '<option value="">All Parties</option>');
    parties.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).forEach(function (p) {
      var opt = document.createElement('option');
      opt.value = p.party_id;
      opt.textContent = p.name;
      pSel.appendChild(opt);
    });
    pSel.value = keepP;
  }

  async function show() {
    await App.populateSelect(document.getElementById('inw-commodity'), 'commodities', 'commodity_id', commodityLabel);
    await App.populateSelect(document.getElementById('inw-company'), 'warehousing_companies', 'company_id', 'company_name');
    await App.populateSelect(document.getElementById('inw-kanta'), 'kantas', 'kanta_id', 'kanta_name');
    await App.populateSelect(document.getElementById('inw-labour'), 'labours', 'labour_name', 'labour_name');
    // Recompute the suggested next number every visit — only touch it if the
    // field still holds an auto-suggested value, so we never overwrite
    // something the user is mid-typing.
    var gatePassField = document.getElementById('inw-gate-pass');
    if (!gatePassField.dataset.userEdited) {
      gatePassField.value = String(await DB.peekNextSequentialNumber('inward', 'gate_pass_no'));
    }
    await loadFilterOptions();
    await refreshTable();
  }

  async function save() {
    var party = partyAC.getSelected();
    if (!party) { App.showToast('Please select a party', 'error'); return; }

    var commodityId = parseInt(document.getElementById('inw-commodity').value);
    var godownId    = parseInt(document.getElementById('inw-godown').value);
    var companyId   = parseInt(document.getElementById('inw-company').value) || null;
    var kantaId     = parseInt(document.getElementById('inw-kanta').value);
    var bags        = parseInt(document.getElementById('inw-bags').value);
    var date        = document.getElementById('inw-date').value;
    var weight      = parseFloat(document.getElementById('inw-weight').value) || 0;
    var kantaWeight = parseFloat(document.getElementById('inw-kanta-weight').value) || 0;
    var rate        = parseFloat(document.getElementById('inw-rate').value) || 0;
    var kantaCharges = parseFloat(document.getElementById('inw-kanta-charges').value) || 0;

    var gatePassNo = document.getElementById('inw-gate-pass').value.trim();
    if (!gatePassNo) { App.showToast('Please enter Gate Pass No.', 'error'); return; }
    if (!commodityId) { App.showToast('Please select a commodity', 'error'); return; }
    if (!companyId)   { App.showToast('Please select a warehousing company', 'error'); return; }
    if (!godownId)    { App.showToast('Please select a godown', 'error'); return; }
    if (!bags || bags <= 0) { App.showToast('Enter valid number of bags', 'error'); return; }
    if (!date) { App.showToast('Please select a date', 'error'); return; }
    const labourPrice = document.getElementById('inw-labour-price');
    if (!labourPrice.reportValidity()) return;
    const pricePerBag = labourPrice.value === '' ? null : labourPrice.valueAsNumber;

    var freight = weight * rate;
    var avg     = bags > 0 ? kantaWeight / bags : 0;

    var entry = {
      gate_pass_no: gatePassNo,
      date: date,
      party_id:     party.party_id,
      commodity_id: commodityId,
      godown_id:    godownId,
      company_id:   companyId,
      kanta_id:     kantaId || null,
      no_of_bags:   bags,
      weight:        weight,
      kanta_weight:  kantaWeight,
      rate:          rate,
      freight:       freight,
      avg:           avg,
      kanta_charges: kantaCharges,
      vehicle_no:   document.getElementById('inw-vehicle').value.trim(),
      driver_name:  document.getElementById('inw-driver').value.trim(),
      labour_name:  document.getElementById('inw-labour').value.trim(),
      labour_price_per_bag: pricePerBag,
      remarks:      document.getElementById('inw-remarks').value.trim(),
    };

    await DB.add('inward', entry);
    App.showToast('Inward ' + gatePassNo + ' saved successfully');
    await resetForm();
    await refreshTable();
  }

  async function resetForm() {
    partyAC.clear();
    var gatePassField = document.getElementById('inw-gate-pass');
    gatePassField.value = String(await DB.peekNextSequentialNumber('inward', 'gate_pass_no'));
    delete gatePassField.dataset.userEdited;
    document.getElementById('inw-date').value = App.today();
    document.getElementById('inw-commodity').value = '';
    document.getElementById('inw-company').value = '';
    populateGodowns(null);
    document.getElementById('inw-kanta').value = '';
    document.getElementById('inw-bags').value = '';
    document.getElementById('inw-weight').value = '';
    document.getElementById('inw-kanta-weight').value = '';
    document.getElementById('inw-kanta-charges').value = '0';
    document.getElementById('inw-rate').value = '';
    document.getElementById('inw-freight').value = '';
    document.getElementById('inw-avg').value = '';
    document.getElementById('inw-vehicle').value = '';
    document.getElementById('inw-driver').value = '';
    document.getElementById('inw-labour').value = '';
    document.getElementById('inw-labour-price').value = '';
    document.getElementById('inw-remarks').value = '';
  }

  var inwardEntriesById = {};

  async function refreshTable() {
    var tbody = document.getElementById('inw-table-body');
    var inwards     = await DB.getAll('inward');
    var parties     = await DB.getAll('parties');
    var commodities = await DB.getAll('commodities');
    var godowns     = await DB.getAll('godowns');
    var companies   = await DB.getAll('warehousing_companies');
    var kantas      = await DB.getAll('kantas');

    var partyMap     = {}; parties.forEach(function (p) { partyMap[p.party_id] = p.name; });
    var commodityMap = {}; commodities.forEach(function (c) { commodityMap[c.commodity_id] = commodityLabel(c); });
    var godownMap    = {}; godowns.forEach(function (g) { godownMap[g.godown_id] = godownLabel(g); });
    var companyMap   = {}; companies.forEach(function (c) { companyMap[c.company_id] = c.company_name; });
    var kantaMap     = {}; kantas.forEach(function (k) { kantaMap[k.kanta_id] = k.kanta_name; });

    // Apply filters
    var dateFrom  = document.getElementById('inw-filter-date-from').value;
    var dateTo    = document.getElementById('inw-filter-date-to').value;
    var filterGodown  = parseInt(document.getElementById('inw-filter-godown').value) || null;
    var filterCompany = parseInt(document.getElementById('inw-filter-company').value) || null;
    var filterParty   = parseInt(document.getElementById('inw-filter-party').value) || null;

    var filtered = inwards.filter(function (i) {
      if (dateFrom && (i.date || '') < dateFrom) return false;
      if (dateTo && (i.date || '') > dateTo) return false;
      if (filterGodown && i.godown_id !== filterGodown) return false;
      if (filterCompany && i.company_id !== filterCompany) return false;
      if (filterParty && i.party_id !== filterParty) return false;
      return true;
    });

    if (filtered.length === 0) {
      SafeHTML.set(tbody, '<tr><td colspan="18" class="table-empty">' + (inwards.length === 0 ? 'No entries yet' : 'No entries match the selected filters') + '</td></tr>');
      inwardEntriesById = {};
      return;
    }

    filtered.sort(function (a, b) {
      var dc = (b.date || '').localeCompare(a.date || '');
      return dc !== 0 ? dc : (b.inward_id - a.inward_id);
    });

    inwardEntriesById = {};
    filtered.forEach(function (i) { inwardEntriesById[i.inward_id] = i; });

    SafeHTML.set(tbody, filtered.map(function (i) { return `
      <tr>
        <td><strong>${SafeHTML.text(i.gate_pass_no || '—')}</strong></td>
        <td>${SafeHTML.text(App.formatDate(i.date))}</td>
        <td>${SafeHTML.text(partyMap[i.party_id] || '—')}</td>
        <td>${SafeHTML.text(commodityMap[i.commodity_id] || '—')}</td>
        <td>${SafeHTML.text(i.no_of_bags)}</td>
        <td>${SafeHTML.text(App.formatNumber(i.weight))}</td>
        <td>${SafeHTML.text(App.formatNumber(i.kanta_weight))}</td>
        <td>${SafeHTML.text(App.formatNumber(i.rate))}</td>
        <td>${SafeHTML.text(App.formatNumber(i.freight))}</td>
        <td>${SafeHTML.text(App.formatNumber(i.avg, 3))}</td>
        <td>${SafeHTML.text(App.formatNumber(i.kanta_charges))}</td>
        <td>${SafeHTML.text(godownMap[i.godown_id] || '—')}</td>
        <td>${SafeHTML.text(companyMap[i.company_id] || '—')}</td>
        <td>${SafeHTML.text(kantaMap[i.kanta_id] || '—')}</td>
        <td>${SafeHTML.text(i.vehicle_no || '—')}</td>
        <td>${SafeHTML.text(i.driver_name || '—')}</td>
        <td>${SafeHTML.text(i.labour_name || '—')}</td>
        <td class="no-print">
          <button class="btn btn-sm btn-secondary print-inw-btn" data-id="${SafeHTML.text(i.inward_id)}" title="Print Slip">🖨️</button>
          <button class="btn btn-sm btn-secondary edit-inw-btn" data-id="${SafeHTML.text(i.inward_id)}" title="Edit">✏️</button>
          <button class="btn btn-sm btn-danger del-inw-btn" data-id="${SafeHTML.text(i.inward_id)}" title="Delete">🗑️</button>
        </td>
      </tr>
    `; }).join(''));

    tbody.querySelectorAll('.print-inw-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var entry = inwardEntriesById[parseInt(btn.dataset.id)];
        if (entry) printSlipForEntry(entry);
      });
    });
    tbody.querySelectorAll('.edit-inw-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var entry = inwardEntriesById[parseInt(btn.dataset.id)];
        if (entry) openEditModal(entry);
      });
    });
    tbody.querySelectorAll('.del-inw-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var entry = inwardEntriesById[parseInt(btn.dataset.id)];
        if (entry) deleteEntry(entry);
      });
    });
  }

  /* ---------- Print single-entry slip ---------- */
  async function printSlipForEntry(entry) {
    var commodity = entry.commodity_id ? await DB.get('commodities', entry.commodity_id) : null;
    var godown    = entry.godown_id ? await DB.get('godowns', entry.godown_id) : null;
    var biz       = await DB.getBusinessSettings();
    // The sample form is for Amit Trading Company. Keep Print Settings useful for
    // other installations while showing the requested details on a fresh install.
    var shopName = biz.company_name && biz.company_name !== 'Warehouse' ? biz.company_name : 'Amit Trading Company';
    var shopAddress = biz.address || '109-B, New Dhan Mandi, Hanumangarh Town - 335513 (Raj.)';
    var bags = Number(entry.no_of_bags) || 0;

    function copy(label) { return `
      <div class="slip gate-pass-slip">
        <div class="gate-pass-copy-label">${SafeHTML.text(label)}</div>
        <div class="gate-pass-header">
          <div class="gate-pass-title">GATE PASS</div>
          <h1>${SafeHTML.text(shopName)}</h1>
          <div class="gate-pass-address">${SafeHTML.text(shopAddress)}</div>
          <div class="gate-pass-gstin"><strong>GSTIN:</strong> ${SafeHTML.text(biz.gstin || '____________________')}</div>
        </div>
        <div class="gate-pass-details">
          <div class="gate-pass-line gate-pass-sr"><span><strong>Sr. No.</strong> ${SafeHTML.text(entry.gate_pass_no || '—')}</span><span><strong>Date:</strong> ${SafeHTML.text(App.formatDate(entry.date))}</span></div>
          <div class="gate-pass-line"><strong>Truck No./Trolley No.</strong><span>${SafeHTML.text(entry.vehicle_no || '—')}</span></div>
          <div class="gate-pass-line gate-pass-pair"><div><strong>Driver Name</strong><span>${SafeHTML.text(entry.driver_name || '—')}</span></div><div><strong>Jeans</strong><span>${SafeHTML.text(commodity ? commodityLabel(commodity) : '—')}</span></div></div>
          <div class="gate-pass-line gate-pass-triplet"><div><strong>No. of Bags</strong><span>${SafeHTML.text(bags)}</span></div><div><strong>Godown</strong><span>${SafeHTML.text(godown ? godownLabel(godown) : '—')}</span></div><div><strong>Labour</strong><span>${SafeHTML.text(entry.labour_name || '—')}</span></div></div>
        </div>
        <table class="gate-pass-items">
          <thead><tr><th>Sr. No.</th><th>Particulars</th><th>Nag</th></tr></thead>
          <tbody><tr><td>1</td><td>${SafeHTML.text(commodity ? commodityLabel(commodity) : '—')}</td><td>${SafeHTML.text(bags)}</td></tr></tbody>
          <tfoot><tr><td></td><td class="gate-pass-total-label">Total</td><td>${SafeHTML.text(bags)}</td></tr></tfoot>
        </table>
        <div class="gate-pass-signature">Signature</div>
      </div>
    `; }
    App.printSlip('<div class="gate-pass-sheet">' + copy('WAREHOUSE COPY') + copy('OWNER COPY') + '</div>');
  }

  /* ---------- Edit modal ---------- */
  async function populateEditGodowns(companyId, selectedId) {
    var sel = document.getElementById('edit-inw-godown');
    if (!sel) return;
    if (!companyId) {
      SafeHTML.set(sel, '<option value="">— first select company —</option>');
      sel.disabled = true;
      return;
    }
    var godowns = await DB.getGodownsForCompany(companyId);
    if (godowns.length === 0) {
      SafeHTML.set(sel, '<option value="">— no godowns for this company —</option>');
      sel.disabled = true;
      return;
    }
    SafeHTML.set(sel, '<option value="">— select godown —</option>');
    godowns.forEach(function (g) {
      var opt = document.createElement('option');
      opt.value = g.godown_id;
      opt.textContent = godownLabel(g);
      if (selectedId && g.godown_id === selectedId) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.disabled = false;
  }

  async function openEditModal(entry) {
    var html = `
      <div class="modal-header">
        <h3>Edit Inward Entry</h3>
        <button class="modal-close" id="edit-inw-close">&times;</button>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr 1fr;">
        <div class="form-group">
          <label>Gate Pass No.</label>
          <input type="text" id="edit-inw-gate-pass" value="${SafeHTML.text(entry.gate_pass_no || '')}">
        </div>
        <div class="form-group">
          <label>Date</label>
          <input type="date" id="edit-inw-date" value="${SafeHTML.text(entry.date || '')}">
        </div>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr 1fr; margin-top:12px;">
        <div class="form-group">
          <label>Party Name</label>
          <select id="edit-inw-party"></select>
        </div>
        <div class="form-group">
          <label>Commodity / Variety</label>
          <select id="edit-inw-commodity"></select>
        </div>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr; margin-top:12px;">
        <div class="form-group">
          <label>Warehousing Company</label>
          <select id="edit-inw-company"></select>
        </div>
        <div class="form-group">
          <label>Godown / Chamber</label>
          <select id="edit-inw-godown"></select>
        </div>
        <div class="form-group">
          <label>No. of Bags</label>
          <input type="number" id="edit-inw-bags" min="1" value="${SafeHTML.text(entry.no_of_bags || '')}">
        </div>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr 1fr; margin-top:12px;">
        <div class="form-group">
          <label>Weight (Qtl)</label>
          <input type="number" id="edit-inw-weight" step="0.01" min="0" value="${SafeHTML.text(entry.weight || '')}">
        </div>
        <div class="form-group">
          <label>Kanta Weight (Qtl)</label>
          <input type="number" id="edit-inw-kanta-weight" step="0.01" min="0" value="${SafeHTML.text(entry.kanta_weight || '')}">
        </div>
        <div class="form-group">
          <label>Kanta</label>
          <select id="edit-inw-kanta"></select>
        </div>
        <div class="form-group">
          <label>Kanta Charges (₹)</label>
          <input type="number" id="edit-inw-kanta-charges" step="0.01" min="0" value="${SafeHTML.text(entry.kanta_charges != null ? entry.kanta_charges : 0)}">
        </div>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr; margin-top:12px;">
        <div class="form-group">
          <label>Rate (₹ / Qtl)</label>
          <input type="number" id="edit-inw-rate" step="0.01" min="0" value="${SafeHTML.text(entry.rate || '')}">
        </div>
        <div class="form-group">
          <label>Freight (₹)</label>
          <input type="text" id="edit-inw-freight" readonly>
        </div>
        <div class="form-group">
          <label>Avg (Kanta Wt. ÷ Bags)</label>
          <input type="text" id="edit-inw-avg" readonly>
        </div>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr; margin-top:12px;">
        <div class="form-group">
          <label>Vehicle No.</label>
          <input type="text" id="edit-inw-vehicle" value="${SafeHTML.text(entry.vehicle_no || '')}">
        </div>
        <div class="form-group">
          <label>Driver Name</label>
          <input type="text" id="edit-inw-driver" value="${SafeHTML.text(entry.driver_name || '')}">
        </div>
        <div class="form-group">
          <label>Labour Name</label>
          <select id="edit-inw-labour"></select>
        </div>
        <div class="form-group">
          <label for="edit-inw-labour-price">Labour price per bag (₹)</label>
          <input type="number" id="edit-inw-labour-price" min="0" step="0.01" value="${SafeHTML.text(entry.labour_price_per_bag ?? '')}">
        </div>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr; margin-top:12px;">
        <div class="form-group">
          <label>Remarks</label>
          <input type="text" id="edit-inw-remarks" value="${SafeHTML.text(entry.remarks || '')}">
        </div>
      </div>
      <div class="btn-group" style="justify-content:flex-end;">
        <button class="btn btn-secondary" id="edit-inw-cancel">Cancel</button>
        <button class="btn btn-primary" id="edit-inw-save">💾 Save Changes</button>
      </div>
    `;
    App.showModal(html);

    await App.populateSelect(document.getElementById('edit-inw-party'), 'parties', 'party_id', 'name');
    await App.populateSelect(document.getElementById('edit-inw-commodity'), 'commodities', 'commodity_id', commodityLabel);
    await App.populateSelect(document.getElementById('edit-inw-company'), 'warehousing_companies', 'company_id', 'company_name');
    await App.populateSelect(document.getElementById('edit-inw-kanta'), 'kantas', 'kanta_id', 'kanta_name');
    await App.populateSelect(document.getElementById('edit-inw-labour'), 'labours', 'labour_name', 'labour_name');

    document.getElementById('edit-inw-party').value = entry.party_id;
    document.getElementById('edit-inw-commodity').value = entry.commodity_id;
    document.getElementById('edit-inw-company').value = entry.company_id || '';
    document.getElementById('edit-inw-kanta').value = entry.kanta_id || '';
    document.getElementById('edit-inw-labour').value = entry.labour_name || '';

    await populateEditGodowns(entry.company_id, entry.godown_id);

    function recalcEdit() {
      var weight      = parseFloat(document.getElementById('edit-inw-weight').value) || 0;
      var kantaWeight = parseFloat(document.getElementById('edit-inw-kanta-weight').value) || 0;
      var bags        = parseFloat(document.getElementById('edit-inw-bags').value) || 0;
      var rate        = parseFloat(document.getElementById('edit-inw-rate').value) || 0;
      var freight = weight * rate;
      var avg     = bags > 0 ? kantaWeight / bags : 0;
      document.getElementById('edit-inw-freight').value = freight ? App.formatNumber(freight) : '';
      document.getElementById('edit-inw-avg').value      = avg ? App.formatNumber(avg, 3) : '';
    }
    recalcEdit();
    ['edit-inw-weight', 'edit-inw-kanta-weight', 'edit-inw-bags', 'edit-inw-rate'].forEach(function (id) {
      document.getElementById(id).addEventListener('input', recalcEdit);
    });

    document.getElementById('edit-inw-company').addEventListener('change', function () {
      populateEditGodowns(parseInt(this.value) || null);
    });

    document.getElementById('edit-inw-close').onclick = App.hideModal;
    document.getElementById('edit-inw-cancel').onclick = App.hideModal;
    document.getElementById('edit-inw-save').onclick = function () { saveEdit(entry.inward_id); };
  }

  async function saveEdit(inwardId) {
    var gatePassNo  = document.getElementById('edit-inw-gate-pass').value.trim();
    var date        = document.getElementById('edit-inw-date').value;
    var partyId     = parseInt(document.getElementById('edit-inw-party').value);
    var commodityId = parseInt(document.getElementById('edit-inw-commodity').value);
    var godownId    = parseInt(document.getElementById('edit-inw-godown').value);
    var companyId   = parseInt(document.getElementById('edit-inw-company').value) || null;
    var kantaId     = parseInt(document.getElementById('edit-inw-kanta').value) || null;
    var bags        = parseInt(document.getElementById('edit-inw-bags').value);
    var weight      = parseFloat(document.getElementById('edit-inw-weight').value) || 0;
    var kantaWeight = parseFloat(document.getElementById('edit-inw-kanta-weight').value) || 0;
    var rate        = parseFloat(document.getElementById('edit-inw-rate').value) || 0;
    var kantaCharges = parseFloat(document.getElementById('edit-inw-kanta-charges').value) || 0;

    if (!gatePassNo) { App.showToast('Please enter Gate Pass No.', 'error'); return; }
    if (!partyId) { App.showToast('Please select a party', 'error'); return; }
    if (!commodityId) { App.showToast('Please select a commodity', 'error'); return; }
    if (!godownId) { App.showToast('Please select a godown', 'error'); return; }
    if (!bags || bags <= 0) { App.showToast('Enter valid number of bags', 'error'); return; }
    if (!date) { App.showToast('Please select a date', 'error'); return; }
    const labourPrice = document.getElementById('edit-inw-labour-price');
    if (!labourPrice.reportValidity()) return;
    const pricePerBag = labourPrice.value === '' ? null : labourPrice.valueAsNumber;

    var freight = weight * rate;
    var avg     = bags > 0 ? kantaWeight / bags : 0;

    var updated = {
      inward_id:    inwardId,
      gate_pass_no: gatePassNo,
      date:         date,
      party_id:     partyId,
      commodity_id: commodityId,
      godown_id:    godownId,
      company_id:   companyId,
      kanta_id:     kantaId,
      no_of_bags:   bags,
      weight:       weight,
      kanta_weight: kantaWeight,
      rate:         rate,
      freight:      freight,
      avg:          avg,
      kanta_charges: kantaCharges,
      vehicle_no:   document.getElementById('edit-inw-vehicle').value.trim(),
      driver_name:  document.getElementById('edit-inw-driver').value.trim(),
      labour_name:  document.getElementById('edit-inw-labour').value.trim(),
      labour_price_per_bag: pricePerBag,
      remarks:      document.getElementById('edit-inw-remarks').value.trim(),
    };

    if (await DB.isInwardOnReceipt(inwardId)) {
      App.showToast('This inward entry is linked to a warehouse receipt and cannot be edited.', 'error');
      return;
    }
    await DB.put('inward', updated);
    App.hideModal();
    App.showToast('Inward entry updated');
    await refreshTable();
  }

  async function deleteEntry(entry) {
    var ok = await App.confirm('Delete this inward entry (Gate Pass ' + (entry.gate_pass_no || '—') + ')? This cannot be undone.');
    if (!ok) return;

    if (await DB.isInwardOnReceipt(entry.inward_id)) {
      App.showToast('This inward entry is linked to a warehouse receipt and cannot be deleted.', 'error');
      return;
    }

    await DB.delete('inward', entry.inward_id);

    var remaining = await DB.getRemainingForPartyCommodity(entry.party_id, entry.commodity_id);
    if (remaining.bags < 0) {
      App.showToast('Deleted — note: outward records now exceed available stock for this party/commodity', 'error');
    } else {
      App.showToast('Inward entry deleted');
    }
    await refreshTable();
  }

  App.registerPage(PAGE, { init: init, show: show });
})();
