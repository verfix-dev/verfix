import { readPlaywrightReport } from './playwright-report';

type Report = ReturnType<typeof readPlaywrightReport>;
type Attempt = Report['tests'][number]['results'][number];

const hints = {
  test_timeout: 'Inspect the last unfinished step and its dependencies before increasing the test timeout.',
  interrupted: 'Check cancellation and worker shutdown before diagnosing the application.',
  ambiguous_locator: 'Inspect all matches and scope the locator to the intended control. Avoid selecting the first match blindly.',
  missing_target: 'Verify the page, frame and accessible name in the trace before changing the selector.',
  locator_mismatch: 'Compare the observed control state with the expected state and the preceding action. Preserve the expectation.',
  assertion_mismatch: 'Inspect the assertion inputs and fixture data. Confirm the expected outcome before proposing a change.',
  unknown: 'Insufficient evidence. Inspect the original attempt and trace before suggesting a cause.',
};

function describe(attempt: Attempt) {
  const { retry, status, duration, signal, errorCount, attachmentCount } = attempt;
  return { retry, status, duration_ms: duration, error_count: errorCount, signal,
    attachment_count: attachmentCount };
}

export function analyzeReport(file: string) {
  const report = readPlaywrightReport(file);
  const failures = [];
  const flaky = [];
  for (const [index, test] of report.tests.entries()) {
    const completed = test.results.filter(r => r.status !== 'skipped' && r.status !== 'interrupted');
    const matched = completed.filter(r => r.status === test.expectedStatus).length;
    const skipped = test.expectedStatus === 'skipped' && test.results.some(r => r.status === 'skipped');
    const outcome = !completed.length ? 'skipped' : matched === completed.length ? 'expected'
      : matched || skipped ? 'flaky' : 'unexpected';
    if (outcome !== test.status) throw new Error('Inconsistent Playwright attempt outcomes');
    const interrupted = test.results.some(r => r.status === 'interrupted');
    if (!interrupted && outcome !== 'unexpected' && outcome !== 'flaky') continue;
    const attempts = test.results.map(describe);
    const last = attempts[attempts.length - 1];
    const evidence = { test_index: index, spec_id: test.id, project_id: test.projectId,
      file: test.file, line: test.line, column: test.column, project: test.projectName,
      expected_status: test.expectedStatus, attempts };
    if (interrupted) {
      failures.push({ ...evidence, fix_hint: hints.interrupted });
      continue;
    }
    if (test.status === 'flaky') {
      flaky.push({ ...evidence, fix_hint: 'Compare the failing attempt with the successful retry before changing the test.' });
      continue;
    }
    if (last?.status === 'passed' && test.expectedStatus === 'failed') {
      failures.push({ ...evidence, fix_hint: 'The test passed despite an expected failure. Verify the expected-failure annotation.' });
      continue;
    }
    const signal = last?.signal ?? 'unknown';
    failures.push({ ...evidence, fix_hint: hints[signal] });
  }
  if (flaky.length && report.failOnFlakyTests) failures.push({
    fix_hint: 'Playwright failOnFlakyTests is enabled. Inspect the flaky attempts before accepting this run.' });
  if (report.globalErrorCount) failures.push({ global_errors: report.globalErrorCount,
    fix_hint: 'Inspect the Playwright runner errors before attributing failures to application code.' });
  if (!failures.length && !report.stats.expected && !flaky.length) failures.push({
    fix_hint: 'No completed test outcomes. Check discovery, filters and skipped tests.' });
  return { passed: !failures.length, stats: report.stats, failures, flaky };
}
