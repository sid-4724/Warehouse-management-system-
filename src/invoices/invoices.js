// Service invoices are billing records. Creating one does not move stock.
(() => {
  let editing = null;
  const el = id => document.getElementById('inv-' + id);
  const money = paise => '₹' + App.formatNumber(paise / 100);
  const escape = value => String(value ?? '').replace(/[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  function addLine(item = {}) {
    const row = el('lines').insertRow();
    row.innerHTML = `<td><input aria-label="Description" type="text" maxlength="200" required></td>
      <td><input aria-label="Quantity" type="number" min="1" max="1000000" step="1" required></td>
      <td><input aria-label="Unit price" type="number" min="0" max="10000000" step="0.01" required></td>
      <td data-amount></td><td><button type="button" class="btn btn-secondary btn-sm">Remove</button></td>`;
    const [description, quantity, rate] = row.querySelectorAll('input');
    description.value = item.description ?? '';
    quantity.value = item.quantity ?? 1;
    rate.value = item.rate_paise == null ? '' : (item.rate_paise / 100).toFixed(2);
    row.querySelector('button').onclick = () => { row.remove(); if (!el('lines').rows.length) addLine(); total(); };
    total();
  }

  function readLine(row) {
    const [description, quantity, rate] = row.querySelectorAll('input');
    const ratePaise = Math.round(Number(rate.value) * 100);
    return { description: description.value.trim(), quantity: quantity.valueAsNumber,
      rate_paise: ratePaise, amount_paise: quantity.valueAsNumber * ratePaise };
  }

  function total() {
    let sum = 0;
    for (const row of el('lines').rows) {
      const line = readLine(row);
      row.querySelector('[data-amount]').textContent = Number.isSafeInteger(line.amount_paise) ? money(line.amount_paise) : '—';
      sum += line.amount_paise;
    }
    el('total').textContent = Number.isSafeInteger(sum) ? money(sum) : '—';
  }

  function reset() {
    editing = null;
    el('form').reset();
    el('number').readOnly = false;
    el('date').value = App.today();
    el('lines').replaceChildren();
    addLine();
    el('save').textContent = 'Save invoice';
  }

  async function edit(invoice) {
    reset();
    editing = invoice;
    el('number').value = invoice.number;
    el('number').readOnly = true;
    el('date').value = invoice.date;
    if (![...el('party').options].some(o => o.value === String(invoice.party_id))) {
      el('party').add(new Option(invoice.party_name, invoice.party_id));
    }
    el('party').value = invoice.party_id;
    el('notes').value = invoice.notes || '';
    el('lines').replaceChildren();
    invoice.items.forEach(addLine);
    el('save').textContent = 'Save changes';
    el('date').focus();
  }

  async function print(invoice) {
    const business = await DB.getBusinessSettings();
    App.printSlip(`<article class="slip"><header class="slip-header"><h1>${escape(business.company_name)}</h1>
      <p>Invoice ${escape(invoice.number)}</p></header><p>Bill to: ${escape(invoice.party_name)}</p>
      <p>Date: ${escape(App.formatDate(invoice.date))}</p><table class="slip-table"><thead><tr>
      <th>Description</th><th>Quantity</th><th>Unit price</th><th>Amount</th></tr></thead><tbody>
      ${invoice.items.map(i => `<tr><td>${escape(i.description)}</td><td>${i.quantity}</td>
        <td>${money(i.rate_paise)}</td><td>${money(i.amount_paise)}</td></tr>`).join('')}
      </tbody></table><p><strong>Total: ${money(invoice.total_paise)}</strong></p><p>${escape(invoice.notes)}</p></article>`);
  }

  async function list() {
    const records = (await DB.getAll('invoices')).sort((a,b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
    el('records').replaceChildren();
    if (!records.length) el('records').innerHTML = '<tr><td colspan="5" class="table-empty">No invoices yet</td></tr>';
    for (const invoice of records) {
      const row = el('records').insertRow();
      for (const value of [invoice.number, App.formatDate(invoice.date), invoice.party_name, money(invoice.total_paise)]) {
        row.insertCell().textContent = value;
      }
      const actions = row.insertCell();
      for (const [label, action] of [['Edit', edit], ['Print', print]]) {
        const button = document.createElement('button');
        button.className = 'btn btn-secondary btn-sm';
        button.textContent = label;
        button.onclick = () => action(invoice);
        actions.append(button);
      }
    }
  }

  async function save(event) {
    event.preventDefault();
    if (el('save').disabled) return;
    const number = el('number').value.trim();
    const items = Array.from(el('lines').rows, readLine);
    const sum = items.reduce((s,i) => s + i.amount_paise, 0);
    if (!number || items.some(i => !i.description) || !Number.isSafeInteger(sum)) {
      App.showToast('Enter a number, a description for each line, and a valid total.', 'error'); return;
    }
    const party = el('party').selectedOptions[0];
    const invoice = { number, date: el('date').value, party_id: Number(party.value), party_name: party.textContent,
      items, total_paise: sum, notes: el('notes').value.trim() };
    el('save').disabled = true;
    try {
      if (editing) await DB.put('invoices', invoice);
      else await DB.add('invoices', invoice);
      reset();
      await list();
      App.showToast('Invoice saved');
    } catch (error) {
      App.showToast(error.name === 'ConstraintError' ? 'This invoice number is already in use.' : 'Invoice could not be saved: ' + error.message, 'error');
    } finally { el('save').disabled = false; }
  }

  async function show() {
    const selected = el('party').value;
    await App.populateSelect(el('party'), 'parties', 'party_id', 'name');
    el('party').value = selected;
    await list();
  }

  function init() {
    document.getElementById('page-invoices').innerHTML = `
      <div class="page-header"><h2>Invoices</h2></div>
      <form id="inv-form" class="card no-print">
        <div class="form-grid">
          <label class="form-group">Invoice number<input type="text" id="inv-number" required maxlength="60"></label>
          <label class="form-group">Date<input type="date" id="inv-date" required></label>
          <label class="form-group">Bill to party<select id="inv-party" required></select></label>
        </div>
        <div class="table-wrapper" style="margin:16px 0"><table class="invoice-lines"><thead><tr>
          <th>Description</th><th>Quantity</th><th>Unit price (₹)</th><th>Amount</th><th></th>
        </tr></thead><tbody id="inv-lines"></tbody></table></div>
        <button class="btn btn-secondary btn-sm" type="button" id="inv-add">Add line</button>
        <p style="margin:12px 0"><strong>Total <span id="inv-total"></span></strong></p>
        <label class="form-group">Notes<input type="text" id="inv-notes"></label>
        <div class="btn-group"><button id="inv-save" class="btn btn-primary">Save invoice</button>
        <button id="inv-reset" type="button" class="btn btn-secondary">Clear</button></div>
      </form>
      <div class="card"><div class="card-title">Saved invoices</div><div class="table-wrapper"><table>
        <thead><tr><th>Invoice number</th><th>Date</th><th>Party</th><th>Total</th><th>Actions</th></tr></thead>
        <tbody id="inv-records"></tbody></table></div></div>`;
    el('form').onsubmit = save;
    el('lines').oninput = total;
    el('add').onclick = () => addLine();
    el('reset').onclick = reset;
    reset();
  }

  App.registerPage('invoices', { init, show });
})();
