const { app, BrowserWindow, dialog, ipcMain, net, protocol, session, shell, Menu } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { writeBackup, ensureBackupDirectory } = require('./files.cjs');
const SnapshotSchema = require('../src/data/snapshot-schema.js');
const {protect} = require('./permissions.cjs');

const home = 'warehouse://app/index.html';
protocol.registerSchemesAsPrivileged([{ scheme: 'warehouse', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.setName('Warehouse MS');
app.setPath('userData', path.join(app.getPath('appData'), 'GodownMS'));
let win, folder, closing = false;
let writes = Promise.resolve();
let pendingWrites = 0;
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
  await ensureBackupDirectory(folder);
  await protect(folder);
  const root = app.getAppPath();
  protocol.handle('warehouse', request => {
    const url = new URL(request.url);
    const file = decodeURIComponent(url.pathname).slice(1);
    if (url.host !== 'app' || !/^(index\.html|manifest\.webmanifest|icons\/[\w-]+\.png|(?:src|styles)\/(?:[\w-]+\/)*[\w-]+\.(?:js|mjs|css))$/.test(file))
      return new Response('Missing file', { status: 404 });
    return net.fetch(pathToFileURL(path.join(root, file)).href);
  });
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  handle('backup:folder', () => folder);
  handle('backup:open-folder', async () => {
    await ensureBackupDirectory(folder);
    const error = await shell.openPath(folder);
    if (error) throw new Error(error);
  });
  handle('backup:recover', async () => {
    try {
      await ensureBackupDirectory(folder);
      const filename = path.join(folder, 'GodownMS.json');
      if (!(await fs.lstat(filename)).isFile()) throw new Error('Expected a regular backup file.');
      if ((await fs.stat(filename)).size > SnapshotSchema.MAX_BYTES) throw new Error('Recovery file exceeds size limit.');
      return SnapshotSchema.parse(await fs.readFile(filename, 'utf8'));
    }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
  });
  handle('backup:save', data => {
    SnapshotSchema.validate(data);
    if (pendingWrites >= 2) throw new Error('Backup busy. Retry after the current save completes.');
    pendingWrites++;
    const next = writes.then(() => writeBackup(folder, data)).finally(() => { pendingWrites--; });
    writes = next.catch(() => {});
    return next;
  });
  ipcMain.on('backup:closed', (event, ok) => { if (isMainFrame(event)) finishClose(ok === true); });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { role: 'editMenu' }, { role: 'windowMenu' }
  ]));
  win = new BrowserWindow({ width: 1320, height: 850, minWidth: 640, minHeight: 480, title: 'Warehouse MS',
    autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false } });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url === 'https://godownms-sid4724.talentedpuppy3.chatgpt.site/#downloads') {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });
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
  app.whenReady().then(start).catch(error => { dialog.showErrorBox('Warehouse MS startup', error.message); app.exit(1); });
}
