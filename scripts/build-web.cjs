// Bundle the Excel writer locally and version the offline cache from its actual contents.
const { build } = require('esbuild');
const fs = require('node:fs/promises');
const { createHash } = require('node:crypto');
const path = require('node:path');
async function run() {
  await fs.copyFile('node_modules/dompurify/dist/purify.min.js', 'src/vendor/purify.js');
  await build({ stdin: { contents: "export { default } from 'write-excel-file/universal-single-thread';", resolveDir: process.cwd() },
    bundle: true, minify: true, format: 'esm', platform: 'browser', legalComments: 'eof', outfile: 'src/vendor/xlsx.mjs' });
  const files = ['index.html', 'manifest.webmanifest'];
  for (const dir of ['src','styles','icons']) {
    for (const name of await fs.readdir(dir, { recursive: true })) {
      if (/\.(js|mjs|css|png)$/.test(name)) files.push(path.posix.join(dir, name.split(path.sep).join('/')));
    }
  }
  files.sort();
  const template = await fs.readFile('scripts/offline-worker.txt','utf8');
  const hash = createHash('sha256').update(template);
  for (const file of files) hash.update(file).update(await fs.readFile(file));
  await fs.writeFile('sw.js', template.replace('__VERSION__',hash.digest('hex').slice(0,16))
    .replace('__ASSETS__', JSON.stringify(files,null,2)));
}
run().catch(error => { console.error(error); process.exitCode = 1; });
