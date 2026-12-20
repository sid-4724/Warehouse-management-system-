const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const path = require('node:path');
const fs = require('node:fs/promises');
const run = promisify(execFile);
async function protect(folder) {
  if(process.platform !== 'win32') return;
  const system = path.join(process.env.SystemRoot || 'C:\\Windows','System32');
  const {stdout} = await run(path.join(system,'whoami.exe'), ['/user','/fo','csv','/nh'], {windowsHide:true});
  const sid = stdout.match(/S-1-5-[\d-]+/);
  if(!sid) throw new Error('Could not determine the Windows user for backup permissions.');
  async function rejectLinks(directory) {
    for (const entry of await fs.readdir(directory,{withFileTypes:true})) {
      const item=path.join(directory,entry.name);
      if ((await fs.lstat(item)).isSymbolicLink()) throw new Error('Backup permissions cannot be changed through links.');
      if(entry.isDirectory()) await rejectLinks(item);
    }
  }
  await rejectLinks(folder);
  await run(path.join(system,'icacls.exe'), [folder,'/inheritance:r','/grant:r',`*${sid[0]}:(OI)(CI)F`,'*S-1-5-18:(OI)(CI)F','/T','/Q'], {windowsHide:true});
  await run(path.join(system,'icacls.exe'), [folder,'/verify','/T','/Q'], {windowsHide:true});
}
module.exports = {protect};
