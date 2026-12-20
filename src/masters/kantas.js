(function () {
  var kantasPage = {
    async init() {
      SafeHTML.set(document.getElementById('page-master-kantas'), `
        <div class="page-header">
          <span class="page-icon">⚖️</span>
          <h2>Kantas (Weighing Scales)</h2>
        </div>
        <div class="card no-print">
          <div class="form-grid" style="grid-template-columns: 2fr auto;">
            <div class="form-group">
              <label>Kanta Name *</label>
              <input type="text" id="mk-name" placeholder="e.g. Digital Kanta 1">
            </div>
            <div class="form-group" style="justify-content:flex-end;">
              <label>&nbsp;</label>
              <button class="btn btn-primary" id="mk-add">＋ Add</button>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-title">All Kantas</div>
          <div id="mk-list"></div>
        </div>
      `);
      document.getElementById('mk-add').addEventListener('click', async function () {
        var name = document.getElementById('mk-name').value.trim();
        if (!name) { App.showToast('Name required', 'error'); return; }
        await DB.add('kantas', { kanta_name: name });
        App.showToast('Kanta added');
        document.getElementById('mk-name').value = '';
        kantasPage.show();
      });
    },
    async show() {
      var items = await DB.getAll('kantas');
      var el = document.getElementById('mk-list');
      if (items.length === 0) {
        SafeHTML.set(el, '<div class="empty-state"><div class="empty-icon">⚖️</div><p>No kantas yet</p></div>');
        return;
      }
      SafeHTML.set(el, items.map(function (k) { return `
        <div class="master-list-item">
          <div class="item-info">
            <div class="item-name">${SafeHTML.text(k.kanta_name)}</div>
          </div>
          <div class="item-actions no-print">
            <button class="btn btn-sm btn-secondary edit-knt" data-id="${SafeHTML.text(k.kanta_id)}">✏️</button>
            <button class="btn btn-sm btn-danger del-knt" data-id="${SafeHTML.text(k.kanta_id)}">🗑️</button>
          </div>
        </div>
      `; }).join(''));
      el.querySelectorAll('.del-knt').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var ok = await App.confirm('Delete this kanta?');
          if (!ok) return;
          await DB.delete('kantas', parseInt(btn.dataset.id));
          App.showToast('Deleted');
          kantasPage.show();
        });
      });

      el.querySelectorAll('.edit-knt').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var item = await DB.get('kantas', parseInt(btn.dataset.id));
          if (!item) return;
          var html = `
            <div class="modal-header">
              <h3>Edit Kanta</h3>
              <button class="modal-close" id="ek-close">&times;</button>
            </div>
            <div class="form-grid" style="grid-template-columns:1fr;">
              <div class="form-group">
                <label>Kanta Name *</label>
                <input type="text" id="ek-name" value="${SafeHTML.text(item.kanta_name)}">
              </div>
            </div>
            <div class="btn-group" style="justify-content:flex-end;">
              <button class="btn btn-secondary" id="ek-cancel">Cancel</button>
              <button class="btn btn-primary" id="ek-save">Save</button>
            </div>
          `;
          App.showModal(html);
          document.getElementById('ek-close').onclick = App.hideModal;
          document.getElementById('ek-cancel').onclick = App.hideModal;
          document.getElementById('ek-save').onclick = async function () {
            var n = document.getElementById('ek-name').value.trim();
            if (!n) { App.showToast('Name required', 'error'); return; }
            item.kanta_name = n;
            await DB.put('kantas', item);
            App.hideModal();
            App.showToast('Kanta updated');
            kantasPage.show();
          };
        });
      });
    }
  };
  App.registerPage('master-kantas', kantasPage);
})();
