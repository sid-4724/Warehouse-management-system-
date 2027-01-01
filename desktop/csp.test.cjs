const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function sourceFiles(directory) {
  return fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry => {
    if (entry.name === 'vendor') return [];
    const file=path.join(directory,entry.name);
    return entry.isDirectory() ? sourceFiles(file) : entry.name.endsWith('.js') ? [file] : [];
  });
}

test('CSP relies on stylesheets and every template utility has a CSS rule', () => {
  const root=path.join(__dirname,'..');
  const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const css=fs.readFileSync(path.join(root,'styles/app.css'),'utf8');
  assert.match(index,/style-src 'self';/);
  assert.doesNotMatch(index,/unsafe-inline|unsafe-hashes/);
  const source=[index,...sourceFiles(path.join(root,'src')).map(file=>fs.readFileSync(file,'utf8'))].join('\n');
  assert.doesNotMatch(source,/\bstyle=["']/);
  for(const name of source.match(/u-style-[a-f0-9]{10}/g) || []) {
    assert.ok(css.includes('.'+name+' {'), 'Missing CSS rule for '+name);
  }
});
