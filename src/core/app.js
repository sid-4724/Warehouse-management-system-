/* ============================================================
   GodownMS — SPA Router, Utilities & Print
   ============================================================ */
const App = (function () {
  let currentPage = 'inward';

  /* ---------- page registry ---------- */
  const pages = {};

  function registerPage(name, handler) {
    pages[name] = handler;
  }

  /* ---------- navigation ---------- */
  function navigate(pageName) {
    const reportTab = pageName === 'trolley-report' ? 'trolley-report' : undefined;
    if (reportTab) pageName = 'reports';
    if (!pages[pageName]) pageName = 'inward';
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.sidebar-nav a').forEach(a => a.classList.remove('active'));

    const pageEl = document.getElementById('page-' + pageName);
    if (pageEl) pageEl.classList.add('active');

    const navLink = document.querySelector(`.sidebar-nav a[data-page="${pageName}"]`);
    if (navLink) navLink.classList.add('active');
    document.getElementById('mobile-page').value = pageName;
    document.querySelectorAll('.nav-menu[open]').forEach(menu => { menu.open = false; });
    document.querySelector('.main-content').scrollTop = 0;

    if (pages[pageName] && typeof pages[pageName].show === 'function') {
      pages[pageName].show(reportTab);
    }

    currentPage = pageName;
    location.hash = pageName;
  }

  /* ---------- toast ---------- */
  function showToast(message, type) {
    type = type || 'success';
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast toast-' + type;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 3000);
  }

  /* ---------- modal ---------- */
  function showModal(html) {
    const overlay = document.getElementById('modal-overlay');
    const content = document.getElementById('modal-content');
    content.innerHTML = html;
    overlay.classList.add('show');
    overlay.onclick = function (e) {
      if (e.target === overlay) hideModal();
    };
  }

  function hideModal() {
    document.getElementById('modal-overlay').classList.remove('show');
  }

  /* ---------- confirm ---------- */
  function confirm(message) {
    return new Promise(function (resolve) {
      var html =
        '<div class="modal-header">' +
        '<h3>Confirm</h3>' +
        '<button class="modal-close" id="confirm-cancel-x">&times;</button>' +
        '</div>' +
        '<p id="confirm-message" style="color:var(--text-dim);margin-bottom:4px;"></p>' +
        '<div class="confirm-actions">' +
        '<button class="btn btn-secondary" id="confirm-cancel">Cancel</button>' +
        '<button class="btn btn-danger" id="confirm-ok">Confirm</button>' +
        '</div>';
      showModal(html);
      document.getElementById('confirm-message').textContent = message;
      document.getElementById('confirm-ok').onclick = function () { hideModal(); resolve(true); };
      document.getElementById('confirm-cancel').onclick = function () { hideModal(); resolve(false); };
      document.getElementById('confirm-cancel-x').onclick = function () { hideModal(); resolve(false); };
    });
  }

  /* ============================================================
     APP LOCK — single shared PIN/password gate shown on startup
     ============================================================ */
  var UNLOCK_SESSION_KEY = 'godownms_unlocked';
  var idleTimer = null;
  var IDLE_LIMIT_MS = 10 * 60 * 1000;

  function randomHex(len) {
    var bytes = new Uint8Array(len);
    (window.crypto || window.msCrypto).getRandomValues(bytes);
    return Array.from(bytes).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  async function hashPassword(password, salt) {
    var text = salt + ':' + password;
    // Web Crypto (SHA-256) is used whenever available — it requires a
    // "secure context", which http://localhost (how this app is normally
    // run) satisfies. Falls back to a simple hash otherwise so the lock
    // still works even if crypto.subtle isn't available for some reason.
    if (window.crypto && window.crypto.subtle && window.isSecureContext) {
      try {
        var enc = new TextEncoder().encode(text);
        var digest = await window.crypto.subtle.digest('SHA-256', enc);
        return Array.from(new Uint8Array(digest)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      } catch (e) { /* fall through */ }
    }
    var hash = 0;
    for (var i = 0; i < text.length; i++) {
      hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
    }
    return 'w' + Math.abs(hash).toString(16);
  }

  function buildLockScreenHTML(hint, showError) {
    return (
      '<div class="lock-screen-card">' +
        '<div class="lock-screen-icon">🔒</div>' +
        '<h2>GodownMS is Locked</h2>' +
        '<p>This contains confidential business data. Enter the password to continue.</p>' +
        '<input type="password" id="lock-input" placeholder="Enter password" autocomplete="off">' +
        (showError ? '<p class="lock-error">Incorrect password. Try again.</p>' : '') +
        (hint ? '<p class="lock-hint">Hint: ' + String(hint).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;') + '</p>' : '') +
        '<button class="btn btn-primary" id="lock-submit" style="width:100%;margin-top:14px;">Unlock</button>' +
      '</div>'
    );
  }

  function checkAppLock() {
    return DB.getAppLockSettings().then(function (lock) {
      if (!lock.enabled || !lock.hash) return true;
      if (sessionStorage.getItem(UNLOCK_SESSION_KEY) === '1') return true;

      return new Promise(function (resolve) {
        var overlay = document.getElementById('lock-overlay');

        function render(showError) {
          overlay.innerHTML = buildLockScreenHTML(lock.hint, showError);
          overlay.classList.add('show');
          document.body.classList.add('lock-active');
          var input = document.getElementById('lock-input');
          input.focus();

          function attempt() {
            var val = input.value;
            hashPassword(val, lock.salt).then(function (h) {
              if (h === lock.hash) {
                sessionStorage.setItem(UNLOCK_SESSION_KEY, '1');
                overlay.classList.remove('show');
                overlay.innerHTML = '';
                document.body.classList.remove('lock-active');
                resolve(true);
              } else {
                render(true);
              }
            });
          }

          document.getElementById('lock-submit').onclick = attempt;
          input.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') attempt();
          });
        }

        render(false);
      });
    });
  }

  function lockNow() {
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
    sessionStorage.removeItem(UNLOCK_SESSION_KEY);
    location.reload();
  }

  async function startIdleLock() {
    var settings = await DB.getAppLockSettings();
    var minutes = Number(settings.idle_minutes);
    IDLE_LIMIT_MS = (Number.isFinite(minutes) ? Math.min(480, Math.max(1, minutes)) : 10) * 60 * 1000;
    if (idleTimer) clearTimeout(idleTimer);
    var reset = function () {
      clearTimeout(idleTimer);
      if (sessionStorage.getItem(UNLOCK_SESSION_KEY) === '1') {
        idleTimer = setTimeout(lockNow, IDLE_LIMIT_MS);
      }
    };
    ['pointerdown', 'keydown', 'wheel', 'touchstart', 'mousemove'].forEach(function (eventName) {
      document.addEventListener(eventName, reset, { passive: true });
    });
    reset();
  }

  /* ============================================================
     AUTOMATIC BACKUP TO A LOCAL FOLDER
     Fires after every data change (debounced) and writes a JSON
     backup via serve.py's /api/backup endpoint — this only works
     when the app is running through the Start script (serve.py),
     not when GodownMS.html is opened directly as a file.
     ============================================================ */
  var backupDebounceTimer = null;
  var lastBackupStatus = { ok: null, time: null, message: 'No backup yet.' };

  function onDataChanged() {
    if (window.warehouseDesktop) { DesktopBackup.changed(); return; }
    BrowserBackup.changed();
    clearTimeout(backupDebounceTimer);
    backupDebounceTimer = setTimeout(runBackupIfConfigured, 1200);
  }

  async function runBackupIfConfigured() {
    try {
      var cfg = await DB.getBackupSettings();
      if (!cfg.enabled || !cfg.folder || !['localhost','127.0.0.1'].includes(location.hostname)) return;

      var data = await DB.exportAll();
      var res = await fetch('/api/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folder: cfg.folder, data: data })
      });
      var result = await res.json().catch(function () { return null; });

      if (res.ok && result && result.success) {
        lastBackupStatus = { ok: true, time: new Date(), message: 'Backed up to ' + result.path };
      } else {
        lastBackupStatus = { ok: false, time: new Date(), message: (result && result.error) || ('Backup failed (HTTP ' + res.status + ')') };
      }
    } catch (err) {
      lastBackupStatus = {
        ok: false,
        time: new Date(),
        message: 'Could not reach the local server to save the backup. Make sure GodownMS is running via the Start script, not opened directly as a file.'
      };
    }
  }

  function getLastBackupStatus() { return lastBackupStatus; }

  async function backupNow() {
    await runBackupIfConfigured();
    return lastBackupStatus;
  }

  /* ---------- date / number helpers ---------- */
  function today() {
    return new Date().toISOString().split('T')[0];
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    var d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  function formatNumber(n, decimals) {
    if (decimals === undefined) decimals = 2;
    if (n == null || isNaN(n)) return '—';
    return Number(n).toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  /* ---------- dropdown helper ---------- */
  async function populateSelect(selectEl, storeName, valueKey, labelFn, addBlank) {
    if (addBlank === undefined) addBlank = true;
    var items = await DB.getAll(storeName);
    selectEl.innerHTML = '';
    if (addBlank) {
      var opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '— select —';
      selectEl.appendChild(opt);
    }
    items.forEach(function (item) {
      var opt = document.createElement('option');
      opt.value = item[valueKey];
      opt.textContent = typeof labelFn === 'function' ? labelFn(item) : item[labelFn];
      selectEl.appendChild(opt);
    });
  }

  /* ---------- PRINT ---------- */
  async function printCurrentPage(title) {
    var printTitle = title || document.querySelector('.page.active .page-header h2');
    var titleText = (typeof printTitle === 'string') ? printTitle : (printTitle ? printTitle.textContent : '');

    var settings = await DB.getBusinessSettings();
    var contactLine = [settings.phone ? 'Ph: ' + settings.phone : '', settings.fax ? 'Fax: ' + settings.fax : '', settings.tin ? 'TIN: ' + settings.tin : '']
      .filter(Boolean).join(' &nbsp;|&nbsp; ');

    var header = document.querySelector('.page.active .print-header');
    if (!header) {
      header = document.createElement('div');
      header.className = 'print-header';
      var active = document.querySelector('.page.active');
      if (active) active.insertBefore(header, active.firstChild);
    }
    header.innerHTML =
      '<h1>' + settings.company_name + '</h1>' +
      (settings.address ? '<p style="font-size:12px;">' + settings.address + '</p>' : '') +
      (contactLine ? '<p style="font-size:11px;">' + contactLine + '</p>' : '') +
      (titleText ? '<p style="font-weight:600; margin-top:6px;">' + titleText + '</p>' : '') +
      '<p>Printed on ' + new Date().toLocaleString('en-IN') + '</p>';

    window.print();
  }

  /* Print a single standalone document (e.g. a gate-pass / outward slip)
     instead of the whole page — used when printing one specific entry. */
  function printSlip(html) {
    var container = document.getElementById('print-slip-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'print-slip-container';
      document.body.appendChild(container);
    }
    container.innerHTML = html;
    document.body.classList.add('print-slip-active');
    window.print();
  }

  window.addEventListener('afterprint', function () {
    document.body.classList.remove('print-slip-active');
  });

  /* ---------- Desktop file sync (pywebview only — no-op in a plain browser) ----------
     When running as the packaged desktop app, main.py exposes a small Python
     API that can read/write a real file on disk (something plain browser JS
     can't do). This keeps that file automatically in sync with the data,
     and loads from it on a fresh machine that has no local data yet. */
  function waitForPywebviewApi() {
    return new Promise(function (resolve) {
      if (window.pywebview && window.pywebview.api) {
        resolve(true);
        return;
      }
      var settled = false;
      window.addEventListener('pywebviewready', function () {
        if (!settled) { settled = true; resolve(true); }
      }, { once: true });
      // Not running inside pywebview at all (plain browser) — don't hang forever.
      setTimeout(function () {
        if (!settled) { settled = true; resolve(!!(window.pywebview && window.pywebview.api)); }
      }, 1200);
    });
  }

  var desktopDataFilePath = null;

  async function initDesktopFileSync() {
    var isDesktop = await waitForPywebviewApi();
    if (!isDesktop) return;

    try {
      var pathResult = await window.pywebview.api.get_data_file_path();
      desktopDataFilePath = pathResult;

      // First run on this machine: if there's no local data yet but a data
      // file already exists (e.g. it was copied over from another PC),
      // load from it automatically.
      var existingParties = await DB.getAll('parties');
      var existingInward = await DB.getAll('inward');
      if (existingParties.length === 0 && existingInward.length === 0) {
        var loaded = await window.pywebview.api.load_data();
        if (loaded && loaded.success && loaded.data) {
          var fileData = JSON.parse(loaded.data);
          await DB.importAllReplace(fileData);
          showToast('Loaded existing data from ' + (loaded.path || 'GodownMS_data.json'));
        }
      }

      // Keep the file in sync going forward: save shortly after startup,
      // then periodically, and whenever the window loses focus or closes.
      autoSaveToFile();
      setInterval(autoSaveToFile, 20000);
      window.addEventListener('blur', autoSaveToFile);
      window.addEventListener('beforeunload', autoSaveToFile);
    } catch (err) {
      console.error('Desktop file sync setup failed:', err);
    }
  }

  async function autoSaveToFile() {
    if (!window.pywebview || !window.pywebview.api) return;
    try {
      var data = await DB.exportAll();
      await window.pywebview.api.save_data(JSON.stringify(data));
    } catch (err) {
      console.error('Auto-save to file failed:', err);
    }
  }

  function getDesktopDataFilePath() {
    return desktopDataFilePath;
  }

  /* ---------- init ---------- */
  async function init() {
    try {
      await DB.open();
      if (window.warehouseDesktop) await DesktopBackup.initialize();
      await DB.migrateCompanyGodownRelationship();
    } catch (err) {
      showStartupError(err);
      return;
    }

    await checkAppLock();
    await startIdleLock();
    if (!window.warehouseDesktop) await BrowserBackup.initialize();

    document.addEventListener('click', event => {
      const button = event.target.closest('[data-print-report]');
      if (button) printCurrentPage(button.dataset.printReport);
    });
    var lockBtn = document.getElementById('sidebar-lock-btn');
    if (lockBtn) lockBtn.addEventListener('click', lockNow);

    if (!window.warehouseDesktop) await initDesktopFileSync();
    DB.setChangeListener(onDataChanged);

    for (var name in pages) {
      if (typeof pages[name].init === 'function') {
        await pages[name].init();
      }
    }

    document.getElementById('mobile-page').addEventListener('change', event => navigate(event.target.value));
    document.addEventListener('click', event => {
      document.querySelectorAll('.nav-menu[open]').forEach(menu => {
        if (!menu.contains(event.target)) menu.open = false;
      });
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      const menu = document.querySelector('.nav-menu[open]');
      if (menu) {
        menu.open = false;
        menu.querySelector('summary').focus();
      }
    });
    document.querySelectorAll('.sidebar-nav a').forEach(function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        var page = link.getAttribute('data-page');
        if (page) navigate(page);
      });
    });

    var hash = location.hash.replace('#', '') || 'inward';
    navigate(hash);
  }

  function showStartupError(err) {
    var isFileProtocol = location.protocol === 'file:';
    var main = document.querySelector('.main-content') || document.body;
    main.innerHTML =
      '<div style="max-width:640px;margin:60px auto;padding:24px;font-family:system-ui,sans-serif;">' +
      '<h2 style="margin-bottom:12px;">⚠️ Could not start GodownMS</h2>' +
      '<p style="margin-bottom:12px;color:#a33;">' + (err && err.message ? err.message : String(err)) + '</p>' +
      (isFileProtocol
        ? '<p style="margin-bottom:12px;">This usually happens because the browser blocks local storage (IndexedDB) when a page is opened directly as a file (<code>file://...</code>), which some browsers — especially Safari — do not allow.</p>' +
          '<p><strong>Fix:</strong> run this app through a local web server instead of double-clicking the file. See the included <code>serve.py</code> / <code>start_server</code> script, or open it in Chrome or Edge, which usually allow this.</p>'
        : '<p>Please refresh the page. If this keeps happening, try a different browser (Chrome or Edge recommended).</p>'
      ) +
      '</div>';
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    registerPage: registerPage,
    navigate: navigate,
    showToast: showToast,
    showModal: showModal,
    hideModal: hideModal,
    confirm: confirm,
    today: today,
    formatDate: formatDate,
    formatNumber: formatNumber,
    populateSelect: populateSelect,
    printCurrentPage: printCurrentPage,
    printSlip: printSlip,
    getDesktopDataFilePath: getDesktopDataFilePath,
    saveToDesktopFile: autoSaveToFile,
    hashPassword: hashPassword,
    randomHex: randomHex,
    lockNow: lockNow,
    backupNow: backupNow,
    getLastBackupStatus: getLastBackupStatus,
    get currentPage() { return currentPage; }
  };
})();
