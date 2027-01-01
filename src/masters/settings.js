(function () {
  var settingsPage = {
    async init() {
      SafeHTML.set(document.getElementById('page-master-settings'), `
        <div class="page-header">
          <span class="page-icon">🖨️</span>
          <h2>Print / Letterhead Settings</h2>
        </div>
        <div class="card no-print">
          <div class="card-title">Business Details (shown on all printed documents)</div>
          <div class="form-grid u-style-abc76c3a39">
            <div class="form-group">
              <label>Company Name *</label>
              <input type="text" id="ms-company-name" placeholder="Business name">
            </div>
            <div class="form-group">
              <label>Address</label>
              <input type="text" id="ms-address" placeholder="Business address">
            </div>
          </div>
          <div class="form-grid u-style-13d91883c0">
            <div class="form-group">
              <label>Phone</label>
              <input type="text" id="ms-phone" placeholder="Phone number">
            </div>
            <div class="form-group">
              <label>Fax</label>
              <input type="text" id="ms-fax" placeholder="Fax number">
            </div>
            <div class="form-group">
              <label>GSTIN</label>
              <input type="text" id="ms-gstin" placeholder="GST identification number">
            </div>
          </div>
          <div class="btn-group">
            <button class="btn btn-primary" id="ms-save">💾 Save</button>
          </div>
        </div>

        <hr class="section-divider">

        <div class="card no-print">
          <div class="card-title">🔒 App Lock (Screen Privacy)</div>
          <p class="u-style-1c6cbe1d66">
            Since this app holds confidential business data, you can require a password
            before it opens. Once set, GodownMS will show a lock screen on startup (and
            whenever you tap the 🔒 icon in the sidebar) until the correct password is entered.
            This lock does not encrypt the register or its Excel and JSON backups. Use a private Windows account and BitLocker to protect stored files.
          </p>
          <div id="ms-lock-status" class="u-style-e25dfc27d1"></div>
          <label for="ms-lock-current">Current password (required for changes)</label>
          <input type="password" id="ms-lock-current" autocomplete="current-password">
          <button class="btn btn-secondary" id="ms-lock-timeout-save">Save timeout</button>
          <div class="form-grid u-style-29007a6828">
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
      `);
      document.getElementById('ms-save').addEventListener('click', async function () {
        var name = document.getElementById('ms-company-name').value.trim();
        if (!name) { App.showToast('Company name is required', 'error'); return; }
        var current = await DB.getBusinessSettings();
        await DB.saveBusinessSettings({
          ...current,
          company_name: name,
          address: document.getElementById('ms-address').value.trim(),
          phone:   document.getElementById('ms-phone').value.trim(),
          fax:     document.getElementById('ms-fax').value.trim(),
          gstin:   document.getElementById('ms-gstin').value.trim(),
        });
        App.showToast('Print settings saved');
      });

      document.getElementById('ms-lock-timeout-save').onclick = async () => {
        if (!await Security.authorize()) return;
        const lock = await DB.getAppLockSettings();
        if (!lock.enabled) {App.showToast('Set a password first.', 'warning'); return;}
        await DB.saveAppLockSettings({...lock, idle_minutes:Math.min(480,Math.max(1,Number(document.getElementById('ms-lock-idle-minutes').value)||10))});
        await Security.refresh(); App.showToast('Timeout updated');
      };
      document.getElementById('ms-lock-save').addEventListener('click', async function () {
        if (!await Security.authorize()) return;
        var pw = document.getElementById('ms-lock-password').value;
        var pw2 = document.getElementById('ms-lock-password-confirm').value;
        if (!pw || pw.length < 10) {
          App.showToast('Password must be at least 10 characters', 'error');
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
        await Security.refresh();
        await refreshLockStatus();
      });

      document.getElementById('ms-lock-remove').addEventListener('click', async function () {
        if (!await Security.authorize()) return;
        var lock = await DB.getAppLockSettings();
        if (!lock.enabled) { App.showToast('No password is currently set'); return; }
        var ok = await App.confirm('Remove the app lock password? Anyone with access to this computer will be able to open GodownMS without a password.');
        if (!ok) return;
        await DB.saveAppLockSettings({ enabled: false, hash: '', salt: '', hint: '', idle_minutes: 10 });
        App.showToast('App lock password removed');
        await Security.refresh();
        await refreshLockStatus();
      });

      document.getElementById('ms-lock-now').addEventListener('click', function () {
        App.lockNow();
      });

      async function refreshLockStatus() {
        var lock = await DB.getAppLockSettings();
        SafeHTML.set(document.getElementById('ms-lock-status'), lock.enabled
          ? '<span class="badge badge-green">🔒 App lock is ON</span>'
          : '<span class="badge">App lock is OFF — anyone can open this app</span>');
      }
      refreshLockStatus();
    },
    async show() {
      var s = await DB.getBusinessSettings();
      document.getElementById('ms-company-name').value = s.company_name || '';
      document.getElementById('ms-address').value = s.address || '';
      document.getElementById('ms-phone').value = s.phone || '';
      document.getElementById('ms-fax').value = s.fax || '';
      document.getElementById('ms-gstin').value = s.gstin || '';

      var lock = await DB.getAppLockSettings();
      SafeHTML.set(document.getElementById('ms-lock-status'), lock.enabled
        ? '<span class="badge badge-green">🔒 App lock is ON</span>'
        : '<span class="badge">App lock is OFF — anyone can open this app</span>');
        document.getElementById('ms-lock-hint').value = lock.hint || '';
        document.getElementById('ms-lock-idle-minutes').value = lock.idle_minutes || 10;
    }
  };
  App.registerPage('master-settings', settingsPage);
})();
