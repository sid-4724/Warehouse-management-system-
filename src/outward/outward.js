/* ============================================================
   Stock Outward Page
   No lot-level tracking — stock is checked against total
   remaining for the selected Party + Commodity.
   ============================================================ */
(function () {
  const PAGE = 'outward';
  let partyAC = null;
  let selectedParty = null;
  let selectedCommodity = null;

  function godownLabel(g) {
    return g.chamber_no ? `${g.godown_name} – Ch.${g.chamber_no}` : g.godown_name;
  }

  function buildHTML() {
    return `
      <div class="page-header">
        <span class="page-icon">📤</span>
        <h2>Stock Outward</h2>
        <div class="header-actions">
          <button class="btn btn-secondary btn-sm" onclick="App.printCurrentPage('Stock Outward')">🖨️ Print</button>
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
            <label>Godown</label>
            <select id="out-filter-godown">
              <option value="">All Godowns</option>
            </select>
          </div>
          <div class="form-group">
            <label>Warehousing Company</label>
            <select id="out-filter-company">
              <option value="">All Companies</option>
            </select>
          </div>
          <div class="form-group">
            <label>Party</label>
            <select id="out-filter-party">
              <option value="">All Parties</option>
            </select>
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

  async function populateGodowns(companyId, selectedId) {
    const sel = document.getElementById('out-godown');
    if (!companyId) {
      sel.innerHTML = '<option value="">— first select company —</option>';
      sel.disabled = true;
      return;
    }
    const godowns = await DB.getGodownsForCompany(companyId);
    if (godowns.length === 0) {
      sel.innerHTML = '<option value="">— no godowns for this company —</option>';
      sel.disabled = true;
      return;
    }
    sel.innerHTML = '<option value="">— select godown —</option>';
    godowns.forEach(g => {
      const opt = document.createElement('option');
      opt.value = g.godown_id;
      opt.textContent = godownLabel(g);
      if (selectedId && g.godown_id === selectedId) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.disabled = false;
  }

  function recalcAvg() {
    const kantaWeight = parseFloat(document.getElementById('out-kanta-weight').value) || 0;
    const bags        = parseFloat(document.getElementById('out-bags').value) || 0;
    const avg         = bags > 0 ? kantaWeight / bags : 0;
    document.getElementById('out-avg').value = avg ? App.formatNumber(avg, 3) : '';
  }

  async function init() {
    const pageEl = document.getElementById('page-' + PAGE);
    pageEl.innerHTML = buildHTML();

    // Party autocomplete
    const partyWrapper = document.getElementById('out-party-wrapper');
    partyAC = PartyAutocomplete.create(partyWrapper, onPartySelected);

    // Populate static dropdowns
    await App.populateSelect(document.getElementById('out-company'), 'warehousing_companies', 'company_id', 'company_name');
    await App.populateSelect(document.getElementById('out-kanta'), 'kantas', 'kanta_id', 'kanta_name');
    await App.populateSelect(document.getElementById('out-labour'), 'labours', 'labour_name', 'labour_name');

    document.getElementById('out-date').value = App.today();
    document.getElementById('out-number').value = String(await DB.peekNextSequentialNumber('outward', 'outward_no'));
    document.getElementById('out-number').addEventListener('input', function () {
      this.dataset.userEdited = 'true';
    });

    // Company change -> load its godowns
    document.getElementById('out-company').addEventListener('change', function () {
      const companyId = parseInt(this.value) || null;
      populateGodowns(companyId);
    });

    // Commodity change -> show remaining stock hint
    document.getElementById('out-commodity').addEventListener('change', onCommodityChanged);

    ['out-weight', 'out-kanta-weight', 'out-bags'].forEach(id => {
      document.getElementById(id).addEventListener('input', recalcAvg);
    });

    // Save / Reset
    document.getElementById('out-save').addEventListener('click', save);
    document.getElementById('out-reset').addEventListener('click', resetForm);

    // Filters
    await loadFilterOptions();
    ['out-filter-date-from', 'out-filter-date-to', 'out-filter-godown', 'out-filter-company', 'out-filter-party'].forEach(id => {
      document.getElementById(id).addEventListener('change', refreshTable);
    });
    document.getElementById('out-filter-clear').addEventListener('click', () => {
      document.getElementById('out-filter-date-from').value = '';
      document.getElementById('out-filter-date-to').value = '';
      document.getElementById('out-filter-godown').value = '';
      document.getElementById('out-filter-company').value = '';
      document.getElementById('out-filter-party').value = '';
      refreshTable();
    });
  }

  async function loadFilterOptions() {
    const godowns   = await DB.getAll('godowns');
    const companies = await DB.getAll('warehousing_companies');
    const parties   = await DB.getAll('parties');

    const gSel = document.getElementById('out-filter-godown');
    const keepG = gSel.value;
    gSel.innerHTML = '<option value="">All Godowns</option>';
    godowns.forEach(g => {
      const opt = document.createElement('option');
      opt.value = g.godown_id;
      opt.textContent = godownLabel(g);
      gSel.appendChild(opt);
    });
    gSel.value = keepG;

    const cSel = document.getElementById('out-filter-company');
    const keepC = cSel.value;
    cSel.innerHTML = '<option value="">All Companies</option>';
    companies.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.company_id;
      opt.textContent = c.company_name;
      cSel.appendChild(opt);
    });
    cSel.value = keepC;

    const pSel = document.getElementById('out-filter-party');
    const keepP = pSel.value;
    pSel.innerHTML = '<option value="">All Parties</option>';
    parties.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.party_id;
      opt.textContent = p.name;
      pSel.appendChild(opt);
    });
    pSel.value = keepP;
  }

  async function show() {
    await App.populateSelect(document.getElementById('out-company'), 'warehousing_companies', 'company_id', 'company_name');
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

  async function onPartySelected(party) {
    selectedParty = party;
    selectedCommodity = null;

    // Load commodities this party has in stock
    const commodities = await DB.getDistinctCommoditiesForParty(party.party_id);
    const sel = document.getElementById('out-commodity');
    sel.innerHTML = '<option value="">— select commodity —</option>';
    commodities.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.commodity_id;
      opt.textContent = c.variety ? `${c.commodity_name} / ${c.variety}` : c.commodity_name;
      sel.appendChild(opt);
    });
    sel.disabled = false;
    document.getElementById('out-remaining-hint').textContent = '';
  }

  async function onCommodityChanged() {
    const commodityId = parseInt(document.getElementById('out-commodity').value);
    const hint = document.getElementById('out-remaining-hint');
    if (!commodityId || !selectedParty) { hint.textContent = ''; return; }

    selectedCommodity = commodityId;
    const remaining = await DB.getRemainingForPartyCommodity(selectedParty.party_id, commodityId);
    hint.textContent = `Available: ${remaining.bags} bags (${App.formatNumber(remaining.weight)} Qtl)`;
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

    // Excess releases are allowed (e.g. adjustments, weighment differences) —
    // this is informational only and never blocks saving.
    const remaining = await DB.getRemainingForPartyCommodity(selectedParty.party_id, commodityId);
    if (bags > remaining.bags) {
      App.showToast(`Note: releasing ${bags} bags exceeds the ${remaining.bags} currently on record for this party/commodity`, 'warning');
    }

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

    await DB.add('outward', entry);
    App.showToast(`Outward ${outwardNo} saved — ${bags} bags released`);
    await resetForm();
    await refreshTable();
  }

  async function resetForm() {
    partyAC.clear();
    selectedParty = null;
    selectedCommodity = null;
    const numberField = document.getElementById('out-number');
    numberField.value = String(await DB.peekNextSequentialNumber('outward', 'outward_no'));
    delete numberField.dataset.userEdited;
    document.getElementById('out-date').value = App.today();
    document.getElementById('out-commodity').innerHTML = '<option value="">— first select party —</option>';
    document.getElementById('out-commodity').disabled = true;
    document.getElementById('out-remaining-hint').textContent = '';
    document.getElementById('out-bags').value = '';
    document.getElementById('out-weight').value = '';
    document.getElementById('out-kanta-weight').value = '';
    document.getElementById('out-kanta-charges').value = '0';
    document.getElementById('out-avg').value = '';
    document.getElementById('out-company').value = '';
    populateGodowns(null);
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

    const filtered = outwards.filter(o => {
      if (dateFrom && (o.date || '') < dateFrom) return false;
      if (dateTo && (o.date || '') > dateTo) return false;
      if (filterGodown && o.godown_id !== filterGodown) return false;
      if (filterCompany && o.company_id !== filterCompany) return false;
      if (filterParty && o.party_id !== filterParty) return false;
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="15" class="table-empty">' + (outwards.length === 0 ? 'No entries yet' : 'No entries match the selected filters') + '</td></tr>';
      outwardEntriesById = {};
      return;
    }

    filtered.sort((a, b) => {
      const dc = (b.date || '').localeCompare(a.date || '');
      return dc !== 0 ? dc : (b.outward_id - a.outward_id);
    });

    outwardEntriesById = {};
    filtered.forEach(o => { outwardEntriesById[o.outward_id] = o; });

    tbody.innerHTML = filtered.map(o => `
        <tr>
          <td><strong>${o.outward_no || '—'}</strong></td>
          <td>${App.formatDate(o.date)}</td>
          <td>${partyMap[o.party_id] || '—'}</td>
          <td>${commodityMap[o.commodity_id] || '—'}</td>
          <td>${o.no_of_bags}</td>
          <td>${App.formatNumber(o.weight)}</td>
          <td>${App.formatNumber(o.kanta_weight)}</td>
          <td>${App.formatNumber(o.avg, 3)}</td>
          <td>${App.formatNumber(o.kanta_charges)}</td>
          <td>${godownMap[o.godown_id] || '—'}</td>
          <td>${companyMap[o.company_id] || '—'}</td>
          <td>${kantaMap[o.kanta_id] || '—'}</td>
          <td>${o.vehicle_no || '—'}</td>
          <td>${o.labour_name || '—'}</td>
          <td class="no-print">
            <button class="btn btn-sm btn-secondary print-out-btn" data-id="${o.outward_id}" title="Print Slip">🖨️</button>
            <button class="btn btn-sm btn-secondary edit-out-btn" data-id="${o.outward_id}" title="Edit">✏️</button>
            <button class="btn btn-sm btn-danger del-out-btn" data-id="${o.outward_id}" title="Delete">🗑️</button>
          </td>
        </tr>
      `).join('');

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
          <h1>${biz.company_name}</h1>
          ${biz.address ? `<div class="slip-meta">${biz.address}</div>` : ''}
          ${bizContact ? `<div class="slip-meta">${bizContact}</div>` : ''}
          <div class="slip-subtitle">GOODS OUTWARD SLIP</div>
          <div class="slip-meta">Printed on ${new Date().toLocaleString('en-IN')}</div>
        </div>
        <table class="slip-table">
          <tr>
            <td class="slip-label">SR No.</td><td>${entry.outward_no || '—'}</td>
            <td class="slip-label">Date</td><td>${App.formatDate(entry.date)}</td>
          </tr>
          <tr>
            <td class="slip-label">Truck No.</td><td>${entry.vehicle_no || '—'}</td>
            <td class="slip-label">Jeans</td><td>${commodity ? commodityLabelFull(commodity) : '—'}</td>
          </tr>
          <tr>
            <td class="slip-label">Bags</td><td>${entry.no_of_bags}</td>
            <td class="slip-label">Labour</td><td>${entry.labour_name || '—'}</td>
          </tr>
          <tr>
            <td class="slip-label">Warehousing Co.</td><td>${company ? company.company_name : '—'}</td>
            <td class="slip-label">Godown</td><td>${godown ? godownLabel(godown) : '—'}</td>
          </tr>
          <tr>
            <td class="slip-label">Kanta Weight (Qtl)</td><td colspan="3">${App.formatNumber(entry.kanta_weight)}</td>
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
  async function populateEditGodowns(companyId, selectedId) {
    const sel = document.getElementById('edit-out-godown');
    if (!sel) return;
    if (!companyId) {
      sel.innerHTML = '<option value="">— first select company —</option>';
      sel.disabled = true;
      return;
    }
    const godowns = await DB.getGodownsForCompany(companyId);
    if (godowns.length === 0) {
      sel.innerHTML = '<option value="">— no godowns for this company —</option>';
      sel.disabled = true;
      return;
    }
    sel.innerHTML = '<option value="">— select godown —</option>';
    godowns.forEach(g => {
      const opt = document.createElement('option');
      opt.value = g.godown_id;
      opt.textContent = godownLabel(g);
      if (selectedId && g.godown_id === selectedId) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.disabled = false;
  }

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
          <input type="text" id="edit-out-number" value="${entry.outward_no || ''}">
        </div>
        <div class="form-group">
          <label>Date</label>
          <input type="date" id="edit-out-date" value="${entry.date || ''}">
        </div>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr 1fr; margin-top:12px;">
        <div class="form-group">
          <label>Party Name</label>
          <select id="edit-out-party"></select>
        </div>
        <div class="form-group">
          <label>Commodity / Variety</label>
          <select id="edit-out-commodity"></select>
        </div>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr; margin-top:12px;">
        <div class="form-group">
          <label>Warehousing Company</label>
          <select id="edit-out-company"></select>
        </div>
        <div class="form-group">
          <label>Godown / Chamber</label>
          <select id="edit-out-godown"></select>
        </div>
        <div class="form-group">
          <label>Bags to Release</label>
          <input type="number" id="edit-out-bags" min="1" value="${entry.no_of_bags || ''}">
        </div>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr 1fr; margin-top:12px;">
        <div class="form-group">
          <label>Weight (Qtl)</label>
          <input type="number" id="edit-out-weight" step="0.01" min="0" value="${entry.weight || ''}">
        </div>
        <div class="form-group">
          <label>Kanta Weight (Qtl)</label>
          <input type="number" id="edit-out-kanta-weight" step="0.01" min="0" value="${entry.kanta_weight || ''}">
        </div>
        <div class="form-group">
          <label>Avg (Kanta Wt. ÷ Bags)</label>
          <input type="text" id="edit-out-avg" readonly>
        </div>
        <div class="form-group">
          <label>Kanta Charges (₹)</label>
          <input type="number" id="edit-out-kanta-charges" step="0.01" min="0" value="${entry.kanta_charges != null ? entry.kanta_charges : 0}">
        </div>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr; margin-top:12px;">
        <div class="form-group">
          <label>Kanta</label>
          <select id="edit-out-kanta"></select>
        </div>
        <div class="form-group">
          <label>Vehicle No.</label>
          <input type="text" id="edit-out-vehicle" value="${entry.vehicle_no || ''}">
        </div>
        <div class="form-group">
          <label>Labour Name</label>
          <select id="edit-out-labour"></select>
        </div>
        <div class="form-group">
          <label for="edit-out-labour-price">Labour price per bag (₹)</label>
          <input type="number" id="edit-out-labour-price" min="0" step="0.01" value="${entry.labour_price_per_bag ?? ''}">
        </div>
      </div>
      <div class="form-grid" style="grid-template-columns: 1fr; margin-top:12px;">
        <div class="form-group">
          <label>Remarks</label>
          <input type="text" id="edit-out-remarks" value="${entry.remarks || ''}">
        </div>
      </div>
      <div class="btn-group" style="justify-content:flex-end;">
        <button class="btn btn-secondary" id="edit-out-cancel">Cancel</button>
        <button class="btn btn-primary" id="edit-out-save">💾 Save Changes</button>
      </div>
    `;
    App.showModal(html);

    await App.populateSelect(document.getElementById('edit-out-party'), 'parties', 'party_id', 'name');
    await App.populateSelect(document.getElementById('edit-out-commodity'), 'commodities', 'commodity_id', commodityLabelFull);
    await App.populateSelect(document.getElementById('edit-out-company'), 'warehousing_companies', 'company_id', 'company_name');
    await App.populateSelect(document.getElementById('edit-out-kanta'), 'kantas', 'kanta_id', 'kanta_name');
    await App.populateSelect(document.getElementById('edit-out-labour'), 'labours', 'labour_name', 'labour_name');

    document.getElementById('edit-out-party').value = entry.party_id;
    document.getElementById('edit-out-commodity').value = entry.commodity_id;
    document.getElementById('edit-out-company').value = entry.company_id || '';
    document.getElementById('edit-out-kanta').value = entry.kanta_id || '';
    document.getElementById('edit-out-labour').value = entry.labour_name || '';

    await populateEditGodowns(entry.company_id, entry.godown_id);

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

    document.getElementById('edit-out-company').addEventListener('change', function () {
      populateEditGodowns(parseInt(this.value) || null);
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

    // Excess releases are allowed — informational only, never blocks saving.
    const remaining = await DB.getRemainingForPartyCommodity(partyId, commodityId);
    let adjustedRemaining = remaining.bags;
    if (originalEntry.party_id === partyId && originalEntry.commodity_id === commodityId) {
      adjustedRemaining += originalEntry.no_of_bags;
    }
    if (bags > adjustedRemaining) {
      App.showToast(`Note: ${bags} bags exceeds the ${adjustedRemaining} currently on record for this party/commodity`, 'warning');
    }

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

    await DB.put('outward', updated);
    App.hideModal();
    App.showToast('Outward entry updated');
    await refreshTable();
  }

  async function deleteEntry(entry) {
    const ok = await App.confirm('Delete this outward entry (' + (entry.outward_no || '—') + ')? This cannot be undone.');
    if (!ok) return;

    await DB.delete('outward', entry.outward_id);
    App.showToast('Outward entry deleted');
    await refreshTable();
  }

  App.registerPage(PAGE, { init, show });
})();
