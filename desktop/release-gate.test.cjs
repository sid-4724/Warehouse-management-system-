const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('release workflow publishes only after Windows installation and first backup', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '../.github/workflows/verified-downloads.yml'), 'utf8').replace(/\r\n/g, '\n');
  const install = workflow.split('      - name: Test installation and first launch\n')[1]?.split('      - name: Generate checksum\n')[0];
  assert.ok(install, 'installation test must run before release');
  assert.match(install, /if \(\$install\.ExitCode -ne 0\) \{ throw /);
  assert.match(install, /First launch did not write local backups/);
  assert.match(workflow, /sha256sum --check SHA256SUMS\.txt/);
  assert.match(workflow, /publish:\n\s+needs: \[windows\]/);
});
