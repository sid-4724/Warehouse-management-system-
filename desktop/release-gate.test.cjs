const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('release workflow cannot publish after skipping the installer scan', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '../.github/workflows/verified-downloads.yml'), 'utf8').replace(/\r\n/g, '\n');
  const scan = workflow.split('      - name: Scan Setup\n')[1]?.split('      - name: Generate checksum\n')[0];
  assert.ok(scan, 'Scan Setup must run before release');
  assert.match(scan, /Update-MpSignature -ErrorAction Stop/);
  assert.match(scan, /Get-MpComputerStatus -ErrorAction Stop/);
  assert.match(scan, /if \(-not \$status\.AntivirusEnabled\) \{ throw /);
  assert.match(scan, /if \(-not \(Test-Path \$scanner\)\) \{ throw /);
  assert.match(scan, /if \(\$LASTEXITCODE -ne 0\) \{ throw /);
  assert.doesNotMatch(scan, /Write-Warning|continue-on-error/);
  assert.match(workflow, /publish:\n\s+needs: \[windows\]/);
});
