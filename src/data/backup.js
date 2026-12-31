/* ============================================================
   Data Export / Import Page
   ============================================================ */
(function () {
  const PAGE = 'data';

  function buildHTML() {
    return `
      <div class="page-header">
        <span class="page-icon">💾</span>
        <h2>Export / Import Data</h2>
      </div>

      ${window.warehouseDesktop ? `
      <div class="card">
        <div class="card-title">Automatic Excel &amp; backup files</div>
        <p>Each saved change updates GodownMS.xlsx and a full JSON recovery file on this computer.
          Complete Backup contains dated JSON files for restoring the full register. Daily includes the Excel copies.</p>
        <p id="native-backup-folder"></p>
        <p id="native-backup-state" role="status"></p>
        <div class="btn-group">
          <button class="btn btn-primary" id="native-open-folder">Open backup folder</button>
          <button class="btn btn-secondary" id="native-backup-now">Back up now</button>
        </div>
      </div>` : `
      <div class="card">
        <div class="card-title">Excel and folder backups</div>
        <p>Choose a folder, then open Warehouse MS Backups → Complete Backup for dated JSON recovery files.</p>
        <div class="btn-group">
          <button class="btn btn-primary" id="web-folder" hidden>Choose backup folder</button>
          <button class="btn btn-secondary" id="web-excel">Download Excel</button>
          <button class="btn btn-secondary" id="web-stop" hidden>Stop folder backups</button>
        </div>
        <p id="web-backup-status" role="status"></p>
      </div>`}

      <div class="card">
        <div class="card-title">Export (Backup)</div>
        <p style="color:var(--text-dim); margin-bottom:16px; font-size:0.88rem;">
          Download a JSON backup of all your data. Save this file safely — you can restore from it later.
        </p>
        <button class="btn btn-primary" id="data-export">📥 Download Backup</button>
        <div id="data-export-info" style="margin-top:12px; font-size:0.82rem; color:var(--text-muted);"></div>
      </div>

      <hr class="section-divider">

      <div class="card">
        <div class="card-title">Import (Restore)</div>
        <p style="color:var(--text-dim); margin-bottom:8px; font-size:0.88rem;">
          Select a .json file from Complete Backup or a downloaded JSON backup. Excel workbooks are for viewing only.
        </p>
        <label style="display:flex; align-items:flex-start; gap:8px; margin-bottom:14px; font-size:0.85rem; cursor:pointer;">
          <input type="checkbox" id="data-import-replace" style="margin-top:3px;">
          <span>
            <strong>Full restore</strong> — completely replace everything with this file, deleting
            anything not in it. Leave unchecked to safely <strong>merge</strong> instead (nothing
            existing ever gets deleted or overwritten, even if the file came from a different
            computer or browser).
          </span>
        </label>
        <input type="file" id="data-import-file" accept=".json" style="display:none;">
        <button class="btn btn-secondary" id="data-import">📤 Choose File & Import</button>
        <div id="data-import-info" style="margin-top:12px; font-size:0.82rem; color:var(--text-muted);"></div>
      </div>

      <hr class="section-divider">

      <div class="card" ${SafeHTML.text(window.warehouseDesktop || !['localhost','127.0.0.1'].includes(location.hostname) ? 'hidden' : '')}>
        <div class="card-title">🔄 Automatic Backup Folder</div>
        <p style="color:var(--text-dim); margin-bottom:16px; font-size:0.88rem;">
          Enter a folder path on this computer. Once set, GodownMS will automatically save a
          backup into that folder every time any data changes — no need to remember to export
          manually. This works only while the app is running via the Start script (it saves
          through the small local server, not the browser).
        </p>
        <div class="form-grid" style="grid-template-columns: 1fr;">
          <div class="form-group">
            <label>Backup Folder Path</label>
            <input type="text" id="data-backup-folder" data-preserve-case placeholder="e.g. C:\Users\YourName\Documents\GodownMS Backups  or  /Users/you/Documents/GodownMS Backups">
          </div>
        </div>
        <div class="btn-group">
          <button class="btn btn-primary" id="data-backup-save">💾 Save Folder & Enable</button>
          <button class="btn btn-secondary" id="data-backup-disable">Disable Auto-Backup</button>
          <button class="btn btn-secondary" id="data-backup-now">🔄 Backup Now</button>
        </div>
        <div id="data-backup-info" style="margin-top:12px; font-size:0.82rem; color:var(--text-muted);"></div>
      </div>

      <hr class="section-divider">

      <div class="card" id="data-desktop-card" style="display:none;">
        <div class="card-title">💻 Desktop App — Real File on Disk</div>
        <div style="font-size:0.85rem; line-height:1.7; color:var(--text-dim);">
          <p style="margin-bottom:10px;">
            You're running the desktop app, so unlike the browser version, your data is
            <strong>automatically kept in sync with a real file</strong> on this computer —
            no manual export needed. It saves shortly after you make changes, every 20 seconds
            while the app is open, and whenever you switch away from or close the window.
          </p>
          <p style="margin-bottom:10px;">
            <strong>File location:</strong>
            <code id="data-desktop-path" style="background:var(--bg-active); padding:2px 6px; border-radius:4px;">…</code>
          </p>
          <p style="margin-bottom:10px; color:var(--text-muted); font-size:0.8rem;">
            To move your data to another computer running this same desktop app, copy that file
            into the same <code>Documents/GodownMS</code> folder there — it'll be picked up
            automatically the next time that copy of the app starts with no existing data.
          </p>
        </div>
        <button class="btn btn-secondary" id="data-desktop-save-now">💾 Save Now</button>
        <div id="data-desktop-save-info" style="margin-top:10px; font-size:0.82rem; color:var(--text-muted);"></div>
      </div>

      <hr class="section-divider">

      <div class="card" ${SafeHTML.text(window.warehouseDesktop ? 'hidden' : '')}>
        <div class="card-title">Where is my data actually stored?</div>
        <div style="font-size:0.85rem; line-height:1.7; color:var(--text-dim);">
          <p style="margin-bottom:10px;">
            This app stores everything inside your <strong>web browser's own local storage</strong>
            on this specific computer — not in a separate file you can browse to in File Explorer.
          </p>
          <p style="margin-bottom:10px;">
            That means your data is tied to <strong>this exact browser, on this exact computer</strong>.
            If you open the app in a different browser (e.g. Edge instead of Chrome), a different
            Windows/Mac user account, or after clearing browser history/data, you will see an
            <strong>empty database</strong> — your original data is still safe in the first browser,
            it simply isn't visible from a different one.
          </p>
          <p style="margin-bottom:10px;">
            <strong>This is also exactly why import used to sometimes lose or duplicate data</strong> —
            two different browsers each numbered their records starting from 1, so importing one
            into the other could collide and overwrite. That's now fixed (see the Import section
            above), but it's still worth understanding: <strong>Export regularly and keep the JSON
            file somewhere safe</strong> (a USB drive, Google Drive, email to yourself) — that file
            is your real, portable backup. Browser storage alone can be wiped by a browser reset,
            an OS reinstall, or accidentally clearing browsing data, with no way to recover it.
          </p>
        </div>
      </div>

      <hr class="section-divider">

      <div class="card">
        <div class="card-title">Database Info</div>
        <div id="data-info"></div>
      </div>
    `;
  }

  async function init() {
    const pageEl = document.getElementById('page-' + PAGE);
    SafeHTML.set(pageEl, buildHTML());
    if (window.warehouseDesktop) {
      document.getElementById('native-backup-folder').textContent = await window.warehouseDesktop.folder();
      document.getElementById('native-open-folder').onclick = () =>
        window.warehouseDesktop.openFolder().catch(error => App.showToast(error.message, 'error'));
      document.getElementById('native-backup-now').onclick = () => DesktopBackup.flush().catch(() => {});
      DesktopBackup.renderStatus();
    } else { BrowserBackup.bind(); }

    document.getElementById('data-export').addEventListener('click', exportData);
    document.getElementById('data-import').addEventListener('click', () => {
      document.getElementById('data-import-file').click();
    });
    document.getElementById('data-import-file').addEventListener('change', importData);

    document.getElementById('data-desktop-save-now').addEventListener('click', async () => {
      await App.saveToDesktopFile();
      SafeHTML.set(document.getElementById('data-desktop-save-info'), `<span style="color:var(--success)">✓ Saved at ${SafeHTML.text(new Date().toLocaleTimeString())}</span>`);
    });

    const desktopPath = App.getDesktopDataFilePath();
    if (desktopPath) {
      document.getElementById('data-desktop-card').style.display = 'block';
      document.getElementById('data-desktop-path').textContent = desktopPath;
    }

    document.getElementById('data-backup-save').addEventListener('click', async () => {
      const folder = document.getElementById('data-backup-folder').value.trim();
      if (!folder) {
        App.showToast('Enter a folder path first', 'error');
        return;
      }
      await DB.saveBackupSettings({ enabled: true, folder });
      App.showToast('Auto-backup enabled');
      SafeHTML.set(document.getElementById('data-backup-info'), '<span style="color:var(--text-muted)">Saving a first backup…</span>');
      const status = await App.backupNow();
      renderBackupStatus(status);
    });

    document.getElementById('data-backup-disable').addEventListener('click', async () => {
      const cfg = await DB.getBackupSettings();
      await DB.saveBackupSettings({ enabled: false, folder: cfg.folder || '' });
      App.showToast('Auto-backup disabled');
      SafeHTML.set(document.getElementById('data-backup-info'), '<span style="color:var(--text-muted)">Auto-backup is off</span>');
    });

    document.getElementById('data-backup-now').addEventListener('click', async () => {
      SafeHTML.set(document.getElementById('data-backup-info'), '<span style="color:var(--text-muted)">Backing up…</span>');
      const status = await App.backupNow();
      renderBackupStatus(status);
    });

    function renderBackupStatus(status) {
      const el = document.getElementById('data-backup-info');
      if (!status || status.ok === null) {
        SafeHTML.set(el, '<span style="color:var(--text-muted)">No backup yet.</span>');
      } else if (status.ok) {
        SafeHTML.set(el, `<span style="color:var(--success)">✓ ${SafeHTML.text(status.message)} at ${SafeHTML.text(status.time.toLocaleTimeString())}</span>`);
      } else {
        SafeHTML.set(el, `<span style="color:var(--danger)">✗ ${SafeHTML.text(status.message)}</span>`);
      }
    }

    (async () => {
      const cfg = await DB.getBackupSettings();
      document.getElementById('data-backup-folder').value = cfg.folder || '';
      renderBackupStatus(App.getLastBackupStatus());
    })();
  }

  async function show() {
    await showInfo();
  }

  async function exportData() {
    try {
      const data = await DB.exportAll();
      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url  = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = url;
      a.download = `GodownMS_Backup_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);

      SafeHTML.set(document.getElementById('data-export-info'), `<span style="color:var(--success)">✓ Backup downloaded at ${SafeHTML.text(new Date().toLocaleTimeString())}</span>`);
      App.showToast('Backup exported successfully');
    } catch (err) {
      App.showToast('Export failed: ' + err.message, 'error');
    }
  }

  async function importData(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > SnapshotSchema.MAX_BYTES) {
      App.showToast('Backup exceeds the 32 MiB import limit.', 'error');
      e.target.value = '';
      return;
    }

    const fullRestore = document.getElementById('data-import-replace').checked;

    const confirmMsg = fullRestore
      ? 'FULL RESTORE: this will DELETE everything currently here and replace it with the file. Use a complete JSON backup and export your current register first. Are you sure?'
      : 'This will merge the file into your existing data. Nothing already here will be deleted or overwritten — proceed?';

    const ok = await App.confirm(confirmMsg);
    if (!ok) {
      e.target.value = '';
      return;
    }

    try {
      const text = await file.text();
      const data = SnapshotSchema.parse(text);

      if (!data.parties && !data.inward) {
        App.showToast('Invalid backup file format', 'error');
        return;
      }

      if (fullRestore) {
        await DB.importAllReplace(data);
      } else {
        await DB.importAll(data);
      }

      if (window.warehouseDesktop) await DesktopBackup.flush().catch(() => {});
      document.getElementById('data-import-replace').checked = false;
      document.getElementById('data-import-info').textContent =
        `✓ Data ${fullRestore ? 'restored' : 'merged'} from ${file.name} at ${new Date().toLocaleTimeString()}`;
      App.showToast(`Data ${fullRestore ? 'restored' : 'merged'} successfully! Refresh pages to see updated data.`, 'success');
      await showInfo();
    } catch (err) {
      document.getElementById('data-import-info').textContent = 'Import failed. ' + err.message;
      App.showToast('Import failed: ' + err.message, 'error');
    }

    e.target.value = '';
  }

  async function showInfo() {
    const parties     = await DB.getAll('parties');
    const commodities = await DB.getAll('commodities');
    const godowns     = await DB.getAll('godowns');
    const companies   = await DB.getAll('warehousing_companies');
    const kantas      = await DB.getAll('kantas');
    const inward      = await DB.getAll('inward');
    const outward     = await DB.getAll('outward');
    const rates       = await DB.getAll('rates');

    SafeHTML.set(document.getElementById('data-info'), `
      <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(150px,1fr)); gap:12px;">
        <div class="summary-row" style="flex-direction:column; border:1px solid var(--border); border-radius:var(--radius); padding:12px;">
          <span class="label">Parties</span>
          <span class="value">${SafeHTML.text(parties.length)}</span>
        </div>
        <div class="summary-row" style="flex-direction:column; border:1px solid var(--border); border-radius:var(--radius); padding:12px;">
          <span class="label">Commodities</span>
          <span class="value">${SafeHTML.text(commodities.length)}</span>
        </div>
        <div class="summary-row" style="flex-direction:column; border:1px solid var(--border); border-radius:var(--radius); padding:12px;">
          <span class="label">Godowns</span>
          <span class="value">${SafeHTML.text(godowns.length)}</span>
        </div>
        <div class="summary-row" style="flex-direction:column; border:1px solid var(--border); border-radius:var(--radius); padding:12px;">
          <span class="label">Warehousing Companies</span>
          <span class="value">${SafeHTML.text(companies.length)}</span>
        </div>
        <div class="summary-row" style="flex-direction:column; border:1px solid var(--border); border-radius:var(--radius); padding:12px;">
          <span class="label">Kantas</span>
          <span class="value">${SafeHTML.text(kantas.length)}</span>
        </div>
        <div class="summary-row" style="flex-direction:column; border:1px solid var(--border); border-radius:var(--radius); padding:12px;">
          <span class="label">Inward Entries</span>
          <span class="value">${SafeHTML.text(inward.length)}</span>
        </div>
        <div class="summary-row" style="flex-direction:column; border:1px solid var(--border); border-radius:var(--radius); padding:12px;">
          <span class="label">Outward Entries</span>
          <span class="value">${SafeHTML.text(outward.length)}</span>
        </div>
        <div class="summary-row" style="flex-direction:column; border:1px solid var(--border); border-radius:var(--radius); padding:12px;">
          <span class="label">Rates</span>
          <span class="value">${SafeHTML.text(rates.length)}</span>
        </div>
      </div>
    `);
  }

  App.registerPage(PAGE, { init, show });
})();
