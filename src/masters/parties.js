(function () {
  var partiesPage = {
    async init() {
      SafeHTML.set(document.getElementById('page-master-parties'), `
        <div class="page-header">
          <span class="page-icon">👤</span>
          <h2>Parties</h2>
          <div class="header-actions">
            <button class="btn btn-secondary btn-sm" data-print-report="Parties">🖨️ Print</button>
          </div>
        </div>
        <div class="card no-print">
          <div class="form-grid" style="grid-template-columns: 2fr 2fr 1fr 1fr auto;">
            <div class="form-group">
              <label>Party Name *</label>
              <input type="text" id="mp-name" placeholder="Party name">
            </div>
            <div class="form-group">
              <label>Address</label>
              <input type="text" id="mp-address" placeholder="Address">
            </div>
            <div class="form-group">
              <label>Phone</label>
              <input type="tel" id="mp-phone" placeholder="Phone">
            </div>
            <div class="form-group">
              <label>Village</label>
              <input type="text" id="mp-village" placeholder="Village">
            </div>
            <div class="form-group" style="justify-content:flex-end;">
              <label>&nbsp;</label>
              <button class="btn btn-primary" id="mp-add">＋ Add</button>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-title">All Parties</div>
          <div id="mp-list"></div>
        </div>
      `);
      document.getElementById('mp-add').addEventListener('click', async function () {
        var name = document.getElementById('mp-name').value.trim();
        if (!name) { App.showToast('Name is required', 'error'); return; }
        await DB.add('parties', {
          name: name,
          address: document.getElementById('mp-address').value.trim(),
          phone:   document.getElementById('mp-phone').value.trim(),
          village: document.getElementById('mp-village').value.trim(),
        });
        App.showToast('Party added');
        document.getElementById('mp-name').value = '';
        document.getElementById('mp-address').value = '';
        document.getElementById('mp-phone').value = '';
        document.getElementById('mp-village').value = '';
        partiesPage.show();
      });
    },
    async show() {
      var parties = await DB.getAll('parties');
      var el = document.getElementById('mp-list');
      if (parties.length === 0) {
        SafeHTML.set(el, '<div class="empty-state"><div class="empty-icon">👤</div><p>No parties added yet</p></div>');
        return;
      }
      SafeHTML.set(el, parties.map(function (p) { return `
        <div class="master-list-item" data-id="${SafeHTML.text(p.party_id)}">
          <div class="item-info">
            <div class="item-name">${SafeHTML.text(p.name)}</div>
            <div class="item-detail">${SafeHTML.text([p.village, p.phone, p.address].filter(Boolean).join(' · '))}</div>
          </div>
          <div class="item-actions no-print">
            <button class="btn btn-sm btn-secondary edit-party" data-id="${SafeHTML.text(p.party_id)}">✏️</button>
            <button class="btn btn-sm btn-danger del-party" data-id="${SafeHTML.text(p.party_id)}">🗑️</button>
          </div>
        </div>
      `; }).join(''));

      el.querySelectorAll('.del-party').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var ok = await App.confirm('Delete this party?');
          if (!ok) return;
          await DB.delete('parties', parseInt(btn.dataset.id));
          App.showToast('Party deleted');
          partiesPage.show();
        });
      });

      el.querySelectorAll('.edit-party').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var party = await DB.get('parties', parseInt(btn.dataset.id));
          if (!party) return;
          var html = `
            <div class="modal-header">
              <h3>Edit Party</h3>
              <button class="modal-close" id="ep-close">&times;</button>
            </div>
            <div class="form-grid" style="grid-template-columns:1fr 1fr;">
              <div class="form-group span-2">
                <label>Name *</label>
                <input type="text" id="ep-name" value="${SafeHTML.text(party.name)}">
              </div>
              <div class="form-group span-2">
                <label>Address</label>
                <input type="text" id="ep-address" value="${SafeHTML.text(party.address || '')}">
              </div>
              <div class="form-group">
                <label>Phone</label>
                <input type="tel" id="ep-phone" value="${SafeHTML.text(party.phone || '')}">
              </div>
              <div class="form-group">
                <label>Village</label>
                <input type="text" id="ep-village" value="${SafeHTML.text(party.village || '')}">
              </div>
            </div>
            <div class="btn-group" style="justify-content:flex-end;">
              <button class="btn btn-secondary" id="ep-cancel">Cancel</button>
              <button class="btn btn-primary" id="ep-save">Save</button>
            </div>
          `;
          App.showModal(html);
          document.getElementById('ep-close').onclick = App.hideModal;
          document.getElementById('ep-cancel').onclick = App.hideModal;
          document.getElementById('ep-save').onclick = async function () {
            var n = document.getElementById('ep-name').value.trim();
            if (!n) { App.showToast('Name required', 'error'); return; }
            party.name    = n;
            party.address = document.getElementById('ep-address').value.trim();
            party.phone   = document.getElementById('ep-phone').value.trim();
            party.village = document.getElementById('ep-village').value.trim();
            await DB.put('parties', party);
            App.hideModal();
            App.showToast('Party updated');
            partiesPage.show();
          };
        });
      });
    }
  };
  App.registerPage('master-parties', partiesPage);
})();
