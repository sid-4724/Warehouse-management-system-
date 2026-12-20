(function () {
  var settingsPage = {
    async init() {
      document.getElementById('page-master-settings').innerHTML = `
        <div class="page-header">
          <span class="page-icon">🖨️</span>
          <h2>Print / Letterhead Settings</h2>
        </div>
        <div class="card no-print">
          <div class="card-title">Business Details (shown on all printed documents)</div>
          <div class="form-grid" style="grid-template-columns: 1fr;">
            <div class="form-group">
              <label>Company Name *</label>
              <input type="text" id="ms-company-name" placeholder="Business name">
            </div>
            <div class="form-group">
              <label>Address</label>
              <input type="text" id="ms-address" placeholder="Business address">
            </div>
          </div>
          <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr; margin-top:12px;">
            <div class="form-group">
              <label>Phone</label>
              <input type="text" id="ms-phone" placeholder="Phone number">
            </div>
            <div class="form-group">
              <label>Fax</label>
              <input type="text" id="ms-fax" placeholder="Fax number">
            </div>
            <div class="form-group">
              <label>TIN / GST No.</label>
              <input type="text" id="ms-tin" placeholder="Registration number">
            </div>
          </div>
          <div class="btn-group">
            <button class="btn btn-primary" id="ms-save">💾 Save</button>
          </div>
        </div>

        <hr class="section-divider">

        <div class="card no-print">
          <div class="card-title">🔒 App Lock (Security)</div>
          <p style="color:var(--text-dim); margin-bottom:16px; font-size:0.88rem;">
            Since this app holds confidential business data, you can require a password
            before it opens. Once set, GodownMS will show a lock screen on startup (and
            whenever you tap the 🔒 icon in the sidebar) until the correct password is entered.
          </p>
          <div id="ms-lock-status" style="margin-bottom:14px; font-size:0.85rem;"></div>
          <div class="form-grid" style="grid-template-columns: 1fr 1fr;">
            <div class="form-group">
              <label>New Password</label>
              <input type="password" id="ms-lock-password" placeholder="Enter a password" autocomplete="new-password">
            </div>
            <div class="form-group">
              <label>Confirm Password</label>
              <input type="password" id="ms-lock-password-confirm" placeholder="Re-enter password" autocomplete="new-password">
            </div>
            <div class="form-group span-2">
              <label>Hint (optional, shown on the lock screen)</label>
              <input type="text" id="ms-lock-hint" placeholder="e.g. Same as office door code">
            </div>
            <div class="form-group span-2">
              <label>Auto-lock after inactivity (minutes)</label>
              <input type="number" id="ms-lock-idle-minutes" min="1" max="480" value="10">
            </div>
          </div>
          <div class="btn-group">
            <button class="btn btn-primary" id="ms-lock-save">🔒 Set / Change Password</button>
            <button class="btn btn-secondary" id="ms-lock-remove">Remove Password</button>
            <button class="btn btn-secondary" id="ms-lock-now">Lock App Now</button>
          </div>
        </div>
      `;
      document.getElementById('ms-save').addEventListener('click', async function () {
        var name = document.getElementById('ms-company-name').value.trim();
        if (!name) { App.showToast('Company name is required', 'error'); return; }
        await DB.saveBusinessSettings({
          company_name: name,
          address: document.getElementById('ms-address').value.trim(),
          phone:   document.getElementById('ms-phone').value.trim(),
          fax:     document.getElementById('ms-fax').value.trim(),
          tin:     document.getElementById('ms-tin').value.trim(),
        });
        App.showToast('Print settings saved');
      });

      document.getElementById('ms-lock-save').addEventListener('click', async function () {
        var pw = document.getElementById('ms-lock-password').value;
        var pw2 = document.getElementById('ms-lock-password-confirm').value;
        if (!pw || pw.length < 4) {
          App.showToast('Password must be at least 4 characters', 'error');
          return;
        }
        if (pw !== pw2) {
          App.showToast('Passwords do not match', 'error');
          return;
        }
        var ok = await App.confirm('This will require this password every time GodownMS is opened. Continue?');
        if (!ok) return;

        var salt = App.randomHex(16);
        var hash = await App.hashPassword(pw, salt);
        await DB.saveAppLockSettings({
          enabled: true,
          hash: hash,
          salt: salt,
          hint: document.getElementById('ms-lock-hint').value.trim(),
          idle_minutes: Math.min(480, Math.max(1, Number(document.getElementById('ms-lock-idle-minutes').value) || 10))
        });
        document.getElementById('ms-lock-password').value = '';
        document.getElementById('ms-lock-password-confirm').value = '';
        App.showToast('App lock password set');
        await refreshLockStatus();
      });

      document.getElementById('ms-lock-remove').addEventListener('click', async function () {
        var lock = await DB.getAppLockSettings();
        if (!lock.enabled) { App.showToast('No password is currently set'); return; }
        var ok = await App.confirm('Remove the app lock password? Anyone with access to this computer will be able to open GodownMS without a password.');
        if (!ok) return;
        await DB.saveAppLockSettings({ enabled: false, hash: '', salt: '', hint: '', idle_minutes: 10 });
        App.showToast('App lock password removed');
        await refreshLockStatus();
      });

      document.getElementById('ms-lock-now').addEventListener('click', function () {
        App.lockNow();
      });

      async function refreshLockStatus() {
        var lock = await DB.getAppLockSettings();
        document.getElementById('ms-lock-status').innerHTML = lock.enabled
          ? '<span class="badge badge-green">🔒 App lock is ON</span>'
          : '<span class="badge">App lock is OFF — anyone can open this app</span>';
      }
      refreshLockStatus();
    },
    async show() {
      var s = await DB.getBusinessSettings();
      document.getElementById('ms-company-name').value = s.company_name || '';
      document.getElementById('ms-address').value = s.address || '';
      document.getElementById('ms-phone').value = s.phone || '';
      document.getElementById('ms-fax').value = s.fax || '';
      document.getElementById('ms-tin').value = s.tin || '';

      var lock = await DB.getAppLockSettings();
      document.getElementById('ms-lock-status').innerHTML = lock.enabled
        ? '<span class="badge badge-green">🔒 App lock is ON</span>'
        : '<span class="badge">App lock is OFF — anyone can open this app</span>';
        document.getElementById('ms-lock-hint').value = lock.hint || '';
        document.getElementById('ms-lock-idle-minutes').value = lock.idle_minutes || 10;
    }
  };
  App.registerPage('master-settings', settingsPage);
})();
