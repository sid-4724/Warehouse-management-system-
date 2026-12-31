/* ============================================================
   Stock Outward Page
   Balance is calculated separately for each location and commodity.
   ============================================================ */
(function () {
  const PAGE = 'outward';
  let partyAC = null;
  let selectedParty = null;
  let stock, historyFilters;

  function godownLabel(g) {
    return g.chamber_no ? `${g.godown_name} – Ch.${g.chamber_no}` : g.godown_name;
  }

  function buildHTML() {
    return `
      <div class="page-header">
        <span class="page-icon">📤</span>
        <h2>Stock Outward</h2>
        <div class="header-actions">
          <button class="btn btn-secondary btn-sm" data-print-report="Stock Outward">🖨️ Print</button>
        </div>
      </div>

      <div class="card no-print">
        <div class="form-grid">
          <div class="form-group">
            <label>Outward No.</label>
            <input type="text" id="out-number" placeholder="Enter outward no.">
          </div>
          <div class="form-group">
            <label>Date</label>
            <input type="date" id="out-date">
          </div>
          <div class="form-group autocomplete-wrapper" id="out-party-wrapper">
            <label>Party Name</label>
            <input type="text" id="out-party" placeholder="Type to search..." autocomplete="off">
          </div>
          <div class="form-group">
            <label>Warehousing Company</label>
            <select id="out-company">
              <option value="">— select company —</option>
            </select>
          </div>
          <div class="form-group">
            <label>Godown / Chamber</label>
            <select id="out-godown" disabled>
              <option value="">— first select company —</option>
            </select>
          </div>
          <div class="form-group">
            <label>Commodity / Variety</label>
            <select id="out-commodity" disabled>
              <option value="">— first select party —</option>
            </select>
            <span id="out-remaining-hint" style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;"></span>
          </div>
          <div class="form-group">
            <label>Bags to Release</label>
            <input type="number" id="out-bags" min="1">
          </div>
          <div class="form-group">
            <label>Weight (Qtl)</label>
            <input type="number" id="out-weight" step="0.01" min="0">
          </div>
          <div class="form-group">
            <label>Kanta Weight (Qtl)</label>
            <input type="number" id="out-kanta-weight" step="0.01" min="0">
          </div>
          <div class="form-group">
            <label>Avg (Kanta Weight ÷ Bags)</label>
            <input type="text" id="out-avg" readonly>
          </div>
          <div class="form-group">
            <label>Kanta Charges (₹)</label>
            <input type="number" id="out-kanta-charges" step="0.01" min="0" value="0">
          </div>
          <div class="form-group">
            <label>Kanta</label>
            <select id="out-kanta"></select>
          </div>
          <div class="form-group">
            <label>Vehicle No.</label>
            <input type="text" id="out-vehicle" placeholder="e.g. HR-55 AB 1234">
          </div>
          <div class="form-group">
            <label>Labour Name</label>
            <select id="out-labour">
              <option value="">— select labour —</option>
            </select>
          </div>
          <div class="form-group">
            <label for="out-labour-price">Labour price per bag (₹)</label>
            <input type="number" id="out-labour-price" min="0" step="0.01">
          </div>
          <div class="form-group">
            <label>Remarks</label>
            <input type="text" id="out-remarks" placeholder="Optional">
          </div>
        </div>
        <div class="btn-group">
          <button class="btn btn-primary" id="out-save">💾 Save Outward Entry</button>
          <button class="btn btn-secondary" id="out-reset">Reset</button>
        </div>
      </div>

      <h3 style="margin-bottom:12px; color:var(--text-heading); font-size:1.05rem;">All Outward Entries</h3>

      <div class="card no-print">
        <div class="card-title">Filters</div>
        <div class="filter-bar">
          <div class="form-group">
            <label>From Date</label>
            <input type="date" id="out-filter-date-from">
          </div>
          <div class="form-group">
            <label>To Date</label>
            <input type="date" id="out-filter-date-to">
          </div>
          <div class="form-group">
            <label>Party</label>
            <select id="out-filter-party">
              <option value="">All Parties</option>
            </select>
          </div>
          <div class="form-group">
            <label>Warehousing Company</label>
            <select id="out-filter-company">
              <option value="">All Companies</option>
            </select>
          </div>
          <div class="form-group">
            <label>Godown</label>
            <select id="out-filter-godown">
              <option value="">All Godowns</option>
            </select>
          </div>
          <div class="form-group">
            <label>Commodity / Variety</label>
            <select id="out-filter-commodity"></select>
          </div>
          <div class="form-group" style="justify-content:flex-end;">
            <label>&nbsp;</label>
            <button class="btn btn-secondary" id="out-filter-clear">✕ Clear Filters</button>
          </div>
        </div>
      </div>

      <div class="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Outward #</th>
              <th>Date</th>
              <th>Party</th>
              <th>Commodity</th>
              <th>Bags</th>
              <th>Weight (Qtl)</th>
              <th>Kanta Wt. (Qtl)</th>
              <th>Avg</th>
              <th>Kanta Charges</th>
              <th>Godown</th>
              <th>Company</th>
              <th>Kanta</th>
              <th>Vehicle</th>
              <th>Labour</th>
              <th class="no-print">Actions</th>
            </tr>
          </thead>
          <tbody id="out-table-body">
            <tr><td colspan="15" class="table-empty">No entries yet</td></tr>
          </tbody>
        </table>
      </div>
    `;
  }

  async function balances(excludeId) {
    const [inward, outward, receipts, releases] = await Promise.all(
      ['inward', 'outward', 'warehouse_receipts', 'warehouse_receipt_releases'].map(name => DB.getAll(name)));
    const totals = new Map();
    const unpledged = new Map();
    function apply(entry, sign) {
      const { party_id, company_id, godown_id, commodity_id } = entry;
      if (!party_id || !company_id || !godown_id || !commodity_id) return;
      const key = [party_id, company_id, godown_id, commodity_id].join('/');
      const place = [commodity_id, company_id, godown_id].join('/');
      const row = totals.get(key) || { party_id, company_id, godown_id, commodity_id, bags: 0, weight: 0 };
      row.bags += sign * Number(entry.no_of_bags || 0);
      row.weight += sign * Number(entry.kanta_weight ?? entry.weight ?? 0);
      totals.set(key, row);
      unpledged.set(place, (unpledged.get(place) || 0) + sign * Number(entry.no_of_bags || 0));
    }
    inward.forEach(row => apply(row, 1));
    outward.forEach(row => {
      if (excludeId == null || row.outward_id !== excludeId) apply(row, -1);
    });
    for (const receipt of receipts) {
      const place = [receipt.commodity_id, receipt.company_id, receipt.godown_id].join('/');
      unpledged.set(place, (unpledged.get(place) || 0) - WarehouseReceiptRules.balance(receipt, releases).bags);
    }
    return [...totals.values()].map(row => ({ ...row, bags: Math.min(row.bags,
      Math.max(0, unpledged.get([row.commodity_id, row.company_id, row.godown_id].join('/')) || 0)) }))
      .filter(row => row.bags > 0);
  }

  // History uses recorded releases, including locations that have since emptied.
  function cascade(prefix, getParty, original = null) {
    const history = prefix === 'out-filter-';
    const fields = ['company', 'godown', 'commodity'];
    const controls = fields.map(name => document.getElementById(prefix + name));
    const labels = [c => c.company_name, godownLabel, commodityLabelFull];
    const hint = document.getElementById(prefix + 'remaining-hint');
    let rows = [], lists = [[], [], []], generation = 0;

    function render(keep = 3, initial = null) {
      const party = Number(getParty());
      let matches = rows.filter(row => row.party_id === party);
      let ready = !!party;
      controls.forEach((control, i) => {
        const key = fields[i] + '_id';
        const value = initial ? initial[key] : control.value;
        const ids = new Set(matches.map(row => row[key]));
        const options = lists[i].filter(item => ids.has(item[key]))
          .map(item => new Option(labels[i](item), item[key]));
        const prompt = !ready ? 'Select ' + (fields[i - 1] || 'party') + ' first'
          : !options.length ? (history ? 'No releases' : 'No stock available')
          : (history ? 'All' : 'Select') + ' ' + fields[i] + (history ? ' options' : '');
        control.replaceChildren(new Option(prompt, ''), ...options);
        control.disabled = !ready || !options.length;
        if (i < keep && ids.has(Number(value))) control.value = value;
        ready = ready && !!control.value;
        matches = matches.filter(row => row[key] === Number(control.value));
      });
      const row = matches[0];
      if (hint) hint.textContent = row ? `Available: ${row.bags} bags (${App.formatNumber(row.weight)} Qtl)` : '';
    }

    controls.forEach((control, i) => {
      control.onchange = () => {
        render(i + 1);
        if (history) refreshTable();
      };
    });
    render(0);
    return {
      reset: () => render(0),
      async reload() {
        const request = ++generation;
        const [entries, ...masters] = await Promise.all([
          history ? DB.getAll('outward') : balances(original?.outward_id),
          DB.getAll('warehousing_companies'), DB.getAll('godowns'), DB.getAll('commodities')
        ]);
        if (request !== generation) return;
        rows = entries;
        lists = masters;
        render(3, original);
      }
    };
  }

  async function checkStock(entry, original) {
    const rows = await balances(original?.outward_id);
    const remaining = rows.find(row => row.party_id === entry.party_id &&
      row.company_id === entry.company_id && row.godown_id === entry.godown_id &&
      row.commodity_id === entry.commodity_id);
    if (!remaining || entry.no_of_bags > remaining.bags) {
      App.showToast(`Only ${remaining?.bags || 0} bags available at this godown`, 'error');
      return false;
    }
    return true;
  }

  async function refreshStock() {
    await Promise.all([stock.reload(), historyFilters.reload()]);
    await refreshTable();
  }

  function recalcAvg() {
    const kantaWeight = parseFloat(document.getElementById('out-kanta-weight').value) || 0;
    const bags        = parseFloat(document.getElementById('out-bags').value) || 0;
    const avg         = bags > 0 ? kantaWeight / bags : 0;
    document.getElementById('out-avg').value = avg ? App.formatNumber(avg, 3) : '';
  }

  async function init() {
    const pageEl = document.getElementById('page-' + PAGE);
    SafeHTML.set(pageEl, buildHTML());

    // Party autocomplete
    const partyWrapper = document.getElementById('out-party-wrapper');
    partyAC = PartyAutocomplete.create(partyWrapper, onPartySelected);

    // Populate static dropdowns
    stock = cascade('out-', () => selectedParty?.party_id);
    document.getElementById('out-party').addEventListener('input', () => onPartySelected(null));
    await stock.reload();
    await App.populateSelect(document.getElementById('out-kanta'), 'kantas', 'kanta_id', 'kanta_name');
    await App.populateSelect(document.getElementById('out-labour'), 'labours', 'labour_name', 'labour_name');

    document.getElementById('out-date').value = App.today();
    document.getElementById('out-number').value = String(await DB.peekNextSequentialNumber('outward', 'outward_no'));
    document.getElementById('out-number').addEventListener('input', function () {
      this.dataset.userEdited = 'true';
    });



    ['out-weight', 'out-kanta-weight', 'out-bags'].forEach(id => {
      document.getElementById(id).addEventListener('input', recalcAvg);
    });

    // Save / Reset
    document.getElementById('out-save').addEventListener('click', save);
    document.getElementById('out-reset').addEventListener('click', resetForm);

    // Filters
    const partyFilter = document.getElementById('out-filter-party');
    historyFilters = cascade('out-filter-', () => partyFilter.value);
    partyFilter.onchange = () => {
      historyFilters.reset();
      refreshTable();
    };
    await loadFilterOptions();
    ['out-filter-date-from', 'out-filter-date-to'].forEach(id => {
      document.getElementById(id).addEventListener('change', refreshTable);
    });
    document.getElementById('out-filter-clear').addEventListener('click', () => {
      document.getElementById('out-filter-date-from').value = '';
      document.getElementById('out-filter-date-to').value = '';
      document.getElementById('out-filter-godown').value = '';
      document.getElementById('out-filter-company').value = '';
      document.getElementById('out-filter-party').value = '';
      historyFilters.reset();
      refreshTable();
    });
  }

  async function loadFilterOptions() {
    const parties = await DB.getAll('parties');

    const pSel = document.getElementById('out-filter-party');
    const keepP = pSel.value;
    SafeHTML.set(pSel, '<option value="">All Parties</option>');
    parties.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.party_id;
      opt.textContent = p.name;
      pSel.appendChild(opt);
    });
    pSel.value = keepP;
    await historyFilters.reload();
  }

  async function show() {
    await stock.reload();
    await App.populateSelect(document.getElementById('out-kanta'), 'kantas', 'kanta_id', 'kanta_name');
    await App.populateSelect(document.getElementById('out-labour'), 'labours', 'labour_name', 'labour_name');
    // Recompute the suggested next number every visit — only touch it if the
    // field still holds an auto-suggested value (a plain, untouched number),
    // so we never overwrite something the user is mid-typing.
    const numberField = document.getElementById('out-number');
    if (!numberField.dataset.userEdited) {
      numberField.value = String(await DB.peekNextSequentialNumber('outward', 'outward_no'));
    }
    await loadFilterOptions();
    await refreshTable();
  }

  function onPartySelected(party) {
    selectedParty = party;
    stock.reset();
  }

  async function save() {
    if (!selectedParty) { App.showToast('Please select a party', 'error'); return; }

    const commodityId = parseInt(document.getElementById('out-commodity').value);
    if (!commodityId) { App.showToast('Please select a commodity', 'error'); return; }

    const companyId = parseInt(document.getElementById('out-company').value) || null;
    const godownId  = parseInt(document.getElementById('out-godown').value) || null;
    const bags       = parseInt(document.getElementById('out-bags').value);
    const date       = document.getElementById('out-date').value;
    const weight       = parseFloat(document.getElementById('out-weight').value) || 0;
    const kantaWeight  = parseFloat(document.getElementById('out-kanta-weight').value) || 0;
    const kantaCharges = parseFloat(document.getElementById('out-kanta-charges').value) || 0;

    if (!companyId) { App.showToast('Please select a warehousing company', 'error'); return; }
    if (!godownId)  { App.showToast('Please select a godown', 'error'); return; }
    if (!bags || bags <= 0) { App.showToast('Enter a valid number of bags', 'error'); return; }
    if (!date) { App.showToast('Please select a date', 'error'); return; }
    const labourPrice = document.getElementById('out-labour-price');
    if (!labourPrice.reportValidity()) return;
    const pricePerBag = labourPrice.value === '' ? null : labourPrice.valueAsNumber;


    const outwardNo = document.getElementById('out-number').value.trim();
    if (!outwardNo) { App.showToast('Please enter Outward No.', 'error'); return; }

    const avg = bags > 0 ? kantaWeight / bags : 0;

    const entry = {
      outward_no:   outwardNo,
      date,
      party_id:     selectedParty.party_id,
      commodity_id: commodityId,
      godown_id:    godownId,
      company_id:   companyId,
      kanta_id:     parseInt(document.getElementById('out-kanta').value) || null,
      no_of_bags:   bags,
      weight:       weight,
      kanta_weight: kantaWeight,
      avg:          avg,
      kanta_charges: kantaCharges,
      vehicle_no:   document.getElementById('out-vehicle').value.trim(),
      labour_name:  document.getElementById('out-labour').value.trim(),
      labour_price_per_bag: pricePerBag,
      remarks:      document.getElementById('out-remarks').value.trim(),
    };

    if (!await checkStock(entry)) return;
    try { await DB.saveOutwardChecked(entry); }
    catch (error) { App.showToast(error.message, 'error'); return; }
    App.showToast(`Outward ${outwardNo} saved — ${bags} bags released`);
    await resetForm();
    await refreshStock();
  }

  async function resetForm() {
    partyAC.clear();
    onPartySelected(null);
    const numberField = document.getElementById('out-number');
    numberField.value = String(await DB.peekNextSequentialNumber('outward', 'outward_no'));
    delete numberField.dataset.userEdited;
    document.getElementById('out-date').value = App.today();

    document.getElementById('out-bags').value = '';
    document.getElementById('out-weight').value = '';
    document.getElementById('out-kanta-weight').value = '';
    document.getElementById('out-kanta-charges').value = '0';
    document.getElementById('out-avg').value = '';

    document.getElementById('out-kanta').value = '';
    document.getElementById('out-vehicle').value = '';
    document.getElementById('out-labour').value = '';
    document.getElementById('out-labour-price').value = '';
    document.getElementById('out-remarks').value = '';
  }

  let outwardEntriesById = {};

  async function refreshTable() {
    const tbody = document.getElementById('out-table-body');
    const outwards    = await DB.getAll('outward');
    const parties     = await DB.getAll('parties');
    const commodities = await DB.getAll('commodities');
    const godowns     = await DB.getAll('godowns');
    const companies   = await DB.getAll('warehousing_companies');
    const kantas      = await DB.getAll('kantas');

    const partyMap     = Object.fromEntries(parties.map(p => [p.party_id, p.name]));
    const commodityMap = Object.fromEntries(commodities.map(c => [c.commodity_id, c.variety ? `${c.commodity_name} / ${c.variety}` : c.commodity_name]));
    const godownMap    = Object.fromEntries(godowns.map(g => [g.godown_id, godownLabel(g)]));
    const companyMap   = Object.fromEntries(companies.map(c => [c.company_id, c.company_name]));
    const kantaMap     = Object.fromEntries(kantas.map(k => [k.kanta_id, k.kanta_name]));

    // Apply filters
    const dateFrom = document.getElementById('out-filter-date-from').value;
    const dateTo   = document.getElementById('out-filter-date-to').value;
    const filterGodown  = parseInt(document.getElementById('out-filter-godown').value) || null;
    const filterCompany = parseInt(document.getElementById('out-filter-company').value) || null;
    const filterParty   = parseInt(document.getElementById('out-filter-party').value) || null;
    const commodity = Number(document.getElementById('out-filter-commodity').value);
    const filtered = outwards.filter(o => {
      if (dateFrom && (o.date || '') < dateFrom) return false;
      if (dateTo && (o.date || '') > dateTo) return false;
      if (filterGodown && o.godown_id !== filterGodown) return false;
      if (filterCompany && o.company_id !== filterCompany) return false;
      if (filterParty && o.party_id !== filterParty) return false;
      if (commodity && o.commodity_id !== commodity) return false;
      return true;
    });

    if (filtered.length === 0) {
      SafeHTML.set(tbody, '<tr><td colspan="15" class="table-empty">' + (outwards.length === 0 ? 'No entries yet' : 'No entries match the selected filters') + '</td></tr>');
      outwardEntriesById = {};
      return;
    }

    filtered.sort((a, b) => {
      const dc = (b.date || '').localeCompare(a.date || '');
      return dc !== 0 ? dc : (b.outward_id - a.outward_id);
    });

    outwardEntriesById = {};
    filtered.forEach(o => { outwardEntriesById[o.outward_id] = o; });

    SafeHTML.set(tbody, filtered.map(o => `
        <tr>
          <td><strong>${SafeHTML.text(o.outward_no || '—')}</strong></td>
          <td>${SafeHTML.text(App.formatDate(o.date))}</td>
          <td>${SafeHTML.text(partyMap[o.party_id] || '—')}</td>
          <td>${SafeHTML.text(commodityMap[o.commodity_id] || '—')}</td>
          <td>${SafeHTML.text(o.no_of_bags)}</td>
          <td>${SafeHTML.text(App.formatNumber(o.weight))}</td>
          <td>${SafeHTML.text(App.formatNumber(o.kanta_weight))}</td>
          <td>${SafeHTML.text(App.formatNumber(o.avg, 3))}</td>
          <td>${SafeHTML.text(App.formatNumber(o.kanta_charges))}</td>
          <td>${SafeHTML.text(godownMap[o.godown_id] || '—')}</td>
          <td>${SafeHTML.text(companyMap[o.company_id] || '—')}</td>
          <td>${SafeHTML.text(kantaMap[o.kanta_id] || '—')}</td>
          <td>${SafeHTML.text(o.vehicle_no || '—')}</td>
          <td>${SafeHTML.text(o.labour_name || '—')}</td>
          <td class="no-print">
            <button class="btn btn-sm btn-secondary print-out-btn" data-id="${SafeHTML.text(o.outward_id)}" title="Print Slip">🖨️</button>
            <button class="btn btn-sm btn-secondary edit-out-btn" data-id="${SafeHTML.text(o.outward_id)}" title="Edit">✏️</button>
            <button class="btn btn-sm btn-danger del-out-btn" data-id="${SafeHTML.text(o.outward_id)}" title="Delete">🗑️</button>
          </td>
        </tr>
      `).join(''));

    tbody.querySelectorAll('.print-out-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const entry = outwardEntriesById[parseInt(btn.dataset.id)];
        if (entry) printSlipForEntry(entry);
      });
    });
    tbody.querySelectorAll('.edit-out-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const entry = outwardEntriesById[parseInt(btn.dataset.id)];
        if (entry) openEditModal(entry);
      });
    });
    tbody.querySelectorAll('.del-out-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const entry = outwardEntriesById[parseInt(btn.dataset.id)];
        if (entry) deleteEntry(entry);
      });
    });
  }

  /* ---------- Print single-entry slip ---------- */
  async function printSlipForEntry(entry) {
    const commodity = entry.commodity_id ? await DB.get('commodities', entry.commodity_id) : null;
    const godown    = entry.godown_id ? await DB.get('godowns', entry.godown_id) : null;
    const company   = entry.company_id ? await DB.get('warehousing_companies', entry.company_id) : null;
    const biz       = await DB.getBusinessSettings();
    const bizContact = [biz.phone ? 'Ph: ' + biz.phone : '', biz.fax ? 'Fax: ' + biz.fax : '', biz.tin ? 'TIN: ' + biz.tin : '']
      .filter(Boolean).join(' &nbsp;|&nbsp; ');

    const html = `
      <div class="slip">
        <div class="slip-header">
          <h1>${SafeHTML.text(biz.company_name)}</h1>
          ${biz.address ? `<div class="slip-meta">${SafeHTML.text(biz.address)}</div>` : ''}
          ${bizContact ? `<div class="slip-meta">${SafeHTML.text(bizContact)}</div>` : ''}
          <div class="slip-subtitle">GOODS OUTWARD SLIP</div>
          <div class="slip-meta">Printed on ${SafeHTML.text(new Date().toLocaleString('en-IN'))}</div>
        </div>
        <table class="slip-table">
          <tr>
            <td class="slip-label">SR No.</td><td>${SafeHTML.text(entry.outward_no || '—')}</td>
            <td class="slip-label">Date</td><td>${SafeHTML.text(App.formatDate(entry.date))}</td>
          </tr>
          <tr>
            <td class="slip-label">Truck No.</td><td>${SafeHTML.text(entry.vehicle_no || '—')}</td>
            <td class="slip-label">Jeans</td><td>${SafeHTML.text(commodity ? commodityLabelFull(commodity) : '—')}</td>
          </tr>
          <tr>
            <td class="slip-label">Bags</td><td>${SafeHTML.text(entry.no_of_bags)}</td>
            <td class="slip-label">Labour</td><td>${SafeHTML.text(entry.labour_name || '—')}</td>
          </tr>
          <tr>
            <td class="slip-label">Warehousing Co.</td><td>${SafeHTML.text(company ? company.company_name : '—')}</td>
            <td class="slip-label">Godown</td><td>${SafeHTML.text(godown ? godownLabel(godown) : '—')}</td>
          </tr>
          <tr>
            <td class="slip-label">Kanta Weight (Qtl)</td><td colspan="3">${SafeHTML.text(App.formatNumber(entry.kanta_weight))}</td>
          </tr>
        </table>
        <div class="slip-signatures">
          <div>Released By</div>
          <div>Authorized Signatory</div>
        </div>
        <div class="slip-footer">This is a system-generated outward slip.</div>
      </div>
    `;
    App.printSlip(html);
  }

  /* ---------- Edit modal ---------- */

  function commodityLabelFull(c) {
    return c.variety ? `${c.commodity_name} / ${c.variety}` : c.commodity_name;
  }

  async function openEditModal(entry) {
    const html = `
      <div class="modal-header">
        <h3>Edit Outward Entry</h3>
        <button class="modal-close" id="edit-out-close">&times;</button>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr 1fr;">
        <div class="form-group">
          <label>Outward No.</label>
          <input type="text" id="edit-out-number" value="${SafeHTML.text(entry.outward_no || '')}">
        </div>
        <div class="form-group">
          <label>Date</label>
          <input type="date" id="edit-out-date" value="${SafeHTML.text(entry.date || '')}">
        </div>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr 1fr; margin-top:12px;">
        <div class="form-group">
          <label>Party Name</label>
          <select id="edit-out-party"></select>
        </div>
        <div class="form-group">
          <label>Warehousing Company</label>
          <select id="edit-out-company"></select>
        </div>
        <div class="form-group">
          <label>Godown / Chamber</label>
          <select id="edit-out-godown"></select>
        </div>
        <div class="form-group">
          <label>Commodity / Variety</label>
          <select id="edit-out-commodity"></select>
        </div>
        <span id="edit-out-remaining-hint"></span>
        <div class="form-group">
          <label>Bags to Release</label>
          <input type="number" id="edit-out-bags" min="1" value="${SafeHTML.text(entry.no_of_bags || '')}">
        </div>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr 1fr; margin-top:12px;">
        <div class="form-group">
          <label>Weight (Qtl)</label>
          <input type="number" id="edit-out-weight" step="0.01" min="0" value="${SafeHTML.text(entry.weight || '')}">
        </div>
        <div class="form-group">
          <label>Kanta Weight (Qtl)</label>
          <input type="number" id="edit-out-kanta-weight" step="0.01" min="0" value="${SafeHTML.text(entry.kanta_weight || '')}">
        </div>
        <div class="form-group">
          <label>Avg (Kanta Wt. ÷ Bags)</label>
          <input type="text" id="edit-out-avg" readonly>
        </div>
        <div class="form-group">
          <label>Kanta Charges (₹)</label>
          <input type="number" id="edit-out-kanta-charges" step="0.01" min="0" value="${SafeHTML.text(entry.kanta_charges != null ? entry.kanta_charges : 0)}">
        </div>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr; margin-top:12px;">
        <div class="form-group">
          <label>Kanta</label>
          <select id="edit-out-kanta"></select>
        </div>
        <div class="form-group">
          <label>Vehicle No.</label>
          <input type="text" id="edit-out-vehicle" value="${SafeHTML.text(entry.vehicle_no || '')}">
        </div>
        <div class="form-group">
          <label>Labour Name</label>
          <select id="edit-out-labour"></select>
        </div>
        <div class="form-group">
          <label for="edit-out-labour-price">Labour price per bag (₹)</label>
          <input type="number" id="edit-out-labour-price" min="0" step="0.01" value="${SafeHTML.text(entry.labour_price_per_bag ?? '')}">
        </div>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr; margin-top:12px;">
        <div class="form-group">
          <label>Remarks</label>
          <input type="text" id="edit-out-remarks" value="${SafeHTML.text(entry.remarks || '')}">
        </div>
      </div>
      <div class="btn-group" style="justify-content:flex-end;">
        <button class="btn btn-secondary" id="edit-out-cancel">Cancel</button>
        <button class="btn btn-primary" id="edit-out-save">💾 Save Changes</button>
      </div>
    `;
    App.showModal(html);

    await App.populateSelect(document.getElementById('edit-out-party'), 'parties', 'party_id', 'name');

    await App.populateSelect(document.getElementById('edit-out-kanta'), 'kantas', 'kanta_id', 'kanta_name');
    await App.populateSelect(document.getElementById('edit-out-labour'), 'labours', 'labour_name', 'labour_name');

    document.getElementById('edit-out-party').value = entry.party_id;

    document.getElementById('edit-out-kanta').value = entry.kanta_id || '';
    document.getElementById('edit-out-labour').value = entry.labour_name || '';

    const party = document.getElementById('edit-out-party');
    const edit = cascade('edit-out-', () => party.value, entry);
    party.onchange = edit.reset;
    await edit.reload();

    function recalcEdit() {
      const kantaWeight = parseFloat(document.getElementById('edit-out-kanta-weight').value) || 0;
      const bags        = parseFloat(document.getElementById('edit-out-bags').value) || 0;
      const avg         = bags > 0 ? kantaWeight / bags : 0;
      document.getElementById('edit-out-avg').value = avg ? App.formatNumber(avg, 3) : '';
    }
    recalcEdit();
    ['edit-out-weight', 'edit-out-kanta-weight', 'edit-out-bags'].forEach(id => {
      document.getElementById(id).addEventListener('input', recalcEdit);
    });



    document.getElementById('edit-out-close').onclick = App.hideModal;
    document.getElementById('edit-out-cancel').onclick = App.hideModal;
    document.getElementById('edit-out-save').onclick = () => saveEdit(entry);
  }

  async function saveEdit(originalEntry) {
    const outwardNo  = document.getElementById('edit-out-number').value.trim();
    const date       = document.getElementById('edit-out-date').value;
    const partyId     = parseInt(document.getElementById('edit-out-party').value);
    const commodityId = parseInt(document.getElementById('edit-out-commodity').value);
    const godownId    = parseInt(document.getElementById('edit-out-godown').value) || null;
    const companyId   = parseInt(document.getElementById('edit-out-company').value) || null;
    const kantaId      = parseInt(document.getElementById('edit-out-kanta').value) || null;
    const bags        = parseInt(document.getElementById('edit-out-bags').value);
    const weight      = parseFloat(document.getElementById('edit-out-weight').value) || 0;
    const kantaWeight = parseFloat(document.getElementById('edit-out-kanta-weight').value) || 0;
    const kantaCharges = parseFloat(document.getElementById('edit-out-kanta-charges').value) || 0;

    if (!outwardNo) { App.showToast('Please enter Outward No.', 'error'); return; }
    if (!partyId) { App.showToast('Please select a party', 'error'); return; }
    if (!commodityId) { App.showToast('Please select a commodity', 'error'); return; }
    if (!godownId) { App.showToast('Please select a godown', 'error'); return; }
    if (!bags || bags <= 0) { App.showToast('Enter a valid number of bags', 'error'); return; }
    if (!date) { App.showToast('Please select a date', 'error'); return; }
    const labourPrice = document.getElementById('edit-out-labour-price');
    if (!labourPrice.reportValidity()) return;
    const pricePerBag = labourPrice.value === '' ? null : labourPrice.valueAsNumber;


    const avg = bags > 0 ? kantaWeight / bags : 0;

    const updated = {
      outward_id:   originalEntry.outward_id,
      outward_no:   outwardNo,
      date,
      party_id:     partyId,
      commodity_id: commodityId,
      godown_id:    godownId,
      company_id:   companyId,
      kanta_id:     kantaId,
      no_of_bags:   bags,
      weight,
      kanta_weight: kantaWeight,
      avg,
      kanta_charges: kantaCharges,
      vehicle_no:   document.getElementById('edit-out-vehicle').value.trim(),
      labour_name:  document.getElementById('edit-out-labour').value.trim(),
      labour_price_per_bag: pricePerBag,
      remarks:      document.getElementById('edit-out-remarks').value.trim(),
    };

    if (!await checkStock(updated, originalEntry)) return;
    try { await DB.saveOutwardChecked(updated, originalEntry.outward_id); }
    catch (error) { App.showToast(error.message, 'error'); return; }
    App.hideModal();
    App.showToast('Outward entry updated');
    await refreshStock();
  }

  async function deleteEntry(entry) {
    const ok = await App.confirm('Delete this outward entry (' + (entry.outward_no || '—') + ')? This cannot be undone.');
    if (!ok) return;

    await DB.delete('outward', entry.outward_id);
    App.showToast('Outward entry deleted');
    await refreshStock();
  }

  App.registerPage(PAGE, { init, show });
})();
