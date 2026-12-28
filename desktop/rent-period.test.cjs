const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { makeWorkbook } = require('../src/data/workbook.js');

const septemberRent = {
  company_id: 1, company_name: 'Warehouse A', invoice_number: 'SEPT-1',
  period: '2026-09', saved_date: '2026-12-26', amount_paise: 100000
};

test('Rent Report filters and displays the rent period, not the later save date', async () => {
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, {
      value: '', hidden: false, textContent: '', children: [],
      append(child) { this.children.push(child); }
    });
    return elements.get(id);
  };
  const document = {
    getElementById: element,
    createElement: () => ({ textContent: '', children: [], append(child) { this.children.push(child); } })
  };
  element('rr-company').selectedOptions = [{ textContent: 'Warehouse A' }];
  const context = {
    document,
    SafeHTML: { set(target) { target.children = []; element('rr-rows').children = []; } },
    DB: { async getAll(store) {
      return store === 'warehousing_companies'
        ? [{ company_id: 1, company_name: 'Warehouse A' }]
        : [septemberRent];
    } },
    App: { formatDate: value => value, formatNumber: value => String(value), showToast: message => { throw Error(message); } }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/reports/rent-report.js'), 'utf8'), context);
  await vm.runInNewContext('RentReport.render({})', context);
  element('rr-company').value = '1';
  element('rr-from').value = '2026-09-01';
  element('rr-to').value = '2026-09-30';
  await element('rr-form').onsubmit({ preventDefault() {} });
  const rows = element('rr-rows').children;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].children[1].textContent, 'SEPT-1');
  assert.equal(rows[0].children[2].textContent, 'September 2026');
  element('rr-from').value = '2026-12-01';
  element('rr-to').value = '2026-12-31';
  await element('rr-form').onsubmit({ preventDefault() {} });
  assert.equal(element('rr-rows').children.length, 0);
});

test('Excel Rent Report keeps save date but puts the rent period in Month', () => {
  let book;
  makeWorkbook({ parties: [], commodities: [], warehousing_companies: [], godowns: [],
    kantas: [], inward: [], outward: [], rent_records: [septemberRent] }, value => { book = value; });
  const row = book.find(sheet => sheet.sheet === 'Rent Report').data[1];
  assert.equal(row[1].value, '2026-12-26');
  assert.equal(row[3].value, '2026-09');
  assert.equal(row[4].value, 1000);
});
