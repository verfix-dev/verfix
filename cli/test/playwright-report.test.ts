import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readPlaywrightReport } from '../src/playwright-report';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'verfix-report-'));
const file = path.join(dir, 'report.json');
const failed = {
  retry: 0, status: 'failed', duration: 17, errors: [{ message: 'private' }],
  stdout: [{ text: 'private' }],
  attachments: [
    { name: 'trace', contentType: 'application/zip', path: '../../absent.zip' },
    { name: 'log', contentType: 'text/plain', body: 'private' },
    { name: 'image', contentType: 'image/png' },
  ],
};
const test = {
  projectId: 'p1', projectName: 'Chromium', expectedStatus: 'passed',
  status: 'unexpected', results: [failed],
};
const spec = {
  title: 'row 1', file: 'form.spec.ts', id: 'example', line: 1, column: 2,
  tests: [
    test,
    { ...test, projectId: 'p2', status: 'flaky', results: [failed, {
      retry: 1, status: 'passed', duration: 3, errors: [], attachments: [],
    }] },
  ],
};
const report = {
  config: { version: '1.61.1' },
  suites: [{ title: 'form.spec.ts', specs: [], suites: [{ title: 'form', specs: [spec] }] }],
  stats: { expected: 0, unexpected: 1, flaky: 1, skipped: 0 },
  errors: [{ message: 'private' }],
};

try {
  fs.writeFileSync(file, JSON.stringify(report));
  const summary = readPlaywrightReport(file);
  assert.equal(summary.globalErrorCount, 1);
  assert.deepEqual(summary.tests.map(t => [t.projectId, t.status]), [['p1', 'unexpected'], ['p2', 'flaky']]);
  assert.deepEqual(summary.tests[1].results.map(r => r.retry), [0, 1]);
  const first = summary.tests[0].results[0];
  assert.equal(first.attachmentCount, 3);
  assert.ok(!JSON.stringify(summary).includes('absent.zip'));
  assert.ok(!JSON.stringify(summary).includes('private'));

  for (const invalid of [
    { ...report, config: { version: '2.0.0' } },
    { ...report, suites: [] },
    { ...report, suites: [null] },
  ]) {
    fs.writeFileSync(file, JSON.stringify(invalid));
    assert.throws(() => readPlaywrightReport(file));
  }
  fs.writeFileSync(file, '{');
  assert.throws(() => readPlaywrightReport(file));
  assert.throws(() => readPlaywrightReport(dir));
  fs.truncateSync(file, 32 * 1024 * 1024 + 1);
  assert.throws(() => readPlaywrightReport(file), /32 MiB/);
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
