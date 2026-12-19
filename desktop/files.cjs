const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const writeExcel = require('write-excel-file/node');

const { makeWorkbook } = require('../src/data/workbook.js');

async function atomicWrite(filename, content) {
  const temporary = path.join(path.dirname(filename), '.' + randomUUID() + '.tmp');
  try {
    await fs.writeFile(temporary, content, { flag: 'wx', mode: 0o600, flush: true });
    await fs.rename(temporary, filename);
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

async function ensureBackupDirectory(folder) {
  await fs.mkdir(folder, { recursive: true, mode: 0o700 });
  if (!(await fs.lstat(folder)).isDirectory()) {
    throw new Error('The backup location must be a directory, not a link.');
  }
}

async function writeBackup(folder, data, now = new Date()) {
  const day = [now.getFullYear(), String(now.getMonth() + 1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
  const daily = path.join(folder, 'Daily');
  await ensureBackupDirectory(folder);
  await ensureBackupDirectory(daily);
  const json = JSON.stringify(data);
  await atomicWrite(path.join(folder, 'GodownMS.json'), json);
  await atomicWrite(path.join(daily, day + '.json'), json);
  const complete = path.join(folder, 'Complete Backup');
  await ensureBackupDirectory(complete);
  await atomicWrite(path.join(complete, day + '.json'), json);
  const bytes = await makeWorkbook(data, writeExcel).toBuffer();
  await atomicWrite(path.join(daily, day + '.xlsx'), bytes);
  await atomicWrite(path.join(folder, 'GodownMS.xlsx'), bytes);
  return { folder, savedAt: now.toISOString() };
}

module.exports = { writeBackup, makeWorkbook, ensureBackupDirectory };
