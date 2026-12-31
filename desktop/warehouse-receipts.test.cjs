const test = require('node:test');
const assert = require('node:assert/strict');
const Rules = require('../src/receipts/rules.js');
const Schema = require('../src/data/snapshot-schema.js');
const { makeWorkbook } = require('../src/data/workbook.js');

const inwards = [
  { inward_id: 1, gate_pass_no: 'G1', commodity_id: 1, company_id: 1, godown_id: 1, no_of_bags: 10, weight: 5 },
  { inward_id: 2, gate_pass_no: 'G2', commodity_id: 1, company_id: 1, godown_id: 1, no_of_bags: 20, weight: 10 },
  { inward_id: 3, gate_pass_no: 'G3', commodity_id: 2, company_id: 2, godown_id: 2, no_of_bags: 8, weight: 4 }
];
const receipt = { receipt_no: 'WHR-1', commodity_id: 1, company_id: 1, godown_id: 1,
  bank_id: 1, inward_ids: [1], bags: 10, weight: 5, amount_paise: 100000,
  disbursement_paise: 75000, created_at: '2026-12-28T10:00:00.000Z' };

test('eligible inward entries exclude an active receipt and follow stock limits', () => {
  assert.deepEqual(Rules.selectable(inwards, [], [receipt], []).map(row => row.inward_id), [2, 3]);
  assert.deepEqual(Rules.selectable(inwards, [{ commodity_id: 1, company_id: 1, godown_id: 1,
    no_of_bags: 15 }], [receipt], []).map(row => row.inward_id), [3]);
  const full = [{ receipt_no: 'WHR-1', bags: 10, weight: 5, amount_paise: 75000 }];
  assert.deepEqual(Rules.selectable(inwards, [], [receipt], full).map(row => row.inward_id), [1, 2, 3]);
});

test('partial and full releases allocate the disbursement by weight', () => {
  const partial = Rules.release(receipt, [], 'partial', 4, 2);
  assert.deepEqual(partial, { bags: 4, weight: 2, amount_paise: 30000 });
  const remaining = Rules.balance(receipt, [{ receipt_no: receipt.receipt_no, ...partial }]);
  assert.deepEqual(remaining, { bags: 6, weight: 3, disbursement_paise: 45000 });
  assert.deepEqual(Rules.release(receipt, [{ receipt_no: receipt.receipt_no, ...partial }], 'full'),
    { bags: 6, weight: 3, amount_paise: 45000 });
  assert.throws(() => Rules.release(receipt, [], 'partial', 11, 2), /Partial release/);
});

test('warehouse receipt survives JSON validation and appears in Excel backup', () => {
  const data = { parties: [], inward: inwards, outward: [], commodities: [], warehousing_companies: [],
    godowns: [], kantas: [], banks: [{ bank_id: 1, bank_name: 'Bank A' }],
    warehouse_receipts: [receipt], warehouse_receipt_releases: [{ release_id: 1, receipt_no: 'WHR-1',
      date: '2026-12-28', mode: 'partial', bags: 4, weight: 2, amount_paise: 30000,
      created_at: '2026-12-28T11:00:00.000Z' }] };
  assert.deepEqual(Schema.parse(JSON.stringify(data)).warehouse_receipts, [receipt]);
  let sheets;
  makeWorkbook(data, book => { sheets = book; });
  assert.equal(sheets.find(row => row.sheet === 'Warehouse Receipts').data[1][0].value, 'WHR-1');
  assert.equal(sheets.find(row => row.sheet === 'WHR Releases').data[1][5].value, 300);
});
