const RentReport = (() => {
  function rentMonth(row) {
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(row.period || '')
      ? row.period : String(row.saved_date || '').slice(0, 7);
  }

  async function render(container) {
    SafeHTML.set(container, '<div class="card no-print"><div class="card-title">Rent Report</div>' +
      '<form id="rr-form" class="filter-bar">' +
      '<div class="form-group"><label for="rr-company">Warehousing company</label>' +
      '<select id="rr-company" required><option value="">Select company</option></select></div>' +
      '<div class="form-group"><label for="rr-from">From date</label><input id="rr-from" type="date" required></div>' +
      '<div class="form-group"><label for="rr-to">To date</label><input id="rr-to" type="date" required></div>' +
      '<button class="btn btn-primary" type="submit">Generate report</button></form>' +
      '<p>Date range and month refer to the rent period, even if the invoice was saved later.</p></div><div id="rr-output"></div>');
    const companies = await DB.getAll('warehousing_companies');
    const saved = await DB.getAll('rent_records');
    const names = new Map(companies.map(row => [row.company_id, row.company_name]));
    for (const row of saved) if (!names.has(row.company_id)) names.set(row.company_id, row.company_name);
    const select = document.getElementById('rr-company');
    for (const [id, name] of names) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = name;
      select.append(option);
    }
    const now = new Date();
    const today = [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
    document.getElementById('rr-from').value = today.slice(0, 7) + '-01';
    document.getElementById('rr-to').value = today;
    document.getElementById('rr-form').onsubmit = async event => {
      event.preventDefault();
      const from = document.getElementById('rr-from').value;
      const to = document.getElementById('rr-to').value;
      if (from > to) { App.showToast('From date must be on or before To date.', 'error'); return; }
      try {
        const records = (await DB.getAll('rent_records'))
          .filter(row => row.company_id === Number(select.value) && rentMonth(row) >= from.slice(0, 7) && rentMonth(row) <= to.slice(0, 7))
          .sort((a,b) => rentMonth(a).localeCompare(rentMonth(b)) || a.invoice_number.localeCompare(b.invoice_number, undefined, {numeric:true}));
        const output = document.getElementById('rr-output');
        SafeHTML.set(output, '<div class="card"><h3>Rent Report</h3><p id="rr-heading"></p>' +
          '<button class="btn btn-secondary no-print" data-print-report="Rent Report">Print</button>' +
          '<div class="table-wrapper"><table><thead><tr><th>Serial Number</th><th>Invoice Number</th>' +
          '<th>Month</th><th>Invoice Value (₹)</th></tr></thead><tbody id="rr-rows"></tbody></table></div>' +
          '<p id="rr-empty" hidden>No saved rent in this date range.</p></div>');
        document.getElementById('rr-heading').textContent = select.selectedOptions[0].textContent +
          ' · ' + App.formatDate(from) + ' – ' + App.formatDate(to);
        const tbody = document.getElementById('rr-rows');
        records.forEach((record,index) => {
          const tr = document.createElement('tr');
          const month = new Date(rentMonth(record) + '-01T12:00:00').toLocaleDateString('en-IN', {month:'long',year:'numeric'});
          for (const value of [index + 1, record.invoice_number, month, App.formatNumber(record.amount_paise / 100)]) {
            const cell = document.createElement('td');
            cell.textContent = value;
            tr.append(cell);
          }
          tbody.append(tr);
        });
        document.getElementById('rr-empty').hidden = records.length > 0;
      } catch (error) { App.showToast('Could not generate report. ' + error.message, 'error'); }
    };
  }
  return { render };
})();
