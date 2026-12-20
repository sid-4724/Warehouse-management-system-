const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const writeExcel = require('write-excel-file/node');

const { makeWorkbook } = require('../src/data/workbook.js');
const SnapshotSchema = require('../src/data/snapshot-schema.js');

async function ensureBackupDirectory(folder) {
  await fs.mkdir(folder, { recursive: true, mode: 0o700 });
  if (!(await fs.lstat(folder)).isDirectory()) {
    throw new Error('The backup location must be a directory, not a link.');
  }
}

async function writeBackup(folder, data, now = new Date(), workbookFactory = makeWorkbook) {
  const day = [now.getFullYear(), String(now.getMonth() + 1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
  const daily = path.join(folder, 'Daily');
  await ensureBackupDirectory(folder);
  await ensureBackupDirectory(daily);
  SnapshotSchema.validate(data);
  const json = JSON.stringify(data);
  const complete = path.join(folder, 'Complete Backup');
  await ensureBackupDirectory(complete);
  const bytes = await workbookFactory(data, writeExcel).toBuffer();
  const outputs = [[path.join(daily, day + '.xlsx'), bytes], [path.join(folder, 'GodownMS.xlsx'), bytes],
    [path.join(daily, day + '.json'), json], [path.join(complete, day + '.json'), json],
    [path.join(folder, 'GodownMS.json'), json]];
  const staged = [];
  try {
    for (const [target, content] of outputs) {
      const temporary = path.join(path.dirname(target), '.' + randomUUID() + '.tmp');
      staged.push([temporary, target]);
      await fs.writeFile(temporary, content, {flag:'wx', mode:0o600, flush:true});
    }
    for (const [temporary, target] of staged) await fs.rename(temporary, target);
  } finally {
    await Promise.all(staged.map(([temporary]) => fs.rm(temporary, {force:true})));
  }
  return { folder, savedAt: now.toISOString() };
}

module.exports = { writeBackup, makeWorkbook, ensureBackupDirectory };
