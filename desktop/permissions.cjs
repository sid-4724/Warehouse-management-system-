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
  const script = `$ErrorActionPreference='Stop'
    $items=@(Get-Item -LiteralPath $env:WAREHOUSE_ACL_FOLDER)+@(Get-ChildItem -LiteralPath $env:WAREHOUSE_ACL_FOLDER -Recurse -Force)
    foreach($item in $items) {
      if($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {throw 'Linked backup path rejected'}
      $acl=Get-Acl -LiteralPath $item.FullName
      $acl.SetAccessRuleProtection($true,$false)
      foreach($rule in @($acl.Access)) {$acl.RemoveAccessRuleSpecific($rule)}
      foreach($identity in @($env:WAREHOUSE_ACL_SID,'S-1-5-18')) {
        $sid=New-Object Security.Principal.SecurityIdentifier($identity)
        if($item.PSIsContainer) {$rule=New-Object Security.AccessControl.FileSystemAccessRule($sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow')}
        else {$rule=New-Object Security.AccessControl.FileSystemAccessRule($sid,'FullControl','Allow')}
        $acl.AddAccessRule($rule)
      }
      Set-Acl -LiteralPath $item.FullName -AclObject $acl
    }`;
  await run(path.join(system,'WindowsPowerShell','v1.0','powershell.exe'),
    ['-NoProfile','-NonInteractive','-Command',script],
    {windowsHide:true,env:{...process.env,WAREHOUSE_ACL_FOLDER:folder,WAREHOUSE_ACL_SID:sid[0]}});
  await run(path.join(system,'icacls.exe'), [folder,'/verify','/T','/Q'], {windowsHide:true});
}
module.exports = {protect};
