(() => {
  const repository = 'sid-4724/Warehouse-management-system-';
  const tag = 'v1.0.7';
  const installers = [
    ['Windows (64-bit)', 'Warehouse-MS-Windows-x64-Setup.exe']
  ];
  if (!window.warehouseDesktop && 'serviceWorker' in navigator && window.isSecureContext) {
    const status = document.getElementById('install-status');
    navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(() => {
      status.textContent = 'Ready for offline use on this device.';
    }).catch(() => { status.textContent = 'Offline setup could not finish. Reopen this page online to retry.'; });
  }
  async function show() {
    if (window.warehouseDesktop) {
      document.getElementById('open-downloads').hidden = false;
      return;
    }
    const status = document.getElementById('release-status');
    const list = document.getElementById('release-files');
    list.replaceChildren();
    status.textContent = 'Checking available installers…';
    try {
      const response = await fetch('https://api.github.com/repos/' + repository + '/releases/tags/' + tag,
        { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (!response.ok && response.status !== 404) throw new Error('Release unavailable');
      const release = response.ok ? await response.json() : null;
      const files = release && !release.draft && release.tag_name === tag ? release.assets : [];
      const items = installers.map(([label, name]) => {
        const li = document.createElement('li');
        const url = 'https://github.com/' + repository + '/releases/download/' + tag + '/' + name;
        if (files.some(file => file.name === name && file.state === 'uploaded' && file.browser_download_url === url)) {
          const a = document.createElement('a');
          a.href = url;
          a.textContent = 'Download for ' + label;
          li.append(a);
        } else {
          li.textContent = label + ' — installer unavailable';
        }
        return li;
      });
      list.replaceChildren(...items);
      document.getElementById('checksum-help')?.remove();
      const help = document.createElement('div'); help.id = 'checksum-help';
      const checksum = document.createElement('a');
      checksum.href = 'https://github.com/' + repository + '/releases/download/' + tag + '/SHA256SUMS.txt';
      checksum.textContent = 'Download SHA-256 checksums';
      const verification = document.createElement('p');
      verification.textContent = 'In PowerShell, run Get-FileHash .\\Warehouse-MS-Windows-x64-Setup.exe -Algorithm SHA256 and compare it with SHA256SUMS.txt.';
      help.append(checksum, verification); list.after(help);
      status.textContent = '';
    } catch {
      status.textContent = 'Installer availability could not be checked. Reopen this page online to retry.';
    }
  }
  App.registerPage('downloads', { show });
})();
