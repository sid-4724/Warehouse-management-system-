const BanksPage = (() => {
  async function render() {
    const rows = await DB.getAll('banks');
    const list = document.getElementById('banks-list');
    list.replaceChildren();
    if (!rows.length) { list.textContent = 'No banks added yet.'; return; }
    for (const bank of rows.sort((a, b) => a.bank_name.localeCompare(b.bank_name))) {
      const row = document.createElement('div');
      row.className = 'master-list-item';
      const label = document.createElement('strong');
      label.textContent = bank.bank_name;
      const button = document.createElement('button');
      button.className = 'btn btn-sm btn-secondary';
      button.type = 'button';
      button.textContent = 'Rename';
      button.onclick = () => {
        App.showModal('<div class="modal-header"><h3>Rename bank</h3></div><form id="bank-edit-form">' +
          '<div class="form-group"><label for="bank-edit-name">Bank name</label><input id="bank-edit-name" required maxlength="150"></div>' +
          '<div class="btn-group"><button class="btn btn-primary">Save</button><button type="button" class="btn btn-secondary" id="bank-edit-cancel">Cancel</button></div></form>');
        document.getElementById('bank-edit-name').value = bank.bank_name;
        document.getElementById('bank-edit-cancel').onclick = App.hideModal;
        document.getElementById('bank-edit-form').onsubmit = async event => {
          event.preventDefault();
          const name = document.getElementById('bank-edit-name').value.trim();
          if (!name) return;
          const all = await DB.getAll('banks');
          if (all.some(item => item.bank_id !== bank.bank_id && item.bank_name.toLowerCase() === name.toLowerCase())) {
            App.showToast('This bank already exists.', 'error'); return;
          }
          await DB.put('banks', { ...bank, bank_name: name });
          App.hideModal();
          await render();
        };
      };
      row.append(label, button);
      list.append(row);
    }
  }
  async function init() {
    SafeHTML.set(document.getElementById('page-master-banks'),
      '<div class="page-header"><h2>Banks</h2></div><div class="card no-print">' +
      '<form id="bank-add-form" class="filter-bar"><div class="form-group"><label for="bank-name">Bank name</label>' +
      '<input id="bank-name" required maxlength="150" placeholder="Enter bank name"></div>' +
      '<button class="btn btn-primary">Add bank</button></form></div><div class="card"><div class="card-title">Saved banks</div>' +
      '<div id="banks-list"></div></div>');
    document.getElementById('bank-add-form').onsubmit = async event => {
      event.preventDefault();
      const field = document.getElementById('bank-name');
      const name = field.value.trim();
      if (!name) return;
      if ((await DB.getAll('banks')).some(item => item.bank_name.toLowerCase() === name.toLowerCase())) {
        App.showToast('This bank already exists.', 'error'); return;
      }
      await DB.add('banks', { bank_name: name });
      field.value = '';
      await render();
      App.showToast('Bank added');
    };
  }
  App.registerPage('master-banks', { init, show: render });
})();
