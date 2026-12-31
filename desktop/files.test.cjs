const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const Excel = require('exceljs');
const { writeBackup } = require('./files.cjs');
const {makeWorkbook} = require('../src/data/workbook.js');
const writeExcel = require('write-excel-file/node');

test('formula-like input stays text in every exported register row', async () => {
  const values = ['=1+1','+1+1','-1+1','@SUM(A1)', '\t=1+1', '\r=1+1'];
  const data={parties:values.map((name,i)=>({party_id:i+1,name})), commodities:[], godowns:[],warehousing_companies:[],kantas:[],outward:[],
    inward:values.map((value,i)=>({party_id:i+1,gate_pass_no:value,vehicle_no:value,remarks:value}))};
  const workbook=new Excel.Workbook();
  await workbook.xlsx.load(await makeWorkbook(data,writeExcel).toBuffer());
  for(let i=0;i<values.length;i++) for(const column of ['A','C','J','S']) {
    const cell=workbook.getWorksheet('Inward').getCell(column+(i+2));
    assert.equal(cell.type,Excel.ValueType.String);
    // XML readers normalize carriage returns to line feeds; the cell stays text.
    assert.equal(cell.value,values[i].replace(/\r/g,'\n'));
  }
});

test('latest and dated backups preserve amounts, edits, and recovery when the workbook cannot be replaced', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'godown-test-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const data = { parties: [{ party_id: 1, name: '=Trading Co' }], commodities: [], godowns: [],
    warehousing_companies: [], kantas: [], labours: [], counters: [], settings: [], rates: [],
    inward: [{ gate_pass_no: '001', party_id: 1, no_of_bags: 8, labour_price_per_bag: 2.75 }], outward: [],
    rent_records: [{company_id:1,company_name:'Company',party_id:1,party_name:'Party',commodity_id:1,
      godown_id:null,period:'2026-12',rate:10,saved_date:'2026-12-10',saved_at:'2026-12-10T10:00:00.000Z',
      invoice_number:'001',amount_paise:30000}],
    invoices: [{ number: 'I-01', date: '2026-12-01', party_name: '=Trading Co', total_paise: 2250,
      items: [{ description: 'Handling', quantity: 3, rate_paise: 750, amount_paise: 2250 }] }] };
  const day1 = new Date(2026,11,1,16);
  const day2 = new Date(2026,11,2,9);
  await writeBackup(dir,data,day1);
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(dir,'Complete Backup','2026-12-01.json'))), data);
  const wb = new Excel.Workbook();
  await wb.xlsx.readFile(path.join(dir,'GodownMS.xlsx'));
  assert.equal(wb.getWorksheet('Inward').autoFilter, 'A1:S1');
  assert.equal(wb.getWorksheet('Inward').views[0].ySplit, 1);
  assert.equal(wb.getWorksheet('Inward').getCell('A2').value,'001');
  assert.equal(wb.getWorksheet('Inward').getCell('C2').value,'=Trading Co');
  assert.equal(wb.getWorksheet('Inward').getCell('M2').value,22);
  assert.deepEqual(wb.worksheets.map(sheet => sheet.name), ['Inward', 'Outward', 'Rent Report', 'Warehouse Receipts', 'WHR Releases', 'Parties']);
  assert.equal(wb.getWorksheet('Rent Report').getCell('C2').value, '001');
  assert.equal(wb.getWorksheet('Rent Report').getCell('E2').value, 300);
  const originalJSON = await fs.readFile(path.join(dir, 'GodownMS.json'), 'utf8');
  await assert.rejects(writeBackup(dir, data, day1, () => ({toBuffer: async () => {throw new Error('Simulated workbook failure');}})), /Simulated workbook failure/);
  assert.equal(await fs.readFile(path.join(dir, 'GodownMS.json'), 'utf8'), originalJSON);
  data.inward[0].no_of_bags = 9;
  await fs.rename(path.join(dir,'GodownMS.xlsx'),path.join(dir,'older.xlsx'));
  await fs.mkdir(path.join(dir,'GodownMS.xlsx'));
  await assert.rejects(writeBackup(dir,data,day2));
  assert.equal(JSON.parse(await fs.readFile(path.join(dir,'GodownMS.json'),'utf8')).inward[0].no_of_bags,8);
  await fs.rmdir(path.join(dir,'GodownMS.xlsx'));
  await writeBackup(dir,data,day2);
  assert.equal(JSON.parse(await fs.readFile(path.join(dir,'Daily','2026-12-01.json'))).inward[0].no_of_bags,8);
  await wb.xlsx.readFile(path.join(dir,'GodownMS.xlsx'));
  assert.equal(wb.getWorksheet('Inward').getCell('M2').value,24.75);
});

test('backup refuses a linked daily directory and leaves its target untouched', {skip: process.platform === 'win32'}, async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'warehouse-folders-'));
  t.after(() => fs.rm(root, {recursive:true, force:true}));
  const backup = path.join(root, 'backups');
  const personal = path.join(root, 'other');
  await fs.mkdir(backup);
  await fs.mkdir(personal);
  await fs.symlink(personal, path.join(backup, 'Daily'), 'dir');
  await assert.rejects(writeBackup(backup, {}), /directory/);
  assert.deepEqual(await fs.readdir(personal), []);
});
