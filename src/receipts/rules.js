const WarehouseReceiptRules = (() => {
  const roundWeight = value => Math.round(value * 1000) / 1000;
  const location = row => [row.commodity_id, row.company_id, row.godown_id].join('/');
  function balance(receipt, releases) {
    const matching = releases.filter(row => row.receipt_no === receipt.receipt_no);
    return {
      bags: receipt.bags - matching.reduce((sum, row) => sum + row.bags, 0),
      weight: roundWeight(receipt.weight - matching.reduce((sum, row) => sum + row.weight, 0)),
      disbursement_paise: receipt.disbursement_paise - matching.reduce((sum, row) => sum + row.amount_paise, 0)
    };
  }
  function selectable(inwards, outwards, receipts, releases) {
    const stock = new Map();
    for (const [rows, sign] of [[inwards, 1], [outwards, -1]]) for (const row of rows) {
      const key = location(row);
      const value = stock.get(key) || { bags: 0, weight: 0 };
      value.bags += sign * Number(row.no_of_bags || 0);
      value.weight += sign * Number(row.weight || 0);
      stock.set(key, value);
    }
    const reservedIds = new Set();
    const reserved = new Map();
    for (const receipt of receipts) {
      const left = balance(receipt, releases);
      if (left.bags <= 0) continue;
      for (const id of receipt.inward_ids) reservedIds.add(id);
      const value = reserved.get(location(receipt)) || { bags: 0, weight: 0 };
      value.bags += left.bags;
      value.weight += left.weight;
      reserved.set(location(receipt), value);
    }
    return inwards.filter(row => !reservedIds.has(row.inward_id) && Number.isSafeInteger(row.no_of_bags) &&
      row.no_of_bags > 0 && Number(row.weight) > 0 &&
      (stock.get(location(row))?.bags || 0) - (reserved.get(location(row))?.bags || 0) >= row.no_of_bags &&
      (stock.get(location(row))?.weight || 0) - (reserved.get(location(row))?.weight || 0) + 0.0001 >= row.weight);
  }
  function totals(inwards) {
    return { bags: inwards.reduce((sum, row) => sum + row.no_of_bags, 0),
      weight: roundWeight(inwards.reduce((sum, row) => sum + Number(row.weight), 0)) };
  }
  function release(receipt, releases, mode, bags, weight) {
    const remaining = balance(receipt, releases);
    if (remaining.bags <= 0 || remaining.weight <= 0) throw new Error('This receipt is already fully released.');
    if (mode === 'full') return { bags: remaining.bags, weight: remaining.weight, amount_paise: remaining.disbursement_paise };
    const roundedWeight = roundWeight(weight);
    if (mode !== 'partial' || !Number.isSafeInteger(bags) || bags <= 0 || bags >= remaining.bags ||
      !Number.isFinite(weight) || roundedWeight <= 0 || roundedWeight >= remaining.weight)
      throw new Error('Partial release must be less than the remaining bags and weight.');
    return { bags, weight: roundedWeight,
      amount_paise: Math.min(remaining.disbursement_paise,
        Math.round(receipt.disbursement_paise * roundedWeight / receipt.weight)) };
  }
  return { balance, selectable, totals, release, location };
})();
if (typeof module !== 'undefined') module.exports = WarehouseReceiptRules;
