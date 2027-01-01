const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {rejectLinks} = require('./permissions.cjs');

test('backup ACL preparation refuses linked directories before traversing them', {skip:process.platform === 'win32'}, async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'warehouse-acl-'));
  t.after(() => fs.rm(root,{recursive:true,force:true}));
  const backup = path.join(root,'backup');
  const other = path.join(root,'other');
  await fs.mkdir(path.join(backup,'Daily'),{recursive:true});
  await fs.mkdir(other);
  await rejectLinks(backup);
  await fs.symlink(other,path.join(backup,'Daily','linked'),'dir');
  await assert.rejects(rejectLinks(backup), /through links/);
  await fs.symlink(backup,path.join(root,'backup-link'),'dir');
  await assert.rejects(rejectLinks(path.join(root,'backup-link')), /through links/);
});
