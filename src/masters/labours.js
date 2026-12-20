(function () {
  var laboursPage = {
    async init() {
      SafeHTML.set(document.getElementById('page-master-labours'), `
        <div class="page-header">
          <span class="page-icon">👷</span>
          <h2>Labour</h2>
        </div>
        <div class="card no-print">
          <div class="form-grid" style="grid-template-columns: 2fr auto;">
            <div class="form-group">
              <label>Labour Name *</label>
              <input type="text" id="ml-name" placeholder="e.g. Suresh Kumar">
            </div>
            <div class="form-group" style="justify-content:flex-end;">
              <label>&nbsp;</label>
              <button class="btn btn-primary" id="ml-add">＋ Add</button>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-title">All Labour</div>
          <div id="ml-list"></div>
        </div>
      `);
      document.getElementById('ml-add').addEventListener('click', async function () {
        var name = document.getElementById('ml-name').value.trim();
        if (!name) { App.showToast('Name required', 'error'); return; }
        await DB.add('labours', { labour_name: name });
        App.showToast('Labour added');
        document.getElementById('ml-name').value = '';
        laboursPage.show();
      });
    },
    async show() {
      var items = await DB.getAll('labours');
      var el = document.getElementById('ml-list');
      if (items.length === 0) {
        SafeHTML.set(el, '<div class="empty-state"><div class="empty-icon">👷</div><p>No labour added yet</p></div>');
        return;
      }
      SafeHTML.set(el, items.map(function (l) { return `
        <div class="master-list-item">
          <div class="item-info">
            <div class="item-name">${SafeHTML.text(l.labour_name)}</div>
          </div>
          <div class="item-actions no-print">
            <button class="btn btn-sm btn-secondary edit-lbr" data-id="${SafeHTML.text(l.labour_id)}">✏️</button>
            <button class="btn btn-sm btn-danger del-lbr" data-id="${SafeHTML.text(l.labour_id)}">🗑️</button>
          </div>
        </div>
      `; }).join(''));
      el.querySelectorAll('.del-lbr').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var ok = await App.confirm('Delete this labour entry?');
          if (!ok) return;
          await DB.delete('labours', parseInt(btn.dataset.id));
          App.showToast('Deleted');
          laboursPage.show();
        });
      });

      el.querySelectorAll('.edit-lbr').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var item = await DB.get('labours', parseInt(btn.dataset.id));
          if (!item) return;
          var html = `
            <div class="modal-header">
              <h3>Edit Labour</h3>
              <button class="modal-close" id="el-close">&times;</button>
            </div>
            <div class="form-grid" style="grid-template-columns:1fr;">
              <div class="form-group">
                <label>Labour Name *</label>
                <input type="text" id="el-name" value="${SafeHTML.text(item.labour_name)}">
              </div>
            </div>
            <div class="btn-group" style="justify-content:flex-end;">
              <button class="btn btn-secondary" id="el-cancel">Cancel</button>
              <button class="btn btn-primary" id="el-save">Save</button>
            </div>
          `;
          App.showModal(html);
          document.getElementById('el-close').onclick = App.hideModal;
          document.getElementById('el-cancel').onclick = App.hideModal;
          document.getElementById('el-save').onclick = async function () {
            var n = document.getElementById('el-name').value.trim();
            if (!n) { App.showToast('Name required', 'error'); return; }
            item.labour_name = n;
            await DB.put('labours', item);
            App.hideModal();
            App.showToast('Labour updated');
            laboursPage.show();
          };
        });
      });
    }
  };
  App.registerPage('master-labours', laboursPage);
})();
