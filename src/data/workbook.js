function index(rows, key, label) {
  return new Map(rows.map(row => [row[key], label(row)]));
}

function sheet(book, name, headings, rows, moneyColumns = []) {
  const heading = headings.map(value => ({
    value, fontWeight: 'bold', color: '#FFFFFF', backgroundColor: '#006D5D'
  }));
  const data = rows.map(row => row.map((value, index) => {
    if (value == null) return null;
    if (typeof value !== 'number') return { type: String, value: String(value) };
    if (moneyColumns.includes(index + 1)) return { type: Number, value, format: '#,##0.00' };
    return value;
  }));
  book.push({ sheet: name, data: [heading, ...data], stickyRowsCount: 1,
    columns: headings.map(label => ({ width: Math.max(16, label.length + 4) })) });
}

// All five register sheets use at most 19 columns, A through S.
const registerFilters = { files: { transform: {
  'xl/worksheets/sheet{id}.xml': {
    transform(xml, options) {
      const lastColumn = String.fromCharCode(64 + options.columns.length);
      return xml.replace('</sheetData>', '</sheetData><autoFilter ref="A1:' + lastColumn + '1"/>');
    }
  }
} } };

function makeWorkbook(data, writeExcel) {
  const book = [];
  const parties = index(data.parties, 'party_id', p => p.name);
  const goods = index(data.commodities, 'commodity_id', c => [c.commodity_name, c.variety].filter(Boolean).join(' / '));
  const companies = index(data.warehousing_companies, 'company_id', c => c.company_name);
  const godowns = index(data.godowns, 'godown_id', g => [g.godown_name, g.chamber_no].filter(Boolean).join(' / '));
  const scales = index(data.kantas, 'kanta_id', k => k.kanta_name);
  for (const [name, entries, ref] of [['Inward', data.inward, 'gate_pass_no'], ['Outward', data.outward, 'outward_no']]) {
    sheet(book, name, [name === 'Inward' ? 'Gate pass' : 'Outward number', 'Date', 'Party', 'Commodity',
      'Warehousing company', 'Godown', 'Bags', 'Weight (Qtl)', 'Kanta weight (Qtl)', 'Vehicle', 'Labour',
      'Labour price / bag (₹)', 'Labour amount (₹)', 'Kanta', 'Kanta charges (₹)', 'Rate', 'Freight (₹)', 'Driver', 'Remarks'],
      entries.map(r => [String(r[ref] ?? ''), r.date, parties.get(r.party_id), goods.get(r.commodity_id),
        companies.get(r.company_id), godowns.get(r.godown_id), r.no_of_bags, r.weight, r.kanta_weight,
        r.vehicle_no, r.labour_name, r.labour_price_per_bag,
        r.labour_price_per_bag == null ? null : Math.round(r.labour_price_per_bag * 100) * r.no_of_bags / 100,
        scales.get(r.kanta_id), r.kanta_charges, r.rate, r.freight, r.driver_name, r.remarks]), [12, 13, 15, 16, 17]);
  }
  const invoiceRows = [];
  for (const inv of data.invoices ?? []) {
    for (const item of inv.items) {
      invoiceRows.push([inv.number, inv.date, inv.party_name, item.description, item.quantity,
        item.rate_paise / 100, item.amount_paise / 100]);
    }
  }
  sheet(book, 'Invoices', ['Invoice number', 'Date', 'Party', 'Total (₹)', 'Notes'],
    (data.invoices ?? []).map(i => [i.number, i.date, i.party_name, i.total_paise / 100, i.notes]), [4]);
  sheet(book, 'Invoice lines', ['Invoice number', 'Date', 'Party', 'Description', 'Quantity', 'Unit price (₹)', 'Amount (₹)'], invoiceRows, [6, 7]);
  sheet(book, 'Parties', ['Party', 'Village', 'Phone'], data.parties.map(p => [p.name,p.village,p.phone]));
  return writeExcel(book, { features: [registerFilters] });
}

if (typeof module !== 'undefined') module.exports = { makeWorkbook };
