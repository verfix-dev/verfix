const test = require('node:test');
const assert = require('node:assert/strict');
const { verdict, summary } = require('./run');

test('reject infrastructure failures and unrelated HTTP failures', () => {
  const failure = { type: 'network_failure', detail: '/api/order → 500' };
  const report = { passed: false, failures: [failure] };
  assert.equal(verdict('verfix', 1, report), 'detected');
  assert.equal(verdict('verfix', null, report), 'error');
  failure.detail = '/favicon → 500';
  assert.equal(verdict('verfix', 1, report), 'error');

  const result = { status: 'failed', error: { message: 'order HTTP 500' } };
  const json = { suites: [{ specs: [{ tests: [{ results: [result] }] }] }] };
  assert.equal(verdict('playwright', 1, json), 'detected');
  result.error.message = 'Browser launch error';
  assert.equal(verdict('playwright', 1, json), 'error');
});

test('include unsuccessful trials in sample size, misses and wall times', () => {
  const row = { tool: 'verfix', variant: 'broken', expected: 'detected' };
  assert.deepEqual(summary([
    { ...row, observed: 'error', wall_ms: 101 },
    { ...row, observed: 'detected', wall_ms: 9 },
  ]), [{ group: 'verfix/broken', n: 2, misses: 1, min_ms: 9, median_ms: 55, max_ms: 101 }]);
});
