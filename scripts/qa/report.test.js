const assert = require('node:assert/strict');
const test = require('node:test');
const assess = require('./report');
const lab = [{ name: 'healthy', shouldPass: true, outcome: 'match', ms: 250 }];
const field = { version: '5.4.1', rows: [{ name: 'delete-confirm', persisted: false, code: 1,
  expected: 'pass', types: ['assertion_failed'], result: { passed: false, failures: [{ assertion: 'selector_count', selector: '.tc-tiddler-edit-frame' }] }, ms: 500 }] };
const issues = [{ number: 95, state: 'OPEN', title: 'Native confirmation' }];

test('open known gap is visible but not a green outcome or new draft', () => {
  const r = assess(field, lab, {}, issues);
  assert.equal(r.rows[1].status, 'known gap');
  assert.equal(r.failed, false);
  assert.equal(r.drafts.length, 0);
});
test('closed issue and changed failure signatures require review', () => {
  assert.equal(assess(field, lab, {}, [{ ...issues[0], state: 'CLOSED' }]).failed, true);
  const changed = structuredClone(field);
  changed.rows[0].types = ['timeout'];
  assert.equal(assess(changed, lab, {}, issues).failed, true);
});
test('repeat runs keep history and suppress duplicate drafts, never suppress failure', () => {
  const first = assess(field, lab);
  assert.equal(first.drafts.length, 1);
  const again = assess(field, lab, first.history);
  assert.equal(again.failed, true);
  assert.equal(again.rows[1].count, 2);
  assert.equal(again.drafts.length, 0);
  const linked = assess(field, lab, {}, [{ number: 100, state: 'OPEN', title: first.drafts[0] }]);
  assert.equal(linked.drafts.length, 0);
  assert.equal(linked.failed, true);
});
test('a false pass cannot be classified as a known gap', () => {
  const missed = structuredClone(field);
  Object.assign(missed.rows[0], { code: 0, result: { passed: true } });
  assert.equal(assess(missed, lab, {}, issues).failed, true);
});
