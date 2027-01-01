/* Shared by the browser importer and the isolated desktop main process. */
const SnapshotSchema = (() => {
  const MAX_BYTES = 32 * 1024 * 1024;
  const MAX_ROWS = 100000;
  const tables = ['parties', 'commodities', 'godowns', 'warehousing_companies', 'kantas',
    'labours', 'banks', 'settings', 'rates', 'inward', 'outward', 'counters', 'invoices', 'rent_records',
    'warehouse_receipts', 'warehouse_receipt_releases'];
  const forbidden = new Set(['__proto__', 'constructor', 'prototype']);
  const movement = 'party_id commodity_id godown_id company_id kanta_id no_of_bags weight kanta_weight rate freight avg kanta_charges vehicle_no driver_name labour_name labour_price_per_bag remarks date';
  const fields = {
    parties: 'party_id name address phone village', commodities: 'commodity_id commodity_name variety unit',
    godowns: 'godown_id godown_name chamber_no capacity_bags company_id',
    warehousing_companies: 'company_id company_name godown_id', kantas: 'kanta_id kanta_name', labours: 'labour_id labour_name',
    banks: 'bank_id bank_name',
    rates: 'rate_id commodity_id rate_per_quintal_per_month effective_from',
    inward: movement + ' inward_id gate_pass_no', outward: movement + ' outward_id outward_no inward_id',
    counters: 'name value',
    rent_records: 'company_id company_name party_id party_name commodity_id godown_id period rate amount_paise invoice_number saved_date saved_at',
    warehouse_receipts: 'receipt_no commodity_id company_id godown_id bank_id inward_ids bags weight amount_paise disbursement_paise created_at',
    warehouse_receipt_releases: 'release_id receipt_no date bags weight amount_paise mode created_at',
    invoices: 'number date party_id party_name address phone gstin items subtotal_paise tax_paise total_paise notes created_at',
    settings: 'key company_name address phone fax tin gstin enabled hash salt hint idle_minutes folder'
  };
  const numeric = new Set('no_of_bags bags weight kanta_weight avg rate freight kanta_charges labour_price_per_bag rate_per_quintal_per_month value idle_minutes capacity_bags quantity'.split(' '));
  function fail(where) { throw new Error('Invalid backup field or limit at ' + where); }
  function inspect(value, where, depth = 0) {
    if (depth > 8) fail(where);
    if (typeof value === 'string' && value.length > 16384) fail(where);
    if (typeof value === 'number' && !Number.isFinite(value)) fail(where);
    if (value && typeof value === 'object') {
      if (!Array.isArray(value) && ![Object.prototype, null].includes(Object.getPrototypeOf(value))) fail(where);
      if (Array.isArray(value) && value.length > MAX_ROWS) fail(where);
      for (const key of Object.keys(value)) {
        if (forbidden.has(key)) fail(where + '.reserved-key');
        inspect(value[key], where + '.' + key, depth + 1);
      }
    } else if (!['string', 'number', 'boolean'].includes(typeof value) && value !== null) fail(where);
  }
  function validate(data) {
    inspect(data, 'snapshot');
    if (!data || Array.isArray(data) || typeof data !== 'object') fail('snapshot');
    if (new TextEncoder().encode(JSON.stringify(data)).length > MAX_BYTES) fail('file size');
    if (!Array.isArray(data.parties) && !Array.isArray(data.inward)) fail('tables');
    for (const key of Object.keys(data)) if (!tables.includes(key) && key !== '_exportDate') fail(key);
    for (const table of tables) {
      if (data[table] === undefined) continue;
      if (!Array.isArray(data[table])) fail(table);
      for (const [i, row] of data[table].entries()) {
        const at = table + '[' + i + ']';
        if (!row || Array.isArray(row) || typeof row !== 'object') fail(at);
        for (const [key, value] of Object.entries(row)) {
          if (!fields[table].split(' ').includes(key)) fail(at + '.' + key);
          if (value === null) continue;
          if (key.endsWith('_id') && (!Number.isSafeInteger(value) || value <= 0)) fail(at + '.' + key);
          if (key.endsWith('_paise') && !Number.isSafeInteger(value)) fail(at + '.' + key);
          if (['no_of_bags','weight','kanta_weight','avg','rate','freight','kanta_charges','labour_price_per_bag','rate_per_quintal_per_month','value','idle_minutes'].includes(key) && (typeof value !== 'number' || value < 0)) fail(at + '.' + key);
          if (typeof value === 'object' && !(table === 'invoices' && key === 'items' && Array.isArray(value)) &&
              !(table === 'warehouse_receipts' && key === 'inward_ids' && Array.isArray(value))) fail(at + '.' + key);
          if (numeric.has(key) && (typeof value !== 'number' || value < 0)) fail(at + '.' + key);
          if (key === 'enabled' && typeof value !== 'boolean') fail(at + '.' + key);
          if (!numeric.has(key) && !key.endsWith('_id') && !key.endsWith('_paise') && !['enabled','items','inward_ids'].includes(key) && typeof value !== 'string') fail(at + '.' + key);
          if (['date','effective_from','saved_date'].includes(key) && value !== '' && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10) !== value)) fail(at + '.' + key);
          if (key === 'unit' && !['bag','quintal','kg'].includes(value)) fail(at + '.' + key);
        }
        if ((table === 'inward' || table === 'outward') &&
          (!Number.isSafeInteger(row.no_of_bags) || row.no_of_bags <= 0 ||
            (row.weight !== undefined && (typeof row.weight !== 'number' || !Number.isFinite(row.weight) || row.weight < 0)) ||
            (row.date !== undefined && (typeof row.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.date) ||
              !Number.isFinite(Date.parse(row.date)) || new Date(row.date).toISOString().slice(0,10) !== row.date)))) {
          fail(at + '.movement');
        }
        const required = {parties:'name', commodities:'commodity_name', godowns:'godown_name', warehousing_companies:'company_name', kantas:'kanta_name', labours:'labour_name', banks:'bank_name', settings:'key', counters:'name', invoices:'number', rent_records:'invoice_number', warehouse_receipts:'receipt_no', warehouse_receipt_releases:'receipt_no'}[table];
        if (required && (typeof row[required] !== 'string' || !row[required].trim())) fail(at + '.' + required);
        if (table === 'invoices') {
          if (!Array.isArray(row.items) || row.items.length > 1000 || !row.items.length) fail(at + '.items');
          for (const item of row.items) {
            if (!item || typeof item !== 'object' || Array.isArray(item)) fail(at + '.items');
            for (const [key, value] of Object.entries(item)) {
              if (!['description','quantity','rate_paise','amount_paise'].includes(key)) fail(at + '.items');
              if (key === 'description' ? typeof value !== 'string' : typeof value !== 'number' || value < 0) fail(at + '.items');
            }
            if (!Number.isSafeInteger(item.amount_paise)) fail(at + '.items.amount_paise');
          }
        }
        if (table === 'rent_records' && (!Number.isSafeInteger(row.company_id) || !Number.isSafeInteger(row.amount_paise) || row.amount_paise < 0 || typeof row.saved_date !== 'string')) fail(at);
        if (table === 'warehouse_receipts' &&
          (!Array.isArray(row.inward_ids) || !row.inward_ids.length || row.inward_ids.length > 1000 ||
          row.inward_ids.some(id => !Number.isSafeInteger(id) || id <= 0) || new Set(row.inward_ids).size !== row.inward_ids.length ||
          !Number.isSafeInteger(row.bags) || row.bags <= 0 || !Number.isFinite(row.weight) || row.weight <= 0 ||
          !Number.isSafeInteger(row.amount_paise) || row.amount_paise < 0 ||
          !Number.isSafeInteger(row.disbursement_paise) || row.disbursement_paise < 0)) fail(at);
        if (table === 'warehouse_receipt_releases' &&
          (!Number.isSafeInteger(row.bags) || row.bags <= 0 || !Number.isFinite(row.weight) || row.weight <= 0 ||
          !Number.isSafeInteger(row.amount_paise) || row.amount_paise < 0 || !['full','partial'].includes(row.mode))) fail(at);
      }
    }
    return data;
  }
  function parse(text) {
    if (typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_BYTES) fail('file size');
    let data;
    try { data = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new Error('Invalid JSON backup.'); }
    return validate(data);
  }
  return { validate, parse, MAX_BYTES, MAX_ROWS };
})();
if (typeof module !== 'undefined') module.exports = SnapshotSchema;
