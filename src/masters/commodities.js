(function () {
  var commoditiesPage = {
    async init() {
      SafeHTML.set(document.getElementById('page-master-commodities'), `
        <div class="page-header">
          <span class="page-icon">🌾</span>
          <h2>Commodities</h2>
        </div>
        <div class="card no-print">
          <div class="form-grid" style="grid-template-columns: 2fr 2fr 1fr auto;">
            <div class="form-group">
              <label>Commodity Name *</label>
              <input type="text" id="mc-name" placeholder="e.g. Wheat">
            </div>
            <div class="form-group">
              <label>Variety</label>
              <input type="text" id="mc-variety" placeholder="e.g. Sharbati">
            </div>
            <div class="form-group">
              <label>Unit</label>
              <select id="mc-unit">
                <option value="bag">Bag</option>
                <option value="quintal">Quintal</option>
                <option value="kg">Kg</option>
              </select>
            </div>
            <div class="form-group" style="justify-content:flex-end;">
              <label>&nbsp;</label>
              <button class="btn btn-primary" id="mc-add">＋ Add</button>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-title">All Commodities</div>
          <div id="mc-list"></div>
        </div>
      `);
      document.getElementById('mc-add').addEventListener('click', async function () {
        var name = document.getElementById('mc-name').value.trim();
        if (!name) { App.showToast('Name required', 'error'); return; }
        await DB.add('commodities', {
          commodity_name: name,
          variety: document.getElementById('mc-variety').value.trim(),
          unit:    document.getElementById('mc-unit').value,
        });
        App.showToast('Commodity added');
        document.getElementById('mc-name').value = '';
        document.getElementById('mc-variety').value = '';
        commoditiesPage.show();
      });
    },
    async show() {
      var items = await DB.getAll('commodities');
      var el = document.getElementById('mc-list');
      if (items.length === 0) {
        SafeHTML.set(el, '<div class="empty-state"><div class="empty-icon">🌾</div><p>No commodities yet</p></div>');
        return;
      }
      SafeHTML.set(el, items.map(function (c) { return `
        <div class="master-list-item">
          <div class="item-info">
            <div class="item-name">${SafeHTML.text(c.commodity_name)}${SafeHTML.text(c.variety ? ' / ' + c.variety : '')}</div>
            <div class="item-detail">Unit: ${SafeHTML.text(c.unit || 'bag')}</div>
          </div>
          <div class="item-actions no-print">
            <button class="btn btn-sm btn-secondary edit-comm" data-id="${SafeHTML.text(c.commodity_id)}">✏️</button>
            <button class="btn btn-sm btn-danger del-comm" data-id="${SafeHTML.text(c.commodity_id)}">🗑️</button>
          </div>
        </div>
      `; }).join(''));
      el.querySelectorAll('.del-comm').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var ok = await App.confirm('Delete this commodity?');
          if (!ok) return;
          await DB.delete('commodities', parseInt(btn.dataset.id));
          App.showToast('Deleted');
          commoditiesPage.show();
        });
      });

      el.querySelectorAll('.edit-comm').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var item = await DB.get('commodities', parseInt(btn.dataset.id));
          if (!item) return;
          var html = `
            <div class="modal-header">
              <h3>Edit Commodity</h3>
              <button class="modal-close" id="ec-close">&times;</button>
            </div>
            <div class="form-grid" style="grid-template-columns:2fr 2fr 1fr;">
              <div class="form-group">
                <label>Commodity Name *</label>
                <input type="text" id="ec-name" value="${SafeHTML.text(item.commodity_name)}">
              </div>
              <div class="form-group">
                <label>Variety</label>
                <input type="text" id="ec-variety" value="${SafeHTML.text(item.variety || '')}">
              </div>
              <div class="form-group">
                <label>Unit</label>
                <select id="ec-unit">
                  <option value="bag">Bag</option>
                  <option value="quintal">Quintal</option>
                  <option value="kg">Kg</option>
                </select>
              </div>
            </div>
            <div class="btn-group" style="justify-content:flex-end;">
              <button class="btn btn-secondary" id="ec-cancel">Cancel</button>
              <button class="btn btn-primary" id="ec-save">Save</button>
            </div>
          `;
          App.showModal(html);
          document.getElementById('ec-unit').value = item.unit || 'bag';
          document.getElementById('ec-close').onclick = App.hideModal;
          document.getElementById('ec-cancel').onclick = App.hideModal;
          document.getElementById('ec-save').onclick = async function () {
            var n = document.getElementById('ec-name').value.trim();
            if (!n) { App.showToast('Name required', 'error'); return; }
            item.commodity_name = n;
            item.variety = document.getElementById('ec-variety').value.trim();
            item.unit    = document.getElementById('ec-unit').value;
            await DB.put('commodities', item);
            App.hideModal();
            App.showToast('Commodity updated');
            commoditiesPage.show();
          };
        });
      });
    }
  };
  App.registerPage('master-commodities', commoditiesPage);
})();
