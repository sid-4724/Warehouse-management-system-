(function () {
  var companiesPage = {
    async init() {
      SafeHTML.set(document.getElementById('page-master-companies'), `
        <div class="page-header">
          <span class="page-icon">🏬</span>
          <h2>Warehousing Companies</h2>
        </div>
        <div class="card no-print">
          <div class="form-grid" style="grid-template-columns: 3fr auto;">
            <div class="form-group">
              <label>Warehousing Company Name *</label>
              <input type="text" id="mc2-name" placeholder="e.g. Star Agriwarehousing and Collateral Management Ltd">
            </div>
            <div class="form-group" style="justify-content:flex-end;">
              <label>&nbsp;</label>
              <button class="btn btn-primary" id="mc2-add">＋ Add</button>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-title">All Warehousing Companies</div>
          <div id="mc2-list"></div>
        </div>
      `);
      document.getElementById('mc2-add').addEventListener('click', async function () {
        var name = document.getElementById('mc2-name').value.trim();
        if (!name) { App.showToast('Name required', 'error'); return; }
        await DB.add('warehousing_companies', { company_name: name });
        App.showToast('Warehousing company added');
        document.getElementById('mc2-name').value = '';
        companiesPage.show();
      });
    },
    async show() {
      var companies = await DB.getAll('warehousing_companies');
      var allGodowns = await DB.getAll('godowns');
      var el = document.getElementById('mc2-list');
      if (companies.length === 0) {
        SafeHTML.set(el, '<div class="empty-state"><div class="empty-icon">🏬</div><p>No warehousing companies yet</p></div>');
        return;
      }
      SafeHTML.set(el, companies.map(function (c) {
        var godowns = allGodowns.filter(function (g) { return g.company_id === c.company_id; });
        var godownsHtml = godowns.length === 0
          ? '<div style="color:var(--text-muted); font-size:0.8rem; padding:4px 0;">No godowns added yet</div>'
          : godowns.map(function (g) { return `
              <div class="master-list-item" style="padding:6px 0; border-bottom:1px dashed var(--border);">
                <div class="item-info">
                  <div class="item-name" style="font-size:0.88rem;">🏢 ${SafeHTML.text(g.godown_name)}${SafeHTML.text(g.chamber_no ? ' – Ch.' + g.chamber_no : '')}</div>
                  <div class="item-detail">Capacity: ${SafeHTML.text(g.capacity_bags || '—')} bags</div>
                </div>
                <div class="item-actions no-print">
                  <button class="btn btn-sm btn-secondary edit-godown" data-id="${SafeHTML.text(g.godown_id)}">✏️</button>
                  <button class="btn btn-sm btn-danger del-godown" data-id="${SafeHTML.text(g.godown_id)}">🗑️</button>
                </div>
              </div>
            `; }).join('');

        return `
        <div class="master-list-item" style="flex-direction:column; align-items:stretch; gap:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center; width:100%;">
            <div class="item-info">
              <div class="item-name">${SafeHTML.text(c.company_name)}</div>
            </div>
            <div class="item-actions no-print">
              <button class="btn btn-sm btn-secondary edit-company2" data-id="${SafeHTML.text(c.company_id)}">✏️</button>
              <button class="btn btn-sm btn-danger del-company2" data-id="${SafeHTML.text(c.company_id)}">🗑️</button>
            </div>
          </div>
          <div class="no-print" style="background:var(--bg-active); border-radius:var(--radius); border:1px solid var(--border); padding:10px 12px;">
            <div style="font-size:0.78rem; color:var(--text-dim); font-weight:600; margin-bottom:6px; text-transform:uppercase; letter-spacing:0.03em;">Godowns operated by this Company</div>
            ${godownsHtml}
            <div class="form-grid" style="grid-template-columns: 2fr 1fr 1fr auto; margin-top:8px;">
              <input type="text" class="new-godown-name" data-company-id="${SafeHTML.text(c.company_id)}" placeholder="Godown name...">
              <input type="text" class="new-godown-chamber" data-company-id="${SafeHTML.text(c.company_id)}" placeholder="Chamber no.">
              <input type="number" class="new-godown-capacity" data-company-id="${SafeHTML.text(c.company_id)}" placeholder="Capacity (bags)" min="0">
              <button class="btn btn-sm btn-primary add-godown-btn" data-company-id="${SafeHTML.text(c.company_id)}">＋ Add</button>
            </div>
          </div>
        </div>
      `; }).join(''));

      el.querySelectorAll('.del-company2').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var ok = await App.confirm('Delete this warehousing company? Its godowns will also be removed.');
          if (!ok) return;
          var companyId = parseInt(btn.dataset.id);
          var godowns = await DB.getGodownsForCompany(companyId);
          for (var i = 0; i < godowns.length; i++) {
            await DB.delete('godowns', godowns[i].godown_id);
          }
          await DB.delete('warehousing_companies', companyId);
          App.showToast('Deleted');
          companiesPage.show();
        });
      });

      el.querySelectorAll('.edit-company2').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var item = await DB.get('warehousing_companies', parseInt(btn.dataset.id));
          if (!item) return;
          var html = `
            <div class="modal-header">
              <h3>Edit Warehousing Company</h3>
              <button class="modal-close" id="ecm-close">&times;</button>
            </div>
            <div class="form-grid" style="grid-template-columns:1fr;">
              <div class="form-group">
                <label>Warehousing Company Name *</label>
                <input type="text" id="ecm-name" value="${SafeHTML.text(item.company_name)}">
              </div>
            </div>
            <div class="btn-group" style="justify-content:flex-end;">
              <button class="btn btn-secondary" id="ecm-cancel">Cancel</button>
              <button class="btn btn-primary" id="ecm-save">Save</button>
            </div>
          `;
          App.showModal(html);
          document.getElementById('ecm-close').onclick = App.hideModal;
          document.getElementById('ecm-cancel').onclick = App.hideModal;
          document.getElementById('ecm-save').onclick = async function () {
            var n = document.getElementById('ecm-name').value.trim();
            if (!n) { App.showToast('Name required', 'error'); return; }
            item.company_name = n;
            await DB.put('warehousing_companies', item);
            App.hideModal();
            App.showToast('Warehousing company updated');
            companiesPage.show();
          };
        });
      });

      el.querySelectorAll('.del-godown').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var ok = await App.confirm('Delete this godown?');
          if (!ok) return;
          await DB.delete('godowns', parseInt(btn.dataset.id));
          App.showToast('Godown removed');
          companiesPage.show();
        });
      });

      el.querySelectorAll('.edit-godown').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var godown = await DB.get('godowns', parseInt(btn.dataset.id));
          if (!godown) return;
          var allCompanies = await DB.getAll('warehousing_companies');
          var companyOptions = allCompanies.map(function (c) {
            return '<option value="' + SafeHTML.text(c.company_id) + '"' + (c.company_id === godown.company_id ? ' selected' : '') + '>' + SafeHTML.text(c.company_name) + '</option>';
          }).join('');
          var html = `
            <div class="modal-header">
              <h3>Edit Godown</h3>
              <button class="modal-close" id="egd-close">&times;</button>
            </div>
            <div class="form-grid" style="grid-template-columns:1fr;">
              <div class="form-group">
                <label>Warehousing Company *</label>
                <select id="egd-company">${companyOptions}</select>
                <span style="font-size:0.73rem; color:var(--text-muted); margin-top:3px;">Move this godown to a different company by changing this.</span>
              </div>
            </div>
            <div class="form-grid" style="grid-template-columns:2fr 1fr 1fr; margin-top:12px;">
              <div class="form-group">
                <label>Godown Name *</label>
                <input type="text" id="egd-name" value="${SafeHTML.text(godown.godown_name)}">
              </div>
              <div class="form-group">
                <label>Chamber No.</label>
                <input type="text" id="egd-chamber" value="${SafeHTML.text(godown.chamber_no || '')}">
              </div>
              <div class="form-group">
                <label>Capacity (bags)</label>
                <input type="number" id="egd-capacity" min="0" value="${SafeHTML.text(godown.capacity_bags || '')}">
              </div>
            </div>
            <div class="btn-group" style="justify-content:flex-end;">
              <button class="btn btn-secondary" id="egd-cancel">Cancel</button>
              <button class="btn btn-primary" id="egd-save">Save</button>
            </div>
          `;
          App.showModal(html);
          document.getElementById('egd-close').onclick = App.hideModal;
          document.getElementById('egd-cancel').onclick = App.hideModal;
          document.getElementById('egd-save').onclick = async function () {
            var n = document.getElementById('egd-name').value.trim();
            if (!n) { App.showToast('Godown name required', 'error'); return; }
            godown.godown_name   = n;
            godown.chamber_no    = document.getElementById('egd-chamber').value.trim();
            godown.capacity_bags = parseInt(document.getElementById('egd-capacity').value) || 0;
            godown.company_id    = parseInt(document.getElementById('egd-company').value);
            await DB.put('godowns', godown);
            App.hideModal();
            App.showToast('Godown updated');
            companiesPage.show();
          };
        });
      });

      el.querySelectorAll('.add-godown-btn').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var companyId = parseInt(btn.dataset.companyId);
          var nameInput = el.querySelector('.new-godown-name[data-company-id="' + companyId + '"]');
          var chamberInput = el.querySelector('.new-godown-chamber[data-company-id="' + companyId + '"]');
          var capacityInput = el.querySelector('.new-godown-capacity[data-company-id="' + companyId + '"]');
          var name = nameInput.value.trim();
          if (!name) { App.showToast('Enter a godown name', 'error'); return; }
          await DB.add('godowns', {
            company_id: companyId,
            godown_name: name,
            chamber_no: chamberInput.value.trim(),
            capacity_bags: parseInt(capacityInput.value) || 0,
          });
          App.showToast('Godown added');
          companiesPage.show();
        });
      });

      el.querySelectorAll('.new-godown-name').forEach(function (input) {
        input.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            el.querySelector('.add-godown-btn[data-company-id="' + input.dataset.companyId + '"]').click();
          }
        });
      });
    }
  };
  App.registerPage('master-companies', companiesPage);
})();
