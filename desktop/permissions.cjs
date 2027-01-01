const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const path = require('node:path');
const fs = require('node:fs/promises');
const run = promisify(execFile);
async function rejectLinks(directory) {
  if ((await fs.lstat(directory)).isSymbolicLink()) throw new Error('Backup permissions cannot be changed through links.');
  for (const entry of await fs.readdir(directory,{withFileTypes:true})) {
    const item=path.join(directory,entry.name);
    if ((await fs.lstat(item)).isSymbolicLink()) throw new Error('Backup permissions cannot be changed through links.');
    if (entry.isDirectory()) await rejectLinks(item);
  }
}
const aclScript = String.raw`
$ErrorActionPreference = 'Stop'
$folder = $env:WAREHOUSE_BACKUP_FOLDER
$userSid = $env:WAREHOUSE_BACKUP_SID
$allowed = @($userSid, 'S-1-5-18')
$owner = [System.Security.Principal.SecurityIdentifier]::new($userSid)
$system = [System.Security.Principal.SecurityIdentifier]::new('S-1-5-18')
$items = @((Get-Item -LiteralPath $folder -Force)) + @(Get-ChildItem -LiteralPath $folder -Force -Recurse)
foreach ($item in $items) {
  if (($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
    throw 'Backup permissions cannot be changed through links.'
  }
  $acl = if ($item.PSIsContainer) {
    [System.IO.Directory]::GetAccessControl($item.FullName)
  } else { [System.IO.File]::GetAccessControl($item.FullName) }
  $acl.SetAccessRuleProtection($true, $false)
  foreach ($rule in @($acl.Access)) { [void]$acl.RemoveAccessRuleSpecific($rule) }
  $inheritance = if ($item.PSIsContainer) {
    [System.Security.AccessControl.InheritanceFlags]::ContainerInherit -bor
      [System.Security.AccessControl.InheritanceFlags]::ObjectInherit
  } else { [System.Security.AccessControl.InheritanceFlags]::None }
  foreach ($identity in @($owner, $system)) {
    $rule = [System.Security.AccessControl.FileSystemAccessRule]::new(
      $identity, [System.Security.AccessControl.FileSystemRights]::FullControl,
      $inheritance, [System.Security.AccessControl.PropagationFlags]::None,
      [System.Security.AccessControl.AccessControlType]::Allow)
    $acl.AddAccessRule($rule)
  }
  if ($item.PSIsContainer) {
    [System.IO.Directory]::SetAccessControl($item.FullName, $acl)
    $check = [System.IO.Directory]::GetAccessControl($item.FullName)
  } else {
    [System.IO.File]::SetAccessControl($item.FullName, $acl)
    $check = [System.IO.File]::GetAccessControl($item.FullName)
  }
  if (-not $check.AreAccessRulesProtected) { throw 'Backup permissions still inherit access.' }
  foreach ($rule in $check.GetAccessRules($true, $true, [System.Security.Principal.SecurityIdentifier])) {
    if ($rule.IdentityReference.Value -notin $allowed) { throw 'Unexpected backup access grant remains.' }
  }
}
`;
async function protect(folder) {
  if(process.platform !== 'win32') return;
  const system = path.join(process.env.SystemRoot || 'C:\\Windows','System32');
  const {stdout} = await run(path.join(system,'whoami.exe'), ['/user','/fo','csv','/nh'], {windowsHide:true});
  const sid = stdout.match(/S-1-5-[\d-]+/);
  if(!sid) throw new Error('Could not determine the Windows user for backup permissions.');
  await rejectLinks(folder);
  await run(path.join(system,'WindowsPowerShell','v1.0','powershell.exe'),
    ['-NoProfile','-NonInteractive','-Command',aclScript], {
      windowsHide:true,
      env:{...process.env, WAREHOUSE_BACKUP_FOLDER:folder, WAREHOUSE_BACKUP_SID:sid[0]}
    });
  await run(path.join(system,'icacls.exe'), [folder,'/verify','/T','/Q'], {windowsHide:true});
}
module.exports = {protect, rejectLinks};
