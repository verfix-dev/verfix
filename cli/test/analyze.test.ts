import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { analyzeReport } from '../src/analyze';
import { observedSignal } from '../src/report-signal';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'verfix-analysis-'));
const file = path.join(dir, 'report.json');
function run(status: string, attempts: string[], expectedStatus = 'passed', failOnFlakyTests = false) {
  const stats = { expected: 0, unexpected: 0, flaky: 0, skipped: 0, [status]: 1 };
  const results = attempts.map((status, retry) => ({
    status, retry, duration: 3, errors: [{ message: 'sensitive' }],
    attachments: [{ name: 'private', contentType: 'text/plain', path: '../../sensitive' }],
  }));
  fs.writeFileSync(file, JSON.stringify({
    config: { version: '1.61.1', failOnFlakyTests }, stats, errors: [],
    suites: [{ title: 'suite', specs: [{ title: 'a', id: 'a', file: 'a.ts', line: 1, column: 2,
      tests: [{ projectId: 'p', projectName: 'p', status, expectedStatus, results }] }] }],
  }));
  return analyzeReport(file);
}
try {
  assert.equal(run('expected', ['failed'], 'failed').passed, true);
  assert.equal(run('unexpected', ['passed'], 'failed').passed, false);
  assert.equal(run('skipped', ['interrupted']).failures[0].fix_hint.includes('cancellation'), true);
  assert.equal(run('skipped', ['skipped']).passed, false);
  assert.throws(() => run('expected', []));
  assert.throws(() => run('expected', ['failed']));
  assert.equal(run('flaky', ['failed', 'passed'], 'passed', true).passed, false);
  assert.equal(run('flaky', ['failed', 'passed']).flaky[0].attempts.length, 2);
  const result = run('unexpected', ['failed']);
  assert.equal(result.passed, false);
  assert.ok(result.failures[0].fix_hint.includes('Insufficient evidence'));
  assert.ok(!JSON.stringify(result).includes('sensitive'));
  const message = 'Error: expect(locator).toHaveText(expected) failed\nExpected: A\nReceived: B\nTimeout: 20';
  assert.equal(observedSignal('failed', [{ message }]), 'locator_mismatch');
  const missing = 'Error: expect(locator).toBeVisible() failed\nError: element(s) not found';
  assert.equal(observedSignal('failed', [{ message: missing }]), 'missing_target');
  assert.equal(observedSignal('timedOut', [{ message }]), 'test_timeout');
  assert.equal(observedSignal('failed', [{ message }, { message }]), 'unknown');
  assert.equal(observedSignal('failed', [{ message: 'HTTP 500' }]), 'unknown');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
