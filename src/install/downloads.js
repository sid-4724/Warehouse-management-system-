(() => {
  const repository = 'sid-4724/Warehouse-management-system-';
  const tag = 'v1.0.1-verified';
  const installers = [
    ['Apple Silicon Mac', 'Warehouse-MS-macOS-arm64.dmg'],
    ['Intel Mac', 'Warehouse-MS-macOS-x64.dmg'],
    ['Windows (64-bit)', 'Warehouse-MS-Windows-x64-Setup.exe']
  ];
  const button = document.getElementById('install-web');
  let prompt;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    prompt = event;
    button.hidden = false;
  });
  button.onclick = async () => {
    if (!prompt) return;
    const current = prompt;
    prompt = null;
    button.hidden = true;
    await current.prompt();
  };
  window.addEventListener('appinstalled', () => {
    button.hidden = true;
    document.getElementById('install-status').textContent = 'Warehouse MS is installed.';
  });
  if (!window.warehouseDesktop && 'serviceWorker' in navigator && window.isSecureContext) {
    const status = document.getElementById('install-status');
    navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(() => {
      status.textContent = 'Ready for offline use on this device.';
    }).catch(() => { status.textContent = 'Offline setup could not finish. Reopen this page online to retry.'; });
  }
  async function show() {
    if (window.warehouseDesktop) {
      document.getElementById('browser-install').hidden = true;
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
          li.textContent = label + ' — awaiting verified installer';
        }
        return li;
      });
      list.replaceChildren(...items);
      status.textContent = '';
    } catch {
      status.textContent = 'Installer availability could not be checked. Reopen this page online to retry.';
    }
  }
  App.registerPage('downloads', { show });
})();
