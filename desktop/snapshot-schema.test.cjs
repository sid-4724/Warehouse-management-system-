const {test} = require('node:test');
const assert = require('node:assert/strict');
const schema = require('../src/data/snapshot-schema.js');
test('malformed JSON and oversized input are rejected', () => {
  assert.throws(() => schema.parse('{'), /Invalid JSON/);
  assert.throws(() => schema.parse(' '.repeat(schema.MAX_BYTES + 1)), /file size/);
});
test('invalid table, fields, types and limits are rejected', () => {
  for (const data of [{parties:{}}, {parties:[{name:42}]}, {parties:[{name:'x', unknown:'x'}]},
    {parties:[{name:'x'.repeat(16385)}]}, {parties:[], inward:[{no_of_bags:'10'}]},
    {parties:[], inward:[{date:'2026-02-30'}]}, {parties:[], inward:[{party_id:'constructor'}]},
    {parties:new Array(schema.MAX_ROWS + 1).fill({name:'x'})}]) assert.throws(() => schema.validate(data), /Invalid backup/);
});
test('reserved keys at any depth are rejected without changing prototypes', () => {
  for (const key of ['__proto__','constructor','prototype']) {
    assert.throws(() => schema.parse('{"parties":[{"name":"x","' + key + '":{}}]}'), /reserved-key/);
  }
  assert.equal({}.polluted, undefined);
});
test('legacy optional fields and security records remain readable', () => {
  assert.doesNotThrow(() => schema.validate({parties:[{name:'A'}], inward:[{no_of_bags:10}],
    settings:[{key:'app_lock', enabled:false, hash:'', salt:'', hint:''}]}));
});
test('movement imports reject fractional, missing, null, and zero bag counts', () => {
  for (const bags of [1.5, 0, -1, null, undefined]) {
    for (const table of ['inward', 'outward']) {
      const row = {no_of_bags: bags};
      assert.throws(() => schema.validate({parties:[], [table]:[row]}), /Invalid backup/);
    }
  }
  for (const row of [{no_of_bags:1,weight:null}, {no_of_bags:1,date:null},
    {no_of_bags:1,date:'2026-02-30'}]) {
    assert.throws(() => schema.validate({parties:[],inward:[row]}), /Invalid backup/);
  }
  assert.doesNotThrow(() => schema.validate({parties:[],inward:[{no_of_bags:10,weight:0,date:'2026-12-01'}]}));
});
