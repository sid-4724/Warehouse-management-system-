(function () {
  var ratesPage = {
    async init() {
      SafeHTML.set(document.getElementById('page-master-rates'), `
        <div class="page-header">
          <span class="page-icon">💲</span>
          <h2>Rate Master</h2>
        </div>
        <div class="card no-print">
          <p style="color:var(--text-dim); margin-bottom:16px; font-size:0.88rem;">
            Set the rent rate per quintal per month for each commodity.
            The latest rate (by effective date) is used for rent calculation.
          </p>
          <div class="form-grid" style="grid-template-columns: 2fr 1fr 1fr auto;">
            <div class="form-group">
              <label>Commodity *</label>
              <select id="mr-commodity"></select>
            </div>
            <div class="form-group">
              <label>Rate (₹ / quintal / month)</label>
              <input type="number" id="mr-rate" step="0.01" min="0">
            </div>
            <div class="form-group">
              <label>Effective From</label>
              <input type="date" id="mr-from">
            </div>
            <div class="form-group" style="justify-content:flex-end;">
              <label>&nbsp;</label>
              <button class="btn btn-primary" id="mr-add">＋ Add</button>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-title">All Rates</div>
          <div id="mr-list"></div>
        </div>
      `);
      await App.populateSelect(
        document.getElementById('mr-commodity'), 'commodities', 'commodity_id',
        function (c) { return c.variety ? c.commodity_name + ' / ' + c.variety : c.commodity_name; }
      );
      document.getElementById('mr-from').value = App.today();
      document.getElementById('mr-add').addEventListener('click', async function () {
        var commodityId = parseInt(document.getElementById('mr-commodity').value);
        var rate = parseFloat(document.getElementById('mr-rate').value);
        if (!commodityId) { App.showToast('Select a commodity', 'error'); return; }
        if (!rate || rate <= 0) { App.showToast('Enter a valid rate', 'error'); return; }
        await DB.add('rates', {
          commodity_id:   commodityId,
          rate_per_quintal_per_month: rate,
          effective_from: document.getElementById('mr-from').value,
        });
        App.showToast('Rate added');
        document.getElementById('mr-rate').value = '';
        ratesPage.show();
      });
    },
    async show() {
      await App.populateSelect(
        document.getElementById('mr-commodity'), 'commodities', 'commodity_id',
        function (c) { return c.variety ? c.commodity_name + ' / ' + c.variety : c.commodity_name; }
      );
      var rates = await DB.getAll('rates');
      var commodities = await DB.getAll('commodities');
      var cMap = {};
      commodities.forEach(function (c) {
        cMap[c.commodity_id] = c.variety ? c.commodity_name + ' / ' + c.variety : c.commodity_name;
      });

      var el = document.getElementById('mr-list');
      if (rates.length === 0) {
        SafeHTML.set(el, '<div class="empty-state"><div class="empty-icon">💲</div><p>No rates set yet</p></div>');
        return;
      }
      rates.sort(function (a, b) { return (b.effective_from || '').localeCompare(a.effective_from || ''); });
      SafeHTML.set(el, rates.map(function (r) { return `
        <div class="master-list-item">
          <div class="item-info">
            <div class="item-name">${SafeHTML.text(cMap[r.commodity_id] || '—')}</div>
            <div class="item-detail">₹${SafeHTML.text(App.formatNumber(r.rate_per_quintal_per_month))} / quintal / month · From: ${SafeHTML.text(App.formatDate(r.effective_from))}</div>
          </div>
          <div class="item-actions no-print">
            <button class="btn btn-sm btn-secondary edit-rate" data-id="${SafeHTML.text(r.rate_id)}">✏️</button>
            <button class="btn btn-sm btn-danger del-rate" data-id="${SafeHTML.text(r.rate_id)}">🗑️</button>
          </div>
        </div>
      `; }).join(''));
      el.querySelectorAll('.del-rate').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var ok = await App.confirm('Delete this rate?');
          if (!ok) return;
          await DB.delete('rates', parseInt(btn.dataset.id));
          App.showToast('Deleted');
          ratesPage.show();
        });
      });

      el.querySelectorAll('.edit-rate').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var item = await DB.get('rates', parseInt(btn.dataset.id));
          if (!item) return;
          var commodityOptions = commodities.map(function (c) {
            var label = c.variety ? c.commodity_name + ' / ' + c.variety : c.commodity_name;
            return '<option value="' + SafeHTML.text(c.commodity_id) + '"' + (c.commodity_id === item.commodity_id ? ' selected' : '') + '>' + SafeHTML.text(label) + '</option>';
          }).join('');
          var html = `
            <div class="modal-header">
              <h3>Edit Rate</h3>
              <button class="modal-close" id="er-close">&times;</button>
            </div>
            <div class="form-grid" style="grid-template-columns:2fr 1fr 1fr;">
              <div class="form-group">
                <label>Commodity *</label>
                <select id="er-commodity">${commodityOptions}</select>
              </div>
              <div class="form-group">
                <label>Rate (₹ / quintal / month)</label>
                <input type="number" id="er-rate" step="0.01" min="0" value="${SafeHTML.text(item.rate_per_quintal_per_month)}">
              </div>
              <div class="form-group">
                <label>Effective From</label>
                <input type="date" id="er-from" value="${SafeHTML.text(item.effective_from || '')}">
              </div>
            </div>
            <div class="btn-group" style="justify-content:flex-end;">
              <button class="btn btn-secondary" id="er-cancel">Cancel</button>
              <button class="btn btn-primary" id="er-save">Save</button>
            </div>
          `;
          App.showModal(html);
          document.getElementById('er-close').onclick = App.hideModal;
          document.getElementById('er-cancel').onclick = App.hideModal;
          document.getElementById('er-save').onclick = async function () {
            var commodityId = parseInt(document.getElementById('er-commodity').value);
            var rate = parseFloat(document.getElementById('er-rate').value);
            if (!commodityId) { App.showToast('Select a commodity', 'error'); return; }
            if (!rate || rate <= 0) { App.showToast('Enter a valid rate', 'error'); return; }
            item.commodity_id = commodityId;
            item.rate_per_quintal_per_month = rate;
            item.effective_from = document.getElementById('er-from').value;
            await DB.put('rates', item);
            App.hideModal();
            App.showToast('Rate updated');
            ratesPage.show();
          };
        });
      });
    }
  };
  App.registerPage('master-rates', ratesPage);
})();
