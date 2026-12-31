/* ============================================================
   GodownMS — IndexedDB Database Layer
   All master data & transactions stored locally in the browser.
   ============================================================ */
const DB = (function () {
  const DB_NAME = 'GodownMS';
  const DB_VERSION = 6;
  let db = null;

  /* ---------- change notification (used to trigger auto-backup) ----------
     Any successful write anywhere in the app funnels through add/put/del/
     clearStore/importAll/importAllReplace below, so hooking those is enough
     to know "something changed" without touching every page file. */
  let changeListener = null;
  function setChangeListener(fn) { changeListener = fn; }
  function notifyChange(storeName) {
    if (typeof changeListener === 'function') {
      try { changeListener(storeName); } catch (e) { /* never let a listener break a DB op */ }
    }
  }

  /* ---------- open / upgrade ---------- */
  function open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = (e) => {
        const d = e.target.result;

        if (!d.objectStoreNames.contains('parties')) {
          const s = d.createObjectStore('parties', { keyPath: 'party_id', autoIncrement: true });
          s.createIndex('name', 'name', { unique: false });
        }
        if (!d.objectStoreNames.contains('commodities')) {
          const s = d.createObjectStore('commodities', { keyPath: 'commodity_id', autoIncrement: true });
          s.createIndex('commodity_name', 'commodity_name', { unique: false });
        }
        if (!d.objectStoreNames.contains('godowns')) {
          const s = d.createObjectStore('godowns', { keyPath: 'godown_id', autoIncrement: true });
          s.createIndex('godown_name', 'godown_name', { unique: false });
        }
        if (!d.objectStoreNames.contains('warehousing_companies')) {
          const s = d.createObjectStore('warehousing_companies', { keyPath: 'company_id', autoIncrement: true });
          s.createIndex('godown_id', 'godown_id', { unique: false });
        }
        if (!d.objectStoreNames.contains('kantas')) {
          d.createObjectStore('kantas', { keyPath: 'kanta_id', autoIncrement: true });
        }
        if (!d.objectStoreNames.contains('labours')) {
          d.createObjectStore('labours', { keyPath: 'labour_id', autoIncrement: true });
        }
        if (!d.objectStoreNames.contains('settings')) {
          d.createObjectStore('settings', { keyPath: 'key' });
        }
        if (!d.objectStoreNames.contains('rates')) {
          const s = d.createObjectStore('rates', { keyPath: 'rate_id', autoIncrement: true });
          s.createIndex('commodity_id', 'commodity_id', { unique: false });
        }
        if (!d.objectStoreNames.contains('inward')) {
          const s = d.createObjectStore('inward', { keyPath: 'inward_id', autoIncrement: true });
          s.createIndex('party_id', 'party_id', { unique: false });
          s.createIndex('commodity_id', 'commodity_id', { unique: false });
          s.createIndex('godown_id', 'godown_id', { unique: false });
          s.createIndex('date', 'date', { unique: false });
        }
        if (!d.objectStoreNames.contains('outward')) {
          const s = d.createObjectStore('outward', { keyPath: 'outward_id', autoIncrement: true });
          s.createIndex('party_id', 'party_id', { unique: false });
          s.createIndex('inward_id', 'inward_id', { unique: false });
          s.createIndex('godown_id', 'godown_id', { unique: false });
          s.createIndex('date', 'date', { unique: false });
        }
        // Keep the retired invoice store for lossless recovery of earlier backups.
        if (!d.objectStoreNames.contains('invoices')) {
          d.createObjectStore('invoices', { keyPath: 'number' });
        }
        if (!d.objectStoreNames.contains('rent_records')) {
          d.createObjectStore('rent_records', { keyPath: ['company_id', 'invoice_number'] });
        }
        if (!d.objectStoreNames.contains('banks')) {
          d.createObjectStore('banks', { keyPath: 'bank_id', autoIncrement: true });
        }
        if (!d.objectStoreNames.contains('warehouse_receipts')) {
          d.createObjectStore('warehouse_receipts', { keyPath: 'receipt_no' });
        }
        if (!d.objectStoreNames.contains('warehouse_receipt_releases')) {
          d.createObjectStore('warehouse_receipt_releases', { keyPath: 'release_id', autoIncrement: true });
        }
        if (!d.objectStoreNames.contains('counters')) {
          d.createObjectStore('counters', { keyPath: 'name' });
        }
      };

      req.onsuccess = (e) => { db = e.target.result; resolve(db); };
      req.onerror   = (e) => reject(e.target.error);
    });
  }

  /* ---------- generic CRUD ---------- */
  function add(store, data) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const r  = tx.objectStore(store).add(data);
      tx.oncomplete = () => { notifyChange(store); resolve(r.result); };
      tx.onabort = () => reject(tx.error);
      r.onerror   = () => reject(r.error);
    });
  }

  function put(store, data) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const r  = tx.objectStore(store).put(data);
      tx.oncomplete = () => { notifyChange(store); resolve(r.result); };
      tx.onabort = () => reject(tx.error);
      r.onerror   = () => reject(r.error);
    });
  }

  function get(store, id) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const r  = tx.objectStore(store).get(id);
      r.onsuccess = () => resolve(r.result);
      r.onerror   = () => reject(r.error);
    });
  }

  function getAll(store) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const r  = tx.objectStore(store).getAll();
      r.onsuccess = () => resolve(r.result);
      r.onerror   = () => reject(r.error);
    });
  }

  function del(store, id) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const r  = tx.objectStore(store).delete(id);
      tx.oncomplete = () => { notifyChange(store); resolve(); };
      tx.onabort = () => reject(tx.error);
      r.onerror   = () => reject(r.error);
    });
  }

  function clearStore(store) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const r  = tx.objectStore(store).clear();
      tx.oncomplete = () => { notifyChange(store); resolve(); };
      tx.onabort = () => reject(tx.error);
      r.onerror   = () => reject(r.error);
    });
  }

  async function createWarehouseReceipt(input) {
    const ids = input.inward_ids;
    if (!input.receipt_no || input.receipt_no.length > 100 || !Array.isArray(ids) || !ids.length ||
        ids.length > 1000 || new Set(ids).size !== ids.length ||
        ids.some(id => !Number.isSafeInteger(id) || id <= 0) ||
        !Number.isSafeInteger(input.amount_paise) || input.amount_paise < 0 ||
        !Number.isSafeInteger(input.disbursement_paise) || input.disbursement_paise < 0) {
      throw new Error('Complete the receipt number, selected inward entries, and amounts.');
    }
    const names = ['banks', 'inward', 'outward', 'warehouse_receipts', 'warehouse_receipt_releases'];
    const tx = db.transaction(names, 'readwrite');
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = () => { notifyChange('warehouse_receipts'); resolve(); };
      tx.onabort = () => reject(tx.error || new Error('Receipt save cancelled.'));
    });
    try {
      const [bank, inwards, outwards, receipts, releases] = await Promise.all([
        readRequest(tx.objectStore('banks').get(input.bank_id)),
        ...names.slice(1).map(name => readRequest(tx.objectStore(name).getAll()))
      ]);
      if (!bank) throw new Error('Select a saved bank.');
      if (receipts.some(row => row.receipt_no.toLowerCase() === input.receipt_no.toLowerCase()))
        throw new Error('This warehouse receipt number already exists.');
      const selectable = WarehouseReceiptRules.selectable(inwards, outwards, receipts, releases);
      const selected = ids.map(id => selectable.find(row => row.inward_id === id));
      if (selected.some(row => !row)) throw new Error('Selected inward entries are no longer available. Refresh and select again.');
      if (selected.some(row => row.commodity_id !== input.commodity_id || row.company_id !== input.company_id ||
          row.godown_id !== input.godown_id)) throw new Error('Selected entries must share the chosen commodity, company, and godown.');
      const totals = WarehouseReceiptRules.totals(selected);
      const key = WarehouseReceiptRules.location(input);
      const atLocation = rows => rows.filter(row => WarehouseReceiptRules.location(row) === key);
      const reserved = atLocation(receipts).map(row => WarehouseReceiptRules.balance(row, releases));
      const availableBags = atLocation(inwards).reduce((n, row) => n + Number(row.no_of_bags || 0), 0) -
        atLocation(outwards).reduce((n, row) => n + Number(row.no_of_bags || 0), 0) -
        reserved.reduce((n, row) => n + row.bags, 0);
      const availableWeight = atLocation(inwards).reduce((n, row) => n + Number(row.weight || 0), 0) -
        atLocation(outwards).reduce((n, row) => n + Number(row.weight || 0), 0) -
        reserved.reduce((n, row) => n + row.weight, 0);
      if (totals.bags > availableBags || totals.weight > availableWeight + 0.0001)
        throw new Error('Selected bags or weight exceed unpledged stock at this godown.');
      tx.objectStore('warehouse_receipts').add({
        receipt_no: input.receipt_no, commodity_id: input.commodity_id, company_id: input.company_id,
        godown_id: input.godown_id, bank_id: input.bank_id, inward_ids: ids,
        bags: totals.bags, weight: totals.weight, amount_paise: input.amount_paise,
        disbursement_paise: input.disbursement_paise, created_at: new Date().toISOString()
      });
      await done;
    } catch (error) {
      try { tx.abort(); } catch { /* transaction already finished */ }
      await done.catch(() => {});
      throw error;
    }
  }

  async function releaseWarehouseReceipt(input) {
    const tx = db.transaction(['warehouse_receipts', 'warehouse_receipt_releases'], 'readwrite');
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = () => { notifyChange('warehouse_receipt_releases'); resolve(); };
      tx.onabort = () => reject(tx.error || new Error('Release cancelled.'));
    });
    try {
      const receipt = await readRequest(tx.objectStore('warehouse_receipts').get(input.receipt_no));
      if (!receipt) throw new Error('Warehouse receipt number not found.');
      const releases = await readRequest(tx.objectStore('warehouse_receipt_releases').getAll());
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !Number.isFinite(Date.parse(input.date)))
        throw new Error('Enter a valid release date.');
      const values = WarehouseReceiptRules.release(receipt, releases, input.mode, input.bags, input.weight);
      tx.objectStore('warehouse_receipt_releases').add({ receipt_no: receipt.receipt_no, date: input.date,
        mode: input.mode, ...values, created_at: new Date().toISOString() });
      await done;
      return values;
    } catch (error) {
      try { tx.abort(); } catch { /* transaction already finished */ }
      await done.catch(() => {});
      throw error;
    }
  }

  async function saveOutwardChecked(entry, originalId = null) {
    const names = ['inward', 'outward', 'warehouse_receipts', 'warehouse_receipt_releases'];
    const tx = db.transaction(names, 'readwrite');
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = () => { notifyChange('outward'); resolve(); };
      tx.onabort = () => reject(tx.error || new Error('Outward save cancelled.'));
    });
    try {
      const [inwards, outwards, receipts, releases] = await Promise.all(
        names.map(name => readRequest(tx.objectStore(name).getAll())));
      const prior = originalId == null ? null : outwards.find(row => row.outward_id === originalId);
      if (originalId != null && !prior) throw new Error('This outward entry no longer exists.');
      const remainingOutwards = outwards.filter(row => row.outward_id !== originalId);
      const samePlace = row => WarehouseReceiptRules.location(row) === WarehouseReceiptRules.location(entry);
      const availableBags = inwards.filter(row => samePlace(row) && row.party_id === entry.party_id)
        .reduce((n, row) => n + Number(row.no_of_bags || 0), 0) -
        remainingOutwards.filter(row => samePlace(row) && row.party_id === entry.party_id)
          .reduce((n, row) => n + Number(row.no_of_bags || 0), 0);
      if (entry.no_of_bags > availableBags) throw new Error('Insufficient party stock at this godown.');
      const groupBags = inwards.filter(samePlace).reduce((n, row) => n + Number(row.no_of_bags || 0), 0) -
        remainingOutwards.filter(samePlace).reduce((n, row) => n + Number(row.no_of_bags || 0), 0) -
        receipts.filter(samePlace).reduce((n, row) => n + WarehouseReceiptRules.balance(row, releases).bags, 0);
      const groupWeight = inwards.filter(samePlace).reduce((n, row) => n + Number(row.weight || 0), 0) -
        remainingOutwards.filter(samePlace).reduce((n, row) => n + Number(row.weight || 0), 0) -
        receipts.filter(samePlace).reduce((n, row) => n + WarehouseReceiptRules.balance(row, releases).weight, 0);
      if (entry.no_of_bags > groupBags || Number(entry.weight || 0) > groupWeight + 0.0001)
        throw new Error('This stock is covered by an active warehouse receipt. Release the receipt first.');
      if (originalId == null) tx.objectStore('outward').add(entry);
      else tx.objectStore('outward').put(entry);
      await done;
    } catch (error) {
      try { tx.abort(); } catch { /* transaction already finished */ }
      await done.catch(() => {});
      throw error;
    }
  }

  async function isInwardOnReceipt(inwardId) {
    return (await getAll('warehouse_receipts')).some(row => row.inward_ids.includes(inwardId));
  }

  /* ---------- warehousing companies now own godowns (not the reverse) ---------- */
  async function getGodownsForCompany(companyId) {
    const all = await getAll('godowns');
    return all.filter(g => g.company_id === companyId);
  }

  /* ---------- companies/godowns actually used by a given party (for filters) ---------- */
  async function getCompaniesForParty(partyId) {
    const inwards = await getAll('inward');
    const ids = [...new Set(
      inwards.filter(i => i.party_id === partyId && i.company_id != null).map(i => i.company_id)
    )];
    const list = [];
    for (const id of ids) {
      const c = await get('warehousing_companies', id);
      if (c) list.push(c);
    }
    return list;
  }

  async function getGodownsForPartyCompany(partyId, companyId) {
    const inwards = await getAll('inward');
    const ids = [...new Set(
      inwards
        .filter(i => i.party_id === partyId && i.company_id === companyId && i.godown_id != null)
        .map(i => i.godown_id)
    )];
    const list = [];
    for (const id of ids) {
      const g = await get('godowns', id);
      if (g) list.push(g);
    }
    return list;
  }

  /* ---------- one-time migration: godowns used to "own" companies; now
     companies own godowns. Assigns each existing godown to whichever
     company used to list it (first match wins if there were several —
     safe to re-run, only touches godowns that don't have a company yet). */
  async function migrateCompanyGodownRelationship() {
    const companies = await getAll('warehousing_companies');
    const godowns   = await getAll('godowns');
    const godownsById = {};
    godowns.forEach(g => { godownsById[g.godown_id] = g; });

    for (const c of companies) {
      if (c.godown_id != null) {
        const g = godownsById[c.godown_id];
        if (g && g.company_id == null) {
          g.company_id = c.company_id;
          await put('godowns', g);
        }
      }
    }
  }

  /* ---------- plain sequential auto-numbering (Gate Pass No. / Outward No.) ----------
     Computed live from the actual data (max existing number + 1) rather than a
     separately-tracked counter, so it can never drift out of sync with reality —
     e.g. after restoring a backup, deleting an entry, or editing a number by hand. */
  async function peekNextSequentialNumber(storeName, fieldName) {
    const all = await getAll(storeName);
    let maxNum = 0;
    all.forEach(r => {
      const n = parseInt(r[fieldName], 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    });
    return maxNum + 1;
  }

  async function peekNextPlainNumber(counterName) {
    const counter = await get('counters', counterName);
    return (counter ? counter.value : 0) + 1;
  }

  async function getNextPlainNumber(counterName) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('counters', 'readwrite');
      const store = tx.objectStore('counters');
      const r = store.get(counterName);
      r.onsuccess = () => {
        const counter = r.result || { name: counterName, value: 0 };
        counter.value++;
        store.put(counter);
        tx.oncomplete = () => resolve(counter.value);
        tx.onerror    = () => reject(tx.error);
      };
      r.onerror = () => reject(r.error);
    });
  }

  /* ---------- party search (partial, case-insensitive) ---------- */
  async function searchParties(query) {
    const all = await getAll('parties');
    if (!query) return all;
    const q = query.toLowerCase();
    return all.filter(p => p.name.toLowerCase().includes(q));
  }

  /* ---------- auto-increment counters ---------- */
  async function getNextNumber(prefix) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('counters', 'readwrite');
      const store = tx.objectStore('counters');
      const r = store.get(prefix);
      r.onsuccess = () => {
        const counter = r.result || { name: prefix, value: 0 };
        counter.value++;
        store.put(counter);
        const num = String(counter.value).padStart(4, '0');
        tx.oncomplete = () => resolve(`${prefix}-${num}`);
        tx.onerror    = () => reject(tx.error);
      };
      r.onerror = () => reject(r.error);
    });
  }

  /* ---------- peek at next number without incrementing ---------- */
  async function peekNextNumber(prefix) {
    const counter = await get('counters', prefix);
    const val = (counter ? counter.value : 0) + 1;
    return `${prefix}-${String(val).padStart(4, '0')}`;
  }

  /* ---------- distinct commodities a party has stored ---------- */
  async function getDistinctCommoditiesForParty(partyId) {
    const inwards = await getAll('inward');
    const ids = [...new Set(
      inwards.filter(i => i.party_id === partyId).map(i => i.commodity_id)
    )];
    const list = [];
    for (const id of ids) {
      const c = await get('commodities', id);
      if (c) list.push(c);
    }
    return list;
  }

  /* ---------- distinct warehousing companies holding a party's stock of a commodity ---------- */
  async function getCompaniesForPartyCommodity(partyId, commodityId) {
    const inwards = await getAll('inward');
    const ids = [...new Set(
      inwards
        .filter(i => i.party_id === partyId && i.commodity_id === commodityId && i.company_id != null)
        .map(i => i.company_id)
    )];
    const list = [];
    for (const id of ids) {
      const c = await get('warehousing_companies', id);
      if (c) list.push(c);
    }
    return list;
  }

  /* ---------- filtered queries ---------- */
  async function getInwardsForParty(partyId, commodityId) {
    const all = await getAll('inward');
    return all.filter(i =>
      i.party_id === partyId &&
      (commodityId == null || i.commodity_id === commodityId)
    ).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  }

  async function getOutwardsForParty(partyId, commodityId) {
    const all = await getAll('outward');
    return all.filter(o =>
      o.party_id === partyId &&
      (commodityId == null || o.commodity_id === commodityId)
    ).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  }

  /* ---------- total remaining stock for a party+commodity (no lot tracking) ---------- */
  async function getRemainingForPartyCommodity(partyId, commodityId) {
    const inwards  = await getInwardsForParty(partyId, commodityId);
    const outwards = await getOutwardsForParty(partyId, commodityId);
    const inBags     = inwards.reduce((s, i) => s + (i.no_of_bags || 0), 0);
    const outBags    = outwards.reduce((s, o) => s + (o.no_of_bags || 0), 0);
    const inWeight    = inwards.reduce((s, i) => s + (i.weight || 0), 0);
    const outWeight   = outwards.reduce((s, o) => s + (o.weight || 0), 0);
    return {
      bags:   inBags - outBags,
      weight: inWeight - outWeight,
    };
  }

  /* ---------- rent calculation helpers ---------- */
  async function getRateForCommodity(commodityId) {
    const all = await getAll('rates');
    const rates = all.filter(r => r.commodity_id === commodityId)
      .sort((a, b) => (b.effective_from || '').localeCompare(a.effective_from || ''));
    return rates.length > 0 ? rates[0] : null;
  }

  async function getTransactionsInRange(partyId, commodityId, startDate, endDate) {
    const inwards  = await getInwardsForParty(partyId, commodityId);
    const outwards = await getOutwardsForParty(partyId, commodityId);

    return {
      inwards:       inwards.filter(i  => i.date >= startDate && i.date <= endDate),
      outwards:      outwards.filter(o => o.date >= startDate && o.date <= endDate),
      priorInwards:  inwards.filter(i  => i.date < startDate),
      priorOutwards: outwards.filter(o => o.date < startDate),
    };
  }

  /* ---------- stock summary helpers ----------
     No lot-level tracking: stock remaining is computed per (party, commodity).
     Each row also carries a breakdown of which godown/company combinations
     received inward stock, purely as location information. */
  async function getStockSummary() {
    const inwards  = await getAll('inward');
    const outwards = await getAll('outward');
    const parties      = await getAll('parties');
    const commodities  = await getAll('commodities');
    const godowns      = await getAll('godowns');
    const companies    = await getAll('warehousing_companies');

    const partyMap     = Object.fromEntries(parties.map(p => [p.party_id, p]));
    const commodityMap = Object.fromEntries(commodities.map(c => [c.commodity_id, c]));
    const godownMap    = Object.fromEntries(godowns.map(g => [g.godown_id, g]));
    const companyMap   = Object.fromEntries(companies.map(c => [c.company_id, c]));

    const groups = {};
    const groupKey = (partyId, commodityId) => `${partyId}|${commodityId}`;

    inwards.forEach(i => {
      const k = groupKey(i.party_id, i.commodity_id);
      if (!groups[k]) {
        groups[k] = {
          party_id: i.party_id, commodity_id: i.commodity_id,
          inward_bags: 0, inward_kanta_weight: 0, outward_bags: 0, outward_kanta_weight: 0,
          locations: {},
        };
      }
      groups[k].inward_bags         += i.no_of_bags || 0;
      groups[k].inward_kanta_weight += i.kanta_weight || 0;

      const lk = `${i.godown_id}|${i.company_id}`;
      if (!groups[k].locations[lk]) {
        groups[k].locations[lk] = { godown_id: i.godown_id, company_id: i.company_id, bags: 0, kanta_weight: 0 };
      }
      groups[k].locations[lk].bags         += i.no_of_bags || 0;
      groups[k].locations[lk].kanta_weight += i.kanta_weight || 0;
    });

    outwards.forEach(o => {
      const k = groupKey(o.party_id, o.commodity_id);
      if (!groups[k]) {
        groups[k] = {
          party_id: o.party_id, commodity_id: o.commodity_id,
          inward_bags: 0, inward_kanta_weight: 0, outward_bags: 0, outward_kanta_weight: 0,
          locations: {},
        };
      }
      groups[k].outward_bags         += o.no_of_bags || 0;
      groups[k].outward_kanta_weight += o.kanta_weight || 0;
    });

    const summary = [];
    Object.values(groups).forEach(g => {
      const remaining_bags         = g.inward_bags - g.outward_bags;
      const remaining_kanta_weight = g.inward_kanta_weight - g.outward_kanta_weight;
      if (remaining_bags <= 0) return;

      const locations = Object.values(g.locations).map(l => ({
        ...l,
        godown_name: godownMap[l.godown_id]
          ? `${godownMap[l.godown_id].godown_name}${godownMap[l.godown_id].chamber_no ? ' – Ch.' + godownMap[l.godown_id].chamber_no : ''}`
          : '—',
        company_name: companyMap[l.company_id]?.company_name || '—',
      }));

      summary.push({
        party_id:        g.party_id,
        commodity_id:    g.commodity_id,
        party_name:      partyMap[g.party_id]?.name || '—',
        commodity_name:  commodityMap[g.commodity_id]
          ? `${commodityMap[g.commodity_id].commodity_name}${commodityMap[g.commodity_id].variety ? ' / ' + commodityMap[g.commodity_id].variety : ''}`
          : '—',
        inward_bags:          g.inward_bags,
        inward_kanta_weight:  g.inward_kanta_weight,
        outward_bags:         g.outward_bags,
        outward_kanta_weight: g.outward_kanta_weight,
        remaining_bags,
        remaining_kanta_weight,
        locations,
      });
    });
    return summary;
  }

  /* ---------- business settings (used on printed documents) ---------- */
  async function getBusinessSettings() {
    const s = await get('settings', 'business_info');
    return s || {
      key: 'business_info',
      company_name: 'Warehouse',
      address: '',
      phone: '',
      fax: '',
      tin: '',
      gstin: '',
    };
  }

  async function saveBusinessSettings(info) {
    info.key = 'business_info';
    await put('settings', info);
  }

  /* ---------- app lock (PIN / password gate shown on startup) ---------- */
  async function getAppLockSettings() {
    const s = await get('settings', 'app_lock');
    return s || { key: 'app_lock', enabled: false, hash: '', salt: '', hint: '', idle_minutes: 10 };
  }

  async function saveAppLockSettings(info) {
    info.key = 'app_lock';
    await put('settings', info);
  }

  /* ---------- automatic backup-to-folder settings ---------- */
  async function getBackupSettings() {
    const s = await get('settings', 'backup_folder');
    return s || { key: 'backup_folder', enabled: false, folder: '' };
  }

  async function saveBackupSettings(info) {
    info.key = 'backup_folder';
    await put('settings', info);
  }

  /* ---------- export / import ---------- */
  const stores = ['parties', 'commodities', 'godowns', 'warehousing_companies', 'kantas',
    'labours', 'banks', 'settings', 'rates', 'inward', 'outward', 'counters', 'invoices', 'rent_records',
    'warehouse_receipts', 'warehouse_receipt_releases'];

  function readRequest(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function exportAll() {
    const tx = db.transaction(stores, 'readonly');
    return Promise.all(stores.map(async name =>
      [name, await readRequest(tx.objectStore(name).getAll())]
    )).then(entries => ({ ...Object.fromEntries(entries), _exportDate: new Date().toISOString() }));
  }

  async function importTransaction(data, operation) {
    SnapshotSchema.validate(data);
    if (!data || (!Array.isArray(data.parties) && !Array.isArray(data.inward))) {
      throw new Error('This file is not a GodownMS backup.');
    }
    for (const name of stores) {
      if (data[name] !== undefined && !Array.isArray(data[name])) throw new Error('Invalid backup table: ' + name);
    }
    for (const row of data.invoices || []) {
      if (typeof row.number !== 'string' || !row.number || !Array.isArray(row.items) ||
          !row.items.length || row.items.some(item => !item || !Number.isSafeInteger(item.amount_paise))) {
        throw new Error('Invalid invoice in backup.');
      }
    }
    for (const row of data.rent_records || []) {
      if (!row || !Number.isSafeInteger(row.company_id) || row.company_id <= 0 ||
          typeof row.invoice_number !== 'string' || !row.invoice_number.trim() ||
          !Number.isSafeInteger(row.amount_paise) || row.amount_paise < 0 ||
          !/^\d{4}-\d{2}-\d{2}$/.test(row.saved_date) ||
          !Number.isFinite(Date.parse(row.saved_date))) {
        throw new Error('Invalid saved rent in backup.');
      }
    }
    const tx = db.transaction(stores, 'readwrite');
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || new Error('Restore cancelled'));
    });
    try {
      await operation(tx);
      await done;
    } catch (error) {
      try { tx.abort(); } catch { /* already aborted */ }
      await done.catch(() => {});
      throw error;
    }
    notifyChange('import');
  }

  function importAll(data) {
    return importTransaction(data, tx => mergeBackup(data, tx));
  }

  async function mergeBackup(data, tx) {
    // Preserve this installation's settings and never reuse issued numbers.
    for (const name of ['settings', 'counters']) {
      const store = tx.objectStore(name);
      for (const item of data[name] || []) {
        if (name === 'settings' && item.key !== 'business_info') continue;
        const local = await readRequest(store.get(item[store.keyPath]));
        if (!local || (name === 'counters' && item.value > local.value)) store.put(item);
      }
    }

    // Everything else uses an auto-incrementing numeric ID that has no
    // significance beyond "unique within this one browser's database" — the
    // same number can (and will) mean a completely different real record on
    // a different device. Importing must never assume IDs from the file
    // line up with IDs already here.
    //
    // For "master" / reference tables (parties, commodities, godowns, etc.)
    // we also recognise records that are the SAME real-world thing by their
    // meaningful content (e.g. godown name + chamber + company), not just
    // by ID. If a match is found, the incoming record is skipped entirely
    // and anything that referenced it is pointed at the existing local
    // record instead — this is what stops the same godown/party/commodity
    // from getting duplicated every time a backup is merged in.
    //
    // Only when no such match exists is a record treated as genuinely new:
    // kept at its original ID if that ID is free locally, or given a fresh
    // unused ID (remapped through to every field elsewhere in the import
    // that referenced the old ID) if it collides with an unrelated existing
    // record.
    // Processed in dependency order so a referenced table's remap table
    // exists by the time something that points to it is processed.
    function normStr(s) {
      return (s == null ? '' : String(s)).trim().toLowerCase();
    }

    // How to recognise "this is the same real-world record" per store.
    // Computed AFTER foreign keys on the incoming item have already been
    // remapped, so e.g. a godown is matched within the correct (already
    // resolved) company, not by a stale company_id from the source file.
    const naturalKeyFns = {
      warehousing_companies: item => normStr(item.company_name),
      parties:                item => normStr(item.name) + '::' + normStr(item.village),
      commodities:            item => normStr(item.commodity_name) + '::' + normStr(item.variety),
      kantas:                 item => normStr(item.kanta_name),
      labours:                item => normStr(item.labour_name),
      banks:                  item => normStr(item.bank_name),
      godowns:                item => normStr(item.godown_name) + '::' + normStr(item.chamber_no) + '::' + (item.company_id != null ? item.company_id : ''),
      rates:                  item => (item.commodity_id != null ? item.commodity_id : '') + '::' + normStr(item.effective_from) + '::' + normStr(item.rate_per_quintal_per_month),
    };

    const schema = {
      warehousing_companies: { key: 'company_id' },
      parties:                { key: 'party_id' },
      commodities:            { key: 'commodity_id' },
      kantas:                 { key: 'kanta_id' },
      labours:                { key: 'labour_id' },
      banks:                  { key: 'bank_id' },
      godowns:                { key: 'godown_id', fks: { company_id: 'warehousing_companies' } },
      rates:                  { key: 'rate_id', fks: { commodity_id: 'commodities' } },
      inward:                 { key: 'inward_id', fks: { party_id: 'parties', commodity_id: 'commodities', godown_id: 'godowns', company_id: 'warehousing_companies', kanta_id: 'kantas' } },
      outward:                { key: 'outward_id', fks: { inward_id: 'inward', party_id: 'parties', commodity_id: 'commodities', godown_id: 'godowns', company_id: 'warehousing_companies', kanta_id: 'kantas' } },
      warehouse_receipt_releases: { key: 'release_id' },
    };

    const idMaps = {}; // storeName -> { oldId -> newId } for every remapped record

    for (const storeName of Object.keys(schema)) {
      if (!data[storeName]) continue;
      const { key, fks } = schema[storeName];
      const keyFn = naturalKeyFns[storeName];

      const existing = await readRequest(tx.objectStore(storeName).getAll());
      const usedIds = new Set(existing.map(r => r[key]));
      let nextFreeId = existing.reduce((m, r) => Math.max(m, r[key] || 0), 0) + 1;

      // Lookup of existing local records by their "natural" content key, so
      // an incoming record that matches one can be recognised as the same
      // real-world record rather than inserted as a duplicate.
      // Match transactions one for one, including identical movements with separate IDs.
      const movementIds = new Map();
      function signature(row) {
        return JSON.stringify(Object.keys(row).filter(field => field !== key).sort()
          .map(field => [field, row[field]]));
      }
      if (!keyFn) {
        for (const row of existing) {
          const fingerprint = signature(row);
          if (!movementIds.has(fingerprint)) movementIds.set(fingerprint, []);
          movementIds.get(fingerprint).push(row[key]);
        }
      }
      const existingByKey = Object.create(null);
      if (keyFn) {
        existing.forEach(r => {
          const k = keyFn(r);
          if (k && !(k in existingByKey)) existingByKey[k] = r[key];
        });
      }
      const importedByKey = Object.create(null); // catches duplicates within the import file itself

      idMaps[storeName] = {};
      const toInsert = [];

      for (const rawItem of data[storeName]) {
        const item = { ...rawItem };

        if (fks) {
          for (const [fkField, fkStore] of Object.entries(fks)) {
            const oldFk = item[fkField];
            if (oldFk != null && idMaps[fkStore] && idMaps[fkStore][oldFk] != null) {
              item[fkField] = idMaps[fkStore][oldFk];
            }
          }
        }

        const originalId = item[key];
        if (!keyFn) {
          const matches = movementIds.get(signature(item));
          if (matches?.length) {
            const position = matches.indexOf(originalId);
            const [localId] = matches.splice(position < 0 ? 0 : position, 1);
            if (originalId != null) idMaps[storeName][originalId] = localId;
            continue;
          }
        }

        if (keyFn) {
          const k = keyFn(item);
          if (k && existingByKey[k] != null) {
            // Same real-world record already exists locally (e.g. a godown
            // with this exact name/chamber/company) — skip inserting a
            // duplicate, and point anything that referenced this incoming
            // record at the existing local record instead.
            if (originalId != null) idMaps[storeName][originalId] = existingByKey[k];
            continue;
          }
          if (k && importedByKey[k] != null) {
            // Duplicate within the import file itself.
            if (originalId != null) idMaps[storeName][originalId] = importedByKey[k];
            continue;
          }
        }

        if (originalId != null && usedIds.has(originalId)) {
          // Collision with an unrelated record that already exists locally
          // (different content, same numeric ID by coincidence) — the
          // existing local record is left completely untouched; the
          // incoming one gets a new ID instead.
          const newId = nextFreeId++;
          idMaps[storeName][originalId] = newId;
          item[key] = newId;
          usedIds.add(newId);
        } else if (originalId != null) {
          usedIds.add(originalId);
          if (originalId >= nextFreeId) nextFreeId = originalId + 1;
        }

        if (keyFn) {
          const k = keyFn(item);
          if (k) importedByKey[k] = item[key];
        }

        toInsert.push(item);
      }

      const store = tx.objectStore(storeName);
      for (const item of toInsert) store.put(item);
    }
    const rents = tx.objectStore('rent_records');
    const receipts = tx.objectStore('warehouse_receipts');
    for (const incoming of data.warehouse_receipts || []) {
      const record = { ...incoming, inward_ids: incoming.inward_ids.map(id => idMaps.inward?.[id] ?? id) };
      for (const [field, table] of [['company_id','warehousing_companies'], ['commodity_id','commodities'],
        ['godown_id','godowns'], ['bank_id','banks']]) {
        record[field] = idMaps[table]?.[record[field]] ?? record[field];
      }
      const existing = await readRequest(receipts.get(record.receipt_no));
      if (existing && JSON.stringify(existing) !== JSON.stringify(record)) {
        throw new Error('Conflicting warehouse receipt number: ' + record.receipt_no + '. No records were merged.');
      }
      if (!existing) receipts.add(record);
    }
    for (const incoming of data.rent_records || []) {
      const record = { ...incoming };
      for (const [field, table] of [['company_id','warehousing_companies'], ['party_id','parties'],
        ['commodity_id','commodities'], ['godown_id','godowns']]) {
        record[field] = idMaps[table]?.[record[field]] ?? record[field];
      }
      const existing = await readRequest(rents.get([record.company_id, record.invoice_number]));
      if (existing && JSON.stringify(existing) !== JSON.stringify(record)) {
        throw new Error('Conflicting rent invoice number: ' + record.invoice_number + '. No records were merged.');
      }
      if (!existing) rents.add(record);
    }
    const invoices = tx.objectStore('invoices');
    for (const incoming of data.invoices || []) {
      const invoice = { ...incoming, party_id: idMaps.parties?.[incoming.party_id] ?? incoming.party_id };
      const existing = await readRequest(invoices.get(invoice.number));
      if (existing && JSON.stringify(existing) !== JSON.stringify(invoice))
        throw new Error('Conflicting invoice number: ' + invoice.number + '. No records were merged.');
      if (!existing) invoices.add(invoice);
    }
  }

  async function importAllReplace(data) {
    SnapshotSchema.validate(data);
    for (const name of stores) {
      if (!['invoices', 'rent_records', 'banks', 'warehouse_receipts', 'warehouse_receipt_releases'].includes(name) && !Array.isArray(data?.[name])) {
        throw new Error('Incomplete backup. Missing ' + name + '. Use Merge for partial files.');
      }
    }
    const snapshot = await exportAll();
    await new Promise((resolve, reject) => {
      const request = indexedDB.open('WarehouseMS-RestoreRecovery', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('snapshots');
      request.onerror = () => reject(new Error('Could not save the pre-restore recovery snapshot.'));
      request.onsuccess = () => {
        const recovery = request.result;
        const transaction = recovery.transaction('snapshots', 'readwrite');
        transaction.objectStore('snapshots').put(snapshot, 'before-restore');
        transaction.oncomplete = () => { recovery.close(); resolve(); };
        transaction.onabort = () => { recovery.close(); reject(new Error('Recovery snapshot failed. Restore cancelled.')); };
      };
    });
    // All clears and inserts share one transaction. Failure restores the
    // original records automatically; the separate recovery copy is retained.
    return importTransaction(data, tx => {
      for (const name of stores) {
        const store = tx.objectStore(name);
        if (name === 'settings') {
          for (const item of data.settings || []) if (item.key === 'business_info') store.put(item);
          continue;
        }
        store.clear();
        for (const item of data[name] || []) store.add(item);
      }
    });
  }

  /* ---------- public API ---------- */
  return {
    open, add, put, get, getAll, delete: del, clearStore,
    getGodownsForCompany, getCompaniesForParty, getGodownsForPartyCompany,
    migrateCompanyGodownRelationship,
    peekNextPlainNumber, getNextPlainNumber, peekNextSequentialNumber,
    getBusinessSettings, saveBusinessSettings,
    getAppLockSettings, saveAppLockSettings,
    getBackupSettings, saveBackupSettings,
    setChangeListener,
    searchParties, getNextNumber, peekNextNumber,
    getDistinctCommoditiesForParty,
    getCompaniesForPartyCommodity,
    getInwardsForParty, getOutwardsForParty,
    getRemainingForPartyCommodity,
    getRateForCommodity, getTransactionsInRange,
    getStockSummary, exportAll, importAll, importAllReplace,
    createWarehouseReceipt, releaseWarehouseReceipt,
    saveOutwardChecked,
    isInwardOnReceipt,
  };
})();
