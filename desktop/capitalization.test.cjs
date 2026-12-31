const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('business text becomes uppercase while passwords and paths keep their case', () => {
  const listeners = {};
  class Input {
    constructor(type, value, preserve = false) {
      Object.assign(this, { type, value, preserve, readOnly: false, disabled: false,
        selectionStart: value.length, selectionEnd: value.length });
    }
    hasAttribute(name) { return name === 'data-preserve-case' && this.preserve; }
    setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; }
  }
  class Textarea extends Input {}
  const context = { document: { addEventListener(name, callback) { listeners[name] = callback; } },
    HTMLInputElement: Input, HTMLTextAreaElement: Textarea };
  const script = fs.readFileSync(path.join(__dirname, '../src/core/capitalization.js'), 'utf8');
  vm.runInNewContext(script + '\nCapitalization.initialize();', context);

  const inward = new Input('text', 'gp-abc');
  listeners.input({ target: inward, isComposing: false });
  assert.equal(inward.value, 'GP-ABC');
  assert.equal(inward.selectionStart, 6);
  const password = new Input('password', 'MixedCase123!');
  const folder = new Input('text', 'C:\\Users\\MiXeD', true);
  listeners.input({ target: password, isComposing: false });
  listeners.input({ target: folder, isComposing: false });
  assert.equal(password.value, 'MixedCase123!');
  assert.equal(folder.value, 'C:\\Users\\MiXeD');
  const remarks = new Textarea('textarea', 'lowercase notes');
  listeners.input({ target: remarks, isComposing: true });
  assert.equal(remarks.value, 'lowercase notes');
  listeners.compositionend({ target: remarks });
  assert.equal(remarks.value, 'LOWERCASE NOTES');
});
