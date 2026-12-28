import { observedSignal } from './report-signal';
import fs from 'node:fs';
import { z } from 'zod';

// Read only the JSON reporter contract. Never load test code or follow evidence paths.
const count = z.int().nonnegative();
const result = z.enum(['passed', 'failed', 'timedOut', 'skipped', 'interrupted']);
const outcomes = ['expected', 'unexpected', 'flaky', 'skipped'] as const;
const attempt = z.object({
  retry: count,
  status: result,
  duration: z.number().nonnegative(),
  errors: z.array(z.unknown()),
  attachments: z.array(z.unknown()),
}).transform(({ errors, attachments, ...rest }) => ({
  ...rest, errorCount: errors.length, attachmentCount: attachments.length,
  signal: observedSignal(rest.status, errors),
}));

const test = z.object({
  projectId: z.string(),
  projectName: z.string(),
  expectedStatus: result,
  status: z.enum(outcomes),
  results: z.array(attempt),
});
const suite = z.object({
  specs: z.array(z.object({
    id: z.string(), file: z.string(), line: count, column: count,
    tests: z.array(test),
  })),
  suites: z.array(z.unknown()).optional(),
});
const report = z.object({
  config: z.object({ failOnFlakyTests: z.boolean().optional(), version: z.string().regex(/^1\.\d+\.\d+$/) }),
  suites: z.array(z.unknown()),
  errors: z.array(z.unknown()),
  stats: z.object({ expected: count, unexpected: count, flaky: count, skipped: count }),
});

export function readPlaywrightReport(file: string) {
  const info = fs.statSync(file);
  if (!info.isFile() || info.size > 32 * 1024 * 1024) {
    throw new Error('Expected a regular JSON file up to 32 MiB');
  }
  const { config, suites, errors, stats } = report.parse(JSON.parse(fs.readFileSync(file, 'utf8')));
  const totals = { expected: 0, unexpected: 0, flaky: 0, skipped: 0 };
  const tests = [];
  const pending = suites.reverse();
  while (pending.length) {
    const current = suite.parse(pending.pop());
    for (const { tests: entries, ...spec } of current.specs) {
      for (const entry of entries) {
        totals[entry.status]++;
        tests.push({ ...spec, ...entry });
      }
    }
    for (const child of (current.suites ?? []).reverse()) pending.push(child);
  }
  if (outcomes.some(key => stats[key] !== totals[key])) {
    throw new Error('Outcome counts disagree with the test list');
  }
  return { source: 'playwright-json', version: config.version, failOnFlakyTests: config.failOnFlakyTests, stats, globalErrorCount: errors.length, tests };
}
