const { app, BrowserWindow, dialog, ipcMain, net, protocol, session, shell, Menu } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { writeBackup } = require('./files.cjs');

const home = 'warehouse://app/index.html';
protocol.registerSchemesAsPrivileged([{ scheme: 'warehouse', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.setName('GodownMS');
app.setPath('userData', path.join(app.getPath('appData'), 'GodownMS'));
let win, folder, closing = false;
let writes = Promise.resolve();
const isMainFrame = event => event.sender === win?.webContents && event.senderFrame === win.webContents.mainFrame
  && event.senderFrame.url.split('#')[0] === home;

function handle(channel, operation) {
  ipcMain.handle(channel, (event, ...args) => {
    if (!isMainFrame(event)) throw new Error('Unexpected application window.');
    return operation(...args);
  });
}

function finishClose(ok) {
  if (!closing || !win) return;
  win.setEnabled(true);
  if (!ok && dialog.showMessageBoxSync(win, {
    type: 'warning', title: 'Backup pending',
    message: 'The latest backup could not be confirmed. Keep the app open to retry, or quit and retry at the next launch.',
    buttons: ['Keep open', 'Quit'], defaultId: 0, cancelId: 0
  }) === 0) { closing = false; return; }
  win.destroy();
}

async function start() {
  folder = path.join(app.getPath('documents'), 'GodownMS');
  const root = app.getAppPath();
  protocol.handle('warehouse', request => {
    const url = new URL(request.url);
    const file = decodeURIComponent(url.pathname).slice(1);
    if (url.host !== 'app' || !/^(index\.html|(?:src|styles)\/(?:[\w-]+\/)*[\w-]+\.(?:js|css))$/.test(file))
      return new Response('Missing file', { status: 404 });
    return net.fetch(pathToFileURL(path.join(root, file)).href);
  });
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  handle('backup:folder', () => folder);
  handle('backup:open-folder', async () => {
    await fs.mkdir(folder, { recursive: true });
    const error = await shell.openPath(folder);
    if (error) throw new Error(error);
  });
  handle('backup:recover', async () => {
    try { return JSON.parse(await fs.readFile(path.join(folder, 'GodownMS.json'), 'utf8')); }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
  });
  handle('backup:save', data => {
    const next = writes.then(() => writeBackup(folder, data));
    writes = next.catch(() => {});
    return next;
  });
  ipcMain.on('backup:closed', (event, ok) => { if (isMainFrame(event)) finishClose(ok === true); });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { role: 'editMenu' }, { role: 'windowMenu' }
  ]));
  win = new BrowserWindow({ width: 1320, height: 850, minWidth: 640, minHeight: 480, title: 'GodownMS',
    autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.on('close', event => {
    event.preventDefault();
    if (closing) return;
    closing = true;
    win.setEnabled(false);
    win.webContents.send('backup:closing');
    const timer = setTimeout(() => finishClose(false), 15000);
    ipcMain.once('backup:closed', () => clearTimeout(timer));
  });
  win.on('closed', () => { win = null; app.quit(); });
  await win.loadURL(home);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(start).catch(error => { dialog.showErrorBox('GodownMS startup', error.message); app.exit(1); });
}
