import assert from 'node:assert/strict';
import { expandRows } from '../src/config/rows';

const first = { id: 'one', values: { term: '$&', expected: '1' } };
const second = { id: 'two', values: { term: 'B', expected: '2' } };
const search = {
  id: 'search', rows: [first, second], clearState: true,
  steps: [{ action: 'type', value: '{{row.term}}' }],
  assertions: [{ value: 'Found {{row.expected}}' }],
};
const expanded = expandRows([search]);
assert.deepEqual(expanded.map(f => f.id), ['search:one', 'search:two']);
assert.equal(expanded[0].steps![0].value, '$&');
assert.equal(expanded[1].assertions![0].value, 'Found 2');
assert.equal(search.steps[0].value, '{{row.term}}');
assert.throws(() => expandRows([{ ...search, rows: [] }]));
assert.throws(() => expandRows([{ ...search, rows: [first, first] }]), /Duplicate/);
assert.throws(() => expandRows([search, { name: 'search:two' }]), /Duplicate/);
assert.throws(() => expandRows([{ ...search, rows: [{ id: 'bad', values: {} }] }]), /missing row field/);
assert.throws(() => expandRows([{ ...search, steps: [{ action: 'navigate', value: '{{row.term}}' }] }]));
assert.throws(() => expandRows([{ ...search, rows: [{ ...first, values: { ...first.values, term: '${SECRET}' } }] }]));
const plain = [{ id: 'plain' }];
assert.equal(expandRows(plain), plain);
console.log('Row expansion and validation passed');
const inline = expandRows([{ ...search, steps: [{ action: 'assert', assertion: search.assertions[0] }] }]);
assert.equal(inline[0].steps![0].assertion!.value, 'Found 1');
