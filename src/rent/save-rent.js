const RentSave = (() => {
  function open(calculation) {
    App.showModal('<div class="modal-header"><h3>Save calculated rent</h3></div>' +
      '<p id="rent-save-summary"></p><form id="rent-save-form">' +
      '<div class="form-group"><label for="rent-invoice-number">Invoice number</label>' +
      '<input id="rent-invoice-number" required maxlength="100" autocomplete="off"></div>' +
      '<p id="rent-save-error" role="alert"></p><div class="btn-group">' +
      '<button type="submit" class="btn btn-primary" id="rent-save-submit">Save rent</button>' +
      '<button type="button" class="btn btn-secondary" id="rent-save-cancel">Cancel</button></div></form>');
    document.getElementById('rent-save-summary').textContent =
      calculation.company_name + ' · ₹' + App.formatNumber(calculation.amount_paise / 100);
    document.getElementById('rent-save-cancel').onclick = App.hideModal;
    document.getElementById('rent-invoice-number').focus();
    document.getElementById('rent-save-form').onsubmit = async event => {
      event.preventDefault();
      const button = document.getElementById('rent-save-submit');
      if (button.disabled) return;
      const number = document.getElementById('rent-invoice-number').value.trim();
      const error = document.getElementById('rent-save-error');
      if (!number) { error.textContent = 'Enter an invoice number.'; return; }
      button.disabled = true;
      const now = new Date();
      const savedDate = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'),
        String(now.getDate()).padStart(2, '0')].join('-');
      try {
        await DB.add('rent_records', { ...calculation, invoice_number: number,
          saved_date: savedDate, saved_at: now.toISOString() });
        App.hideModal();
        App.showToast('Rent saved. Open Reports → Rent Report to view it.');
      } catch (failure) {
        error.textContent = failure.name === 'ConstraintError'
          ? 'This invoice number is already saved for this warehousing company.'
          : 'Rent could not be saved. ' + failure.message;
        button.disabled = false;
      }
    };
  }
  return { open };
})();
