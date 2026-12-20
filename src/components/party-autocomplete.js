/* ============================================================
   Party Autocomplete — reusable search-as-you-type + add-new
   ============================================================ */
const PartyAutocomplete = (function () {

  function create(container, onSelect) {
    const input = container.querySelector('input');
    let list = container.querySelector('.autocomplete-list');
    if (!list) {
      list = document.createElement('div');
      list.className = 'autocomplete-list';
      container.appendChild(list);
    }

    let selected = null;
    let highlightIdx = -1;
    let items = [];
    let debounceTimer = null;

    let searchRequest = 0;
    input.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => search(input.value.trim()), 120);
      selected = null;
    });

    // Dropdown behaviour: clicking/focusing the field (even when empty)
    // immediately shows the full party list, just like a <select> dropdown,
    // instead of waiting for the user to start typing.
    input.addEventListener('focus', () => {
      clearTimeout(debounceTimer);
      search(input.value.trim());
    });
    input.addEventListener('click', () => {
      if (!list.classList.contains('show')) search(input.value.trim());
    });

    // Small dropdown arrow for visual affordance (purely cosmetic — clicks
    // pass through to the input underneath, which already opens the list).
    if (!container.querySelector('.autocomplete-arrow')) {
      const arrow = document.createElement('span');
      arrow.className = 'autocomplete-arrow';
      arrow.textContent = '▾';
      container.appendChild(arrow);
    }

    input.addEventListener('keydown', (e) => {
      if (!list.classList.contains('show')) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        highlightIdx = Math.min(highlightIdx + 1, items.length - 1);
        renderHighlight();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        highlightIdx = Math.max(highlightIdx - 1, 0);
        renderHighlight();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (highlightIdx >= 0 && highlightIdx < items.length) {
          const el = list.children[highlightIdx];
          el.click();
        }
      } else if (e.key === 'Escape') {
        hide();
      }
    });

    input.addEventListener('blur', () => {
      setTimeout(hide, 200);
    });

    function escapeHTML(value) {
      return String(value ?? '').replace(/[&<>'"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[ch]));
    }

    async function search(query) {
      const request = ++searchRequest;
      const parties = await DB.searchParties(query);
      if (request !== searchRequest) return;
      items = parties;
      SafeHTML.set(list, '');
      highlightIdx = -1;

      if (parties.length === 0 && query.length > 0) {
        const addItem = document.createElement('div');
        addItem.className = 'autocomplete-item add-new';
        SafeHTML.set(addItem, `<span>＋</span> Add New Party "${escapeHTML(query)}"`);
        addItem.addEventListener('mousedown', (e) => {
          e.preventDefault();
          showAddPartyModal(query);
        });
        list.appendChild(addItem);
        items = [{ _addNew: true }];
      } else {
        parties.forEach((p, idx) => {
          const item = document.createElement('div');
          item.className = 'autocomplete-item';
          SafeHTML.set(item, `
            <div>${highlightMatch(p.name, query)}</div>
            <div class="sub">${escapeHTML([p.village, p.phone].filter(Boolean).join(' · '))}</div>
          `);
          item.addEventListener('mousedown', (e) => {
            e.preventDefault();
            selectParty(p);
          });
          list.appendChild(item);
        });

        if (query.length > 0) {
          const addItem = document.createElement('div');
          addItem.className = 'autocomplete-item add-new';
          SafeHTML.set(addItem, `<span>＋</span> Add New Party`);
          addItem.addEventListener('mousedown', (e) => {
            e.preventDefault();
            showAddPartyModal(query);
          });
          list.appendChild(addItem);
          items.push({ _addNew: true });
        }
      }

      if (items.length > 0) {
        list.classList.add('show');
      } else {
        list.classList.remove('show');
      }
    }

    function highlightMatch(text, query) {
      if (!query) return escapeHTML(text);
      const idx = text.toLowerCase().indexOf(query.toLowerCase());
      if (idx < 0) return escapeHTML(text);
      return escapeHTML(text.substring(0, idx)) +
        '<strong style="color:var(--accent)">' + escapeHTML(text.substring(idx, idx + query.length)) + '</strong>' +
        escapeHTML(text.substring(idx + query.length));
    }

    function renderHighlight() {
      Array.from(list.children).forEach((el, i) => {
        el.classList.toggle('highlighted', i === highlightIdx);
      });
    }

    function selectParty(party) {
      selected = party;
      input.value = party.name;
      hide();
      if (typeof onSelect === 'function') onSelect(party);
    }

    function hide() {
      list.classList.remove('show');
    }

    function showAddPartyModal(prefillName) {
      hide();
      const html = `
        <div class="modal-header">
          <h3>Add New Party</h3>
          <button class="modal-close" id="add-party-close">&times;</button>
        </div>
        <div class="form-grid" style="grid-template-columns: 1fr 1fr;">
          <div class="form-group span-2">
            <label>Party Name *</label>
          <input type="text" id="new-party-name" value="${escapeHTML(prefillName || '')}">
          </div>
          <div class="form-group span-2">
            <label>Address</label>
            <input type="text" id="new-party-address" placeholder="Address">
          </div>
          <div class="form-group">
            <label>Phone</label>
            <input type="tel" id="new-party-phone" placeholder="Phone number">
          </div>
          <div class="form-group">
            <label>Village</label>
            <input type="text" id="new-party-village" placeholder="Village">
          </div>
        </div>
        <div class="btn-group" style="justify-content: flex-end;">
          <button class="btn btn-secondary" id="add-party-cancel">Cancel</button>
          <button class="btn btn-primary" id="add-party-save">Save & Select</button>
        </div>
      `;
      App.showModal(html);

      document.getElementById('add-party-close').onclick = App.hideModal;
      document.getElementById('add-party-cancel').onclick = App.hideModal;
      document.getElementById('add-party-save').onclick = async () => {
        const name = document.getElementById('new-party-name').value.trim();
        if (!name) {
          App.showToast('Party name is required', 'error');
          return;
        }
        const party = {
          name,
          address: document.getElementById('new-party-address').value.trim(),
          phone:   document.getElementById('new-party-phone').value.trim(),
          village: document.getElementById('new-party-village').value.trim(),
        };
        const id = await DB.add('parties', party);
        party.party_id = id;
        App.hideModal();
        App.showToast(`Party "${name}" added`);
        selectParty(party);
      };

      setTimeout(() => document.getElementById('new-party-name').focus(), 100);
    }

    function getSelected() { return selected; }

    function clear() {
      input.value = '';
      selected = null;
    }

    function setParty(party) {
      selected = party;
      input.value = party ? party.name : '';
    }

    return { getSelected, clear, setParty };
  }

  return { create };
})();
