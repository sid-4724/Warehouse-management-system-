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

// All register sheets use at most 19 columns, A through S.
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
  const banks = index(data.banks || [], 'bank_id', b => b.bank_name);
  const gatePasses = index(data.inward, 'inward_id', row => row.gate_pass_no || row.inward_id);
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
  sheet(book, 'Rent Report', ['Warehousing company', 'Saved date', 'Invoice number', 'Month', 'Invoice value (₹)'],
    (data.rent_records || []).map(row => [row.company_name, row.saved_date, row.invoice_number,
      /^\d{4}-(0[1-9]|1[0-2])$/.test(row.period || '') ? row.period : row.saved_date.slice(0, 7),
      row.amount_paise / 100]), [5]);
  sheet(book, 'Warehouse Receipts', ['WHR number', 'Created at', 'Commodity', 'Warehousing company', 'Godown',
    'Bank', 'Gate passes', 'Bags', 'Weight (Qtl)', 'WHR amount (₹)', 'Disbursement (₹)'],
    (data.warehouse_receipts || []).map(row => [row.receipt_no, row.created_at, goods.get(row.commodity_id),
      companies.get(row.company_id), godowns.get(row.godown_id), banks.get(row.bank_id),
      row.inward_ids.map(id => gatePasses.get(id) || id).join(', '), row.bags, row.weight,
      row.amount_paise / 100, row.disbursement_paise / 100]), [10, 11]);
  sheet(book, 'WHR Releases', ['WHR number', 'Release date', 'Type', 'Bags', 'Weight (Qtl)', 'Release amount (₹)'],
    (data.warehouse_receipt_releases || []).map(row => [row.receipt_no, row.date, row.mode,
      row.bags, row.weight, row.amount_paise / 100]), [6]);
  sheet(book, 'Parties', ['Party', 'Village', 'Phone'], data.parties.map(p => [p.name,p.village,p.phone]));
  return writeExcel(book, { features: [registerFilters] });
}

if (typeof module !== 'undefined') module.exports = { makeWorkbook };
