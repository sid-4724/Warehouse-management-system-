// Folder permissions are kept outside the business-data export and never sent to a server.
const BrowserBackup = (() => {
  let preferences;
  let folder;
  let writing;
  let pending = false;
  let failed = false;
  let retryTimer;
  let writer;
  let message = 'Choose a folder to enable automatic Excel and recovery backups.';

  function status(text, error = false) {
    message = text;
    failed = error;
    render();
  }
  function render() {
    const label = document.getElementById('web-backup-status');
    if (label) label.textContent = message;
    const alert = document.getElementById('backup-alert');
    if (alert) { alert.hidden = !failed; alert.textContent = failed ? message : ''; }
    const stop = document.getElementById('web-stop');
    if (stop) stop.hidden = !folder;
  }
  function stored(mode, action) {
    return new Promise((resolve, reject) => {
      const tx = preferences.transaction('handles', mode);
      const request = action(tx.objectStore('handles'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  }
  async function initialize() {
    if (!('showDirectoryPicker' in window)) {
      status('Use Download Excel for a workbook and Download Backup for a full recovery file.');
      return;
    }
    try {
      preferences = await new Promise((resolve, reject) => {
        const req = indexedDB.open('WarehouseMS-local-permissions', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('handles');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      folder = await stored('readonly', store => store.get('folder'));
      if (folder) changed();
    } catch { status('Folder permissions could not be loaded. Manual downloads are available.'); }
  }
  async function workbook(data) {
    if (!writer) {
      writer = import('../vendor/xlsx.mjs').catch(error => { writer = null; throw error; });
    }
    return makeWorkbook(data, (await writer).default).toBlob();
  }
  async function writeFile(dir, name, contents) {
    const handle = await dir.getFileHandle(name, { create: true });
    const stream = await handle.createWritable();
    try { await stream.write(contents); await stream.close(); }
    catch (error) { await stream.abort().catch(() => {}); throw error; }
  }
  async function snapshot() {
    const target = folder;
    if (!target) return;
    if (await target.queryPermission({ mode: 'readwrite' }) !== 'granted') {
      throw new Error('Choose the backup folder again to grant write access.');
    }
    const data = await DB.exportAll();
    const now = new Date();
    const day = [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
    const daily = await target.getDirectoryHandle('Daily', { create: true });
    const json = JSON.stringify(data);
    await writeFile(target, 'Warehouse MS.json', json);
    await writeFile(daily, day + '.json', json);
    const complete = await target.getDirectoryHandle('Complete Backup', { create: true });
    await writeFile(complete, day + '.json', json);
    const excel = await workbook(data);
    await writeFile(target, 'Warehouse MS.xlsx', excel);
    await writeFile(daily, day + '.xlsx', excel);
    status('Last backup to ' + target.name + ' at ' + now.toLocaleString() + '.');
  }
  async function drain() {
    while (folder && pending) {
      pending = false;
      try {
        if (navigator.locks) await navigator.locks.request('warehouse-ms-folder-backup', snapshot);
        else await snapshot();
      } catch (error) {
        status('Backup pending. ' + error.message, true);
        clearTimeout(retryTimer);
        retryTimer = setTimeout(changed, 30000);
        return;
      }
    }
  }
  function changed() {
    if (!folder) return;
    pending = true;
    if (!writing) writing = drain().finally(() => { writing = null; });
    return writing;
  }
  async function choose() {
    const parent = await window.showDirectoryPicker({ id: 'warehouse-backups', mode: 'readwrite' });
    const target = await parent.getDirectoryHandle('Warehouse MS Backups', { create: true });
    if (!preferences) throw new Error('Browser storage is unavailable.');
    // An existing folder must belong to this register. Keep unrelated files intact.
    let owned = false;
    try {
      const marker = await target.getFileHandle('.warehouse-ms');
      owned = (await (await marker.getFile()).text()) === 'Warehouse MS browser backups v1';
    } catch (error) { if (error.name !== 'NotFoundError') throw error; }
    if (!owned) {
      for await (const _ of target.keys()) throw new Error('Choose a folder with an empty Warehouse MS Backups subfolder.');
      await writeFile(target, '.warehouse-ms', 'Warehouse MS browser backups v1');
    }
    await stored('readwrite', store => store.put(target, 'folder'));
    folder = target;
    await changed();
  }
  async function stop() {
    await stored('readwrite', store => store.delete('folder'));
    folder = null;
    clearTimeout(retryTimer);
    await writing;
    clearTimeout(retryTimer);
    status('Automatic folder backups are off.');
  }
  async function download() {
    const url = URL.createObjectURL(await workbook(await DB.exportAll()));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Warehouse MS.xlsx';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  function bind() {
    const chooseButton = document.getElementById('web-folder');
    chooseButton.hidden = !('showDirectoryPicker' in window);
    for (const [button, fn] of [[chooseButton, choose], [document.getElementById('web-stop'), stop],
      [document.getElementById('web-excel'), download]]) {
      button.onclick = () => fn().catch(error => {
        if (error.name !== 'AbortError') App.showToast(error.message, 'error');
      });
    }
    render();
  }
  return { initialize, changed, bind };
})();
