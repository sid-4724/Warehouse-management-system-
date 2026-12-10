// Coalesce changes during a disk write, then export a fresh, consistent database snapshot.
const DesktopBackup = (() => {
  let dirty = false;
  let writing = null;
  let ready = false;
  let errorMessage = '';
  let status = 'Preparing backup…';
  let retryTimer;

  function renderStatus() {
    const label = document.getElementById('native-backup-state');
    if (label) label.textContent = status;
    const alert = document.getElementById('backup-alert');
    if (alert) {
      alert.hidden = !errorMessage;
      alert.textContent = errorMessage;
    }
  }

  async function drain() {
    while (dirty) {
      dirty = false;
      status = 'Saving to disk…';
      renderStatus();
      try {
        const saved = await window.warehouseDesktop.save(await DB.exportAll());
        status = 'Backed up at ' + new Date(saved.savedAt).toLocaleString();
        errorMessage = '';
      } catch (error) {
        dirty = true;
        errorMessage = 'Backup pending. Close the workbook if it is open and check disk space and folder permissions. Retrying in 30 seconds.';
        status = errorMessage + ' ' + error.message;
        clearTimeout(retryTimer);
        retryTimer = setTimeout(changed, 30000);
        throw error;
      } finally { renderStatus(); }
    }
  }

  function flush() {
    if (!ready) return Promise.reject(new Error('Storage is not ready.'));
    dirty = true;
    if (!writing) writing = drain().finally(() => { writing = null; });
    return writing;
  }

  function changed() { flush().catch(() => {}); }

  async function initialize() {
    const data = await DB.exportAll();
    if (!Object.values(data).some(value => Array.isArray(value) && value.length)) {
      const prior = await window.warehouseDesktop.recover();
      if (prior) await DB.importAllReplace(prior);
    }
    ready = true;
    window.warehouseDesktop.onClose(flush);
    changed();
  }

  return { initialize, changed, flush, renderStatus };
})();
