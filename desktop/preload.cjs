const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('warehouseDesktop', {
  save: snapshot => ipcRenderer.invoke('backup:save', snapshot),
  recover: () => ipcRenderer.invoke('backup:recover'),
  folder: () => ipcRenderer.invoke('backup:folder'),
  openFolder: () => ipcRenderer.invoke('backup:open-folder'),
  onClose: callback => ipcRenderer.on('backup:closing', async () => {
    try {
      await callback();
      ipcRenderer.send('backup:closed', true);
    } catch {
      ipcRenderer.send('backup:closed', false);
    }
  })
});
