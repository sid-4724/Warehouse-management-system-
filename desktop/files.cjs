const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const ExcelJS = require('exceljs');

function index(rows, key, label) {
  return new Map(rows.map(row => [row[key], label(row)]));
}

function sheet(book, name, headings, rows) {
  const ws = book.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.addRow(headings);
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF006D5D' } };
  // Imported text stays a literal cell. Never accept formula or hyperlink objects from a backup.
  for (const row of rows) {
    ws.addRow(row.map(value => value == null || typeof value === 'number' ? value : String(value)));
  }
  ws.columns.forEach((col, i) => { col.width = Math.max(16, headings[i].length + 4); });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headings.length } };
  return ws;
}

function makeWorkbook(data) {
  const book = new ExcelJS.Workbook();
  book.creator = 'GodownMS';
  const parties = index(data.parties, 'party_id', p => p.name);
  const goods = index(data.commodities, 'commodity_id', c => [c.commodity_name, c.variety].filter(Boolean).join(' / '));
  const companies = index(data.warehousing_companies, 'company_id', c => c.company_name);
  const godowns = index(data.godowns, 'godown_id', g => [g.godown_name, g.chamber_no].filter(Boolean).join(' / '));
  const scales = index(data.kantas, 'kanta_id', k => k.kanta_name);
  for (const [name, entries, ref] of [['Inward', data.inward, 'gate_pass_no'], ['Outward', data.outward, 'outward_no']]) {
    const ws = sheet(book, name, [name === 'Inward' ? 'Gate pass' : 'Outward number', 'Date', 'Party', 'Commodity',
      'Warehousing company', 'Godown', 'Bags', 'Weight (Qtl)', 'Kanta weight (Qtl)', 'Vehicle', 'Labour',
      'Labour price / bag (₹)', 'Labour amount (₹)', 'Kanta', 'Kanta charges (₹)', 'Rate', 'Freight (₹)', 'Driver', 'Remarks'],
      entries.map(r => [String(r[ref] ?? ''), r.date, parties.get(r.party_id), goods.get(r.commodity_id),
        companies.get(r.company_id), godowns.get(r.godown_id), r.no_of_bags, r.weight, r.kanta_weight,
        r.vehicle_no, r.labour_name, r.labour_price_per_bag,
        r.labour_price_per_bag == null ? null : Math.round(r.labour_price_per_bag * 100) * r.no_of_bags / 100,
        scales.get(r.kanta_id), r.kanta_charges, r.rate, r.freight, r.driver_name, r.remarks]));
    for (const col of [12, 13, 15, 16, 17]) ws.getColumn(col).numFmt = '#,##0.00';
  }
  const invoiceRows = [];
  for (const inv of data.invoices ?? []) {
    for (const item of inv.items) {
      invoiceRows.push([inv.number, inv.date, inv.party_name, item.description, item.quantity,
        item.rate_paise / 100, item.amount_paise / 100]);
    }
  }
  const summary = sheet(book, 'Invoices', ['Invoice number', 'Date', 'Party', 'Total (₹)', 'Notes'],
    (data.invoices ?? []).map(i => [i.number, i.date, i.party_name, i.total_paise / 100, i.notes]));
  summary.getColumn(4).numFmt = '#,##0.00';
  const items = sheet(book, 'Invoice lines', ['Invoice number', 'Date', 'Party', 'Description', 'Quantity', 'Unit price (₹)', 'Amount (₹)'], invoiceRows);
  items.getColumn(6).numFmt = items.getColumn(7).numFmt = '#,##0.00';
  sheet(book, 'Parties', ['Party', 'Village', 'Phone'], data.parties.map(p => [p.name,p.village,p.phone]));
  return book;
}

async function atomicWrite(filename, content) {
  const temporary = path.join(path.dirname(filename), '.' + randomUUID() + '.tmp');
  try {
    await fs.writeFile(temporary, content, { flag: 'wx', mode: 0o600, flush: true });
    await fs.rename(temporary, filename);
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

async function writeBackup(folder, data, now = new Date()) {
  const day = [now.getFullYear(), String(now.getMonth() + 1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
  const daily = path.join(folder, 'Daily');
  await fs.mkdir(daily, { recursive: true });
  const json = JSON.stringify(data);
  await atomicWrite(path.join(folder, 'GodownMS.json'), json);
  await atomicWrite(path.join(daily, day + '.json'), json);
  const bytes = await makeWorkbook(data).xlsx.writeBuffer();
  await atomicWrite(path.join(daily, day + '.xlsx'), bytes);
  await atomicWrite(path.join(folder, 'GodownMS.xlsx'), bytes);
  return { folder, savedAt: now.toISOString() };
}

module.exports = { writeBackup, makeWorkbook };
