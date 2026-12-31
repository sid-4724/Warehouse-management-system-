const WarehouseReceiptsPage = (() => {
  let data = null;
  let selectedIds = new Set();
  let currentMode = 'inward';
  const id = name => document.getElementById('whr-' + name);
  const money = paise => App.formatNumber(paise / 100);
  const label = (row, field) => row[field] || '—';

  function selectMode(mode) {
    currentMode = mode;
    for (const choice of ['inward', 'outward']) {
      const active = choice === mode;
      id('mode-' + choice).setAttribute('aria-pressed', String(active));
      id('mode-' + choice).classList.toggle('btn-primary', active);
      id('mode-' + choice).classList.toggle('btn-secondary', !active);
    }
    document.querySelectorAll('#page-warehouse-receipt [data-whr-mode]').forEach(section => {
      section.hidden = section.dataset.whrMode !== mode;
    });
  }

  function uppercaseInput(event) {
    const field = event.target;
    const start = field.selectionStart;
    const end = field.selectionEnd;
    field.value = field.value.toUpperCase();
    field.setSelectionRange(start, end);
  }

  function options(control, rows, key, text, prompt) {
    control.replaceChildren(new Option(prompt, ''), ...rows.map(row => new Option(text(row), row[key])));
    control.disabled = !rows.length;
  }
  function selectedRows() { return data.available.filter(row => selectedIds.has(row.inward_id)); }
  function updateSelection() {
    const rows = selectedRows();
    const totals = WarehouseReceiptRules.totals(rows);
    const place = rows[0] && WarehouseReceiptRules.location(rows[0]);
    const atPlace = row => WarehouseReceiptRules.location(row) === place;
    const reserved = data.receipts.filter(atPlace).map(row => WarehouseReceiptRules.balance(row, data.releases));
    const availableBags = data.inwards.filter(atPlace).reduce((sum, row) => sum + Number(row.no_of_bags || 0), 0) -
      data.outwards.filter(atPlace).reduce((sum, row) => sum + Number(row.no_of_bags || 0), 0) -
      reserved.reduce((sum, row) => sum + row.bags, 0);
    const availableWeight = data.inwards.filter(atPlace).reduce((sum, row) => sum + Number(row.weight || 0), 0) -
      data.outwards.filter(atPlace).reduce((sum, row) => sum + Number(row.weight || 0), 0) -
      reserved.reduce((sum, row) => sum + row.weight, 0);
    const tooMuch = rows.length && (totals.bags > availableBags || totals.weight > availableWeight + 0.0001);
    id('details').hidden = !rows.length;
    id('selected-count').textContent = rows.length + ' inward entries selected';
    id('bags').value = String(totals.bags);
    id('weight').value = App.formatNumber(totals.weight, 3);
    id('selection-warning').textContent = tooMuch ? 'Selected entries exceed unpledged stock at this godown.' : '';
    id('save').disabled = !rows.length || tooMuch;
  }
  function listEntries() {
    selectedIds = new Set();
    updateSelection();
    const commodity = Number(id('commodity').value);
    const company = Number(id('company').value);
    const godown = Number(id('godown').value);
    const rows = data.available.filter(row => row.commodity_id === commodity && row.company_id === company && row.godown_id === godown)
      .sort((a, b) => a.date.localeCompare(b.date) || a.inward_id - b.inward_id);
    const body = id('entries');
    body.replaceChildren();
    id('entry-help').textContent = !godown ? 'Choose a commodity, company and godown to see inward entries.'
      : rows.length ? 'Select the inward entries for this warehouse receipt.' : 'No eligible inward entries at this godown.';
    rows.forEach((row, index) => {
      const tr = document.createElement('tr');
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.setAttribute('aria-label', 'Select inward entry ' + (row.gate_pass_no || row.inward_id));
      check.onchange = () => { if (check.checked) selectedIds.add(row.inward_id); else selectedIds.delete(row.inward_id); updateSelection(); };
      const first = document.createElement('td');
      first.append(check);
      tr.append(first);
      for (const value of [index + 1, App.formatDate(row.date), data.partyNames.get(row.party_id) || '—',
        row.gate_pass_no || row.inward_id, row.no_of_bags, App.formatNumber(row.weight, 3)]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        tr.append(cell);
      }
      body.append(tr);
    });
  }
  function filterGodowns() {
    const commodity = Number(id('commodity').value);
    const company = Number(id('company').value);
    const ids = new Set(data.available.filter(row => row.commodity_id === commodity && row.company_id === company).map(row => row.godown_id));
    options(id('godown'), data.godowns.filter(row => ids.has(row.godown_id)), 'godown_id',
      row => [row.godown_name, row.chamber_no && 'Ch. ' + row.chamber_no].filter(Boolean).join(' / '), 'Select godown');
    listEntries();
  }
  function filterCompanies() {
    const commodity = Number(id('commodity').value);
    const ids = new Set(data.available.filter(row => row.commodity_id === commodity).map(row => row.company_id));
    options(id('company'), data.companies.filter(row => ids.has(row.company_id)), 'company_id', row => row.company_name,
      'Select warehousing company');
    filterGodowns();
  }
  async function saveReceipt(event) {
    event.preventDefault();
    const button = id('save');
    button.disabled = true;
    try {
      const amount = Number(id('amount').value);
      const disbursement = Number(id('disbursement').value);
      if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(disbursement) || disbursement < 0)
        throw new Error('Enter valid non-negative amounts.');
      await DB.createWarehouseReceipt({ receipt_no: id('number').value.trim().toUpperCase(),
        commodity_id: Number(id('commodity').value), company_id: Number(id('company').value),
        godown_id: Number(id('godown').value), bank_id: Number(id('bank').value),
        inward_ids: [...selectedIds], amount_paise: Math.round(amount * 100),
        disbursement_paise: Math.round(disbursement * 100) });
      App.showToast('Warehouse receipt saved');
      id('create-form').reset();
      await show();
    } catch (error) { App.showToast(error.message, 'error'); }
    finally { updateSelection(); }
  }
  function receiptDetails() {
    const receipt = data.receipts.find(row => row.receipt_no === id('release-number').value.trim());
    const panel = id('release-details');
    panel.hidden = !receipt;
    if (!receipt) return;
    const balance = WarehouseReceiptRules.balance(receipt, data.releases);
    id('release-bags-total').textContent = String(balance.bags);
    id('release-weight-total').textContent = App.formatNumber(balance.weight, 3);
    id('release-bank').textContent = data.bankNames.get(receipt.bank_id) || '—';
    id('release-amount-total').textContent = money(balance.disbursement_paise);
    id('release-submit').disabled = balance.bags <= 0;
    updateReleaseMode();
  }
  function updateReleaseMode() {
    const partial = id('release-mode').value === 'partial';
    id('partial-fields').hidden = !partial;
    id('partial-bags').required = partial;
    id('partial-weight').required = partial;
    const receipt = data.receipts.find(row => row.receipt_no === id('release-number').value.trim());
    if (!receipt) return;
    try {
      const values = WarehouseReceiptRules.release(receipt, data.releases, id('release-mode').value,
        Number(id('partial-bags').value), Number(id('partial-weight').value));
      id('release-preview').textContent = 'Release amount from disbursement: ₹' + money(values.amount_paise);
    } catch { id('release-preview').textContent = partial ? 'Enter bags and weight to calculate WHR amount.' : ''; }
  }
  async function saveRelease(event) {
    event.preventDefault();
    const button = id('release-submit');
    button.disabled = true;
    try {
      const values = await DB.releaseWarehouseReceipt({ receipt_no: id('release-number').value.trim(),
        date: id('release-date').value, mode: id('release-mode').value,
        bags: Number(id('partial-bags').value), weight: Number(id('partial-weight').value) });
      App.showToast(values.bags + ' bags released from receipt');
      id('release-form').reset();
      await show();
    } catch (error) { App.showToast(error.message, 'error'); button.disabled = false; }
  }
  function history() {
    const body = id('history');
    body.replaceChildren();
    for (const receipt of data.receipts.slice().sort((a, b) => b.created_at.localeCompare(a.created_at))) {
      const balance = WarehouseReceiptRules.balance(receipt, data.releases);
      const row = document.createElement('tr');
      for (const value of [receipt.receipt_no, data.commodityNames.get(receipt.commodity_id) || '—',
        data.bankNames.get(receipt.bank_id) || '—', receipt.bags, balance.bags,
        App.formatNumber(balance.weight, 3), '₹' + money(receipt.amount_paise),
        '₹' + money(balance.disbursement_paise)]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      body.append(row);
    }
    const releaseBody = id('release-history');
    releaseBody.replaceChildren();
    for (const release of data.releases.slice().sort((a, b) => b.created_at.localeCompare(a.created_at))) {
      const row = document.createElement('tr');
      for (const value of [release.receipt_no, App.formatDate(release.date), release.mode,
        release.bags, App.formatNumber(release.weight, 3), '₹' + money(release.amount_paise)]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      releaseBody.append(row);
    }
  }
  async function show() {
    const [inwards, outwards, receipts, releases, banks, companies, godowns, commodities, parties] =
      await Promise.all(['inward','outward','warehouse_receipts','warehouse_receipt_releases','banks',
        'warehousing_companies','godowns','commodities','parties'].map(name => DB.getAll(name)));
    data = { inwards, outwards, receipts, releases, banks, companies, godowns, commodities,
      available: WarehouseReceiptRules.selectable(inwards, outwards, receipts, releases),
      partyNames: new Map(parties.map(row => [row.party_id, row.name])),
      bankNames: new Map(banks.map(row => [row.bank_id, row.bank_name])),
      commodityNames: new Map(commodities.map(row => [row.commodity_id, [row.commodity_name, row.variety].filter(Boolean).join(' / ')])) };
    const commodityIds = new Set(data.available.map(row => row.commodity_id));
    options(id('commodity'), commodities.filter(row => commodityIds.has(row.commodity_id)), 'commodity_id',
      row => data.commodityNames.get(row.commodity_id), 'Select commodity');
    options(id('bank'), banks, 'bank_id', row => row.bank_name, 'Select bank');
    options(id('release-number'), receipts, 'receipt_no', row => row.receipt_no, 'Select receipt number');
    const now = new Date();
    id('release-date').value = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0')].join('-');
    filterCompanies();
    receiptDetails();
    history();
    selectMode(currentMode);
  }
  async function init() {
    SafeHTML.set(document.getElementById('page-warehouse-receipt'), `
      <div class="page-header"><h2>Warehouse Receipt</h2></div>
      <div class="whr-mode-picker" role="group" aria-label="Warehouse receipt action">
        <button type="button" class="btn btn-primary" id="whr-mode-inward" aria-pressed="true">Inward · Create receipt</button>
        <button type="button" class="btn btn-secondary" id="whr-mode-outward" aria-pressed="false">Outward · Release receipt</button>
      </div>
      <div class="card" data-whr-mode="inward"><div class="card-title">Inward · Create receipt</div>
        <form id="whr-create-form">
          <div id="whr-details" hidden><p id="whr-selected-count"></p><div class="form-grid">
            <div class="form-group whr-receipt-field"><label for="whr-number">Warehouse receipt number</label><input id="whr-number" required maxlength="100" autocomplete="off"></div>
            <div class="form-group"><label for="whr-bags">Number of bags</label><input id="whr-bags" readonly></div>
            <div class="form-group"><label for="whr-weight">Weight (Qtl)</label><input id="whr-weight" readonly></div>
            <div class="form-group"><label for="whr-bank">Bank</label><select id="whr-bank" required></select></div>
            <div class="form-group"><label for="whr-amount">WHR amount (₹)</label><input id="whr-amount" type="number" min="0" step="0.01" required></div>
            <div class="form-group"><label for="whr-disbursement">Disbursement (₹)</label><input id="whr-disbursement" type="number" min="0" step="0.01" required></div>
          </div><p id="whr-selection-warning" role="status"></p></div>
          <div class="form-grid">
            <div class="form-group"><label for="whr-commodity">Commodity</label><select id="whr-commodity" required></select></div>
            <div class="form-group"><label for="whr-company">Warehousing company</label><select id="whr-company" required></select></div>
            <div class="form-group"><label for="whr-godown">Godown</label><select id="whr-godown" required></select></div>
          </div><p id="whr-entry-help"></p>
          <div class="table-wrapper"><table><thead><tr><th>Select</th><th>No.</th><th>Date</th><th>Party</th><th>Gate pass</th><th>Bags</th><th>Weight (Qtl)</th></tr></thead><tbody id="whr-entries"></tbody></table></div>
          <div class="btn-group"><button class="btn btn-primary" id="whr-save">Save warehouse receipt</button></div>
        </form></div>
      <div class="card" data-whr-mode="outward" hidden><div class="card-title">Outward · Release receipt</div>
        <form id="whr-release-form"><div class="form-grid">
          <div class="form-group whr-receipt-field"><label for="whr-release-number">Warehouse receipt number</label><select id="whr-release-number" required></select></div>
          <div class="form-group"><label for="whr-release-date">Release date</label><input id="whr-release-date" type="date" required></div>
        </div><div id="whr-release-details" hidden>
          <p>Remaining: <strong id="whr-release-bags-total"></strong> bags · <strong id="whr-release-weight-total"></strong> Qtl · Bank: <strong id="whr-release-bank"></strong> · Disbursement balance: ₹<strong id="whr-release-amount-total"></strong></p>
          <div class="form-group"><label for="whr-release-mode">Release type</label><select id="whr-release-mode"><option value="full">Full</option><option value="partial">Partial</option></select></div>
          <div class="form-grid" id="whr-partial-fields" hidden>
            <div class="form-group"><label for="whr-partial-bags">Bags to release</label><input id="whr-partial-bags" type="number" min="1" step="1"></div>
            <div class="form-group"><label for="whr-partial-weight">Weight to release (Qtl)</label><input id="whr-partial-weight" type="number" min="0.001" step="0.001"></div>
          </div><p id="whr-release-preview"></p><button class="btn btn-primary" id="whr-release-submit">Save release</button></div></form></div>
      <div class="card" data-whr-mode="inward"><div class="card-title">Saved receipts</div><div class="table-wrapper"><table><thead><tr>
        <th>WHR no.</th><th>Commodity</th><th>Bank</th><th>Original bags</th><th>Remaining bags</th><th>Remaining weight (Qtl)</th><th>Original WHR amount</th><th>Disbursement balance</th>
        </tr></thead><tbody id="whr-history"></tbody></table></div></div>
      <div class="card" data-whr-mode="outward" hidden><div class="card-title">Release history</div><div class="table-wrapper"><table><thead><tr>
        <th>WHR no.</th><th>Release date</th><th>Type</th><th>Bags</th><th>Weight (Qtl)</th><th>Release amount (₹)</th>
        </tr></thead><tbody id="whr-release-history"></tbody></table></div></div>`);
    id('commodity').onchange = filterCompanies;
    id('mode-inward').onclick = () => selectMode('inward');
    id('mode-outward').onclick = () => selectMode('outward');
    id('number').addEventListener('input', uppercaseInput);
    id('company').onchange = filterGodowns;
    id('godown').onchange = listEntries;
    id('create-form').onsubmit = saveReceipt;
    id('release-number').onchange = receiptDetails;
    id('release-mode').onchange = updateReleaseMode;
    id('partial-bags').oninput = updateReleaseMode;
    id('partial-weight').oninput = updateReleaseMode;
    id('release-form').onsubmit = saveRelease;
  }
  App.registerPage('warehouse-receipt', { init, show });
})();
